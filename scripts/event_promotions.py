"""Validate event promotion labels using reviewed leading promotion branding.

Do not infer ownership from a wrestler's roster, a generic event name, or
a global remapping of a promotion foreign key. Explicit joint events and
conflicting multi-promotion metadata are reviewed, not flattened.
"""
import re
from collections import Counter, defaultdict

# Ordered: specific brands before parent companies, longest names first
# inside a family. Only match a complete leading name, not a substring.
GROUPS=(
    ("NXT",("WWE NXT","NXT"),("WWE","World Wrestling Entertainment")),
    ("WWE",("WWE","WWF","WWWF","World Wrestling Entertainment","World Wrestling Federation","World Wide Wrestling Federation"),()),
    ("AEW",("AEW","All Elite Wrestling"),()),
    ("WCPBTW",("WCPBTW","WCP BTW","World Classic Professional Big Time Wrestling"),()),
    ("WCW",("WCW","World Championship Wrestling"),()),
    ("ECW",("ECW","Extreme Championship Wrestling"),()),
    ("ROH",("ROH","Ring of Honor"),()),
    ("NJPW",("NJPW","New Japan Pro Wrestling"),()),
    ("TNA",("TNA","Impact Wrestling","Total Nonstop Action Wrestling"),("Impact",)),
    ("AJPW",("AJPW","All Japan Pro Wrestling"),()),
    ("NOAH",("Pro Wrestling NOAH","NOAH"),()),
    ("CMLL",("CMLL","Consejo Mundial de Lucha Libre"),()),
    ("AAA",("Lucha Libre AAA Worldwide","AAA"),()),
    ("PWG",("PWG","Pro Wrestling Guerrilla"),()),
    ("GCW",("GCW","Game Changer Wrestling"),()),
    ("MLW",("MLW","Major League Wrestling"),()),
    ("STARDOM",("World Wonder Ring Stardom","STARDOM"),()),
    ("TJPW",("TJPW","Tokyo Joshi Pro Wrestling"),()),
    ("DDT",("DDT Pro Wrestling","DDT"),()),
    ("Dragon Gate",("Dragon Gate","Dragongate"),()),
    ("RevPro",("Revolution Pro Wrestling","RevPro"),()),
    ("EVOLVE",("EVOLVE Wrestling","EVOLVE"),()),
    ("CHIKARA",("CHIKARA",),()),
    ("CZW",("CZW","Combat Zone Wrestling"),()),
    ("wXw",("Westside Xtreme Wrestling","wXw"),()),
    ("PROGRESS",("PROGRESS Wrestling",),("PROGRESS",)),
    ("AWA",("American Wrestling Association","AWA"),()),
    ("SMW",("Smoky Mountain Wrestling","SMW"),()),
    ("USWA",("United States Wrestling Association","USWA"),()),
    ("WCCW",("World Class Championship Wrestling","WCCW"),()),
    ("SHIMMER",("SHIMMER Women Athletes","SHIMMER"),()),
    ("SHINE",("SHINE Wrestling",),("SHINE",)),
    ("OVW",("Ohio Valley Wrestling","OVW"),()),
    ("FCW",("Florida Championship Wrestling","FCW"),()),
    ("DEFY",("DEFY Wrestling","DEFY"),()),
)
def norm(value):
    return " ".join(str(value or "").casefold().split())

FAMILY={label:{norm(v) for v in (*brands,*compatible,label)} for label,brands,compatible in GROUPS}
# Bare NXT labels may accompany a WWE-branded title; don't erase the brand
# when the show title explicitly identifies it as NXT.
PREFIXES=sorted(((brand,label) for label,brands,_ in GROUPS for brand in brands),
                key=lambda pair:-len(pair[0]))
RULES=tuple((label,re.compile(r"^"+re.escape(brand)+r"(?=$|[\s:#/+\u2013\u2014-])",re.I))
            for brand,label in PREFIXES)
# Recognizable WWE-only show families, even when source titles omit WWE.
# Avoid generic names such as Revolution, Collision, Raw or Dynamite.
EXCLUSIVE_WWE=re.compile(r"^(?:WrestleMania|Royal Rumble|SummerSlam|Survivor Series|Elimination Chamber|Money in the Bank)(?=$|[\s:#-])",re.I)
JOINT_LABEL=re.compile(r"[/&+]|\s(?:x|vs\.?|and)\s",re.I)
JOINT_SEPARATOR=re.compile(r"^\s*(?:x\b|vs\.?\s|and\b|[/&+])\s*",re.I)

def leading_brand(name):
    for label,pattern in RULES:
        m=pattern.match(name)
        if m:
            return label,m.end()
    return None,0

def expected_promotion(name):
    name=name.strip()
    label,end=leading_brand(name)
    if label:
        sep=JOINT_SEPARATOR.match(name[end:])
        if sep and leading_brand(name[end+sep.end():])[0]:
            return label,True
        return label,False
    if EXCLUSIVE_WWE.match(name):
        return "WWE",False
    return None,False

def correct_event_promotions(events):
    fixed={}
    audit=Counter()
    examples=[]
    for event_id,(name,day,promo,external_id) in events.items():
        expected,joint_title=expected_promotion(name)
        original=promo or ""
        if expected:
            audit["eventPromotionBranded"]+=1
            if joint_title or norm(original) not in FAMILY[expected]:
                joint=joint_title or bool(JOINT_LABEL.search(original))
                action="review" if joint else "corrected"
                audit["eventPromotionReview" if joint else "eventPromotionCorrections"]+=1
                examples.append({"sourceEventId":event_id,"event":name,"date":day,
                                 "sourcePromotion":promo,"expectedPromotion":expected,"action":action})
                if not joint:
                    promo=expected
        else:
            audit["eventPromotionUnbranded"]+=1
        fixed[event_id]=(name,day,promo,external_id)
    return fixed,audit,examples

def promotion_id_audit(events, source_ids, changes):
    """Group source evidence by original FK and year, not corrected label.

    A mixed bucket can suggest a broken source join, but does not prove how
    its unbranded events should be assigned. Never globally remap an ID.
    """
    groups=defaultdict(lambda:{"events":0,"unbranded":0,"review":0,"corrected":0,"expected":Counter(),"examples":[]})
    actions={r["sourceEventId"]:r for r in changes}
    for event_id,(name,day,promo,_) in events.items():
        year=day[:4] if re.match(r"^\d{4}",day) else "(unknown)"
        k=(str(source_ids.get(event_id,"")),promo or "",year)
        group=groups[k]
        group["events"]+=1
        expected,joint=expected_promotion(name)
        if not expected:
            group["unbranded"]+=1
        elif not joint:
            group["expected"][expected]+=1
        change=actions.get(event_id)
        if change:
            group[change["action"]]+=1
            if len(group["examples"])<5:
                group["examples"].append(change)
    result=[]
    for (source_id,promo,year),group in groups.items():
        if group["corrected"] or group["review"]:
            result.append({"sourcePromotionId":source_id,"sourcePromotion":promo,"year":year,**group})
    return sorted(result,key=lambda g:(-g["corrected"],-g["review"],g["year"],g["sourcePromotionId"]))
