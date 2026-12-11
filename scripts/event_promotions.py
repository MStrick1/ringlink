"""Repair unambiguous, explicitly branded television event promotion labels.

Only reviewed show families, not bare words such as Revolution or Dynamite.
Explicit joint-promotion labels/titles are left intact for review.
"""
import re
from collections import Counter

RULES=(
    ("WWE", re.compile(r"^WWE\s+(?:(?:Friday|Thursday|Tuesday)\s+Night\s+)?Smack\s*Down\b|^WWE\s+(?:Monday\s+Night\s+)?Raw\b|^WWE\s+Main\s+Event\b",re.I)),
    ("NXT", re.compile(r"^WWE\s+NXT\b",re.I)),
    ("AEW", re.compile(r"^AEW\s+(?:Dynamite|Collision|Rampage|Dark(?:\s*:\s*Elevation)?|Battle\s+of\s+the\s+Belts)\b",re.I)),
    ("WCW", re.compile(r"^WCW\s+(?:Monday\s+)?Nitro\b|^WCW\s+(?:Thunder|Saturday\s+Night)\b",re.I)),
)
FAMILY={
    "WWE":{"wwe","wwf","world wrestling entertainment","world wrestling federation"},
    "NXT":{"nxt","wwe nxt","wwe","world wrestling entertainment"},
    "AEW":{"aew","all elite wrestling"},
    "WCW":{"wcw","world championship wrestling"},
}
JOINT=re.compile(r"\s(?:x|vs\.?|&|\+|/)\s|/|&|\+",re.I)

def correct_event_promotions(events):
    fixed={}
    audit=Counter()
    examples=[]
    for event_id, (name,day,promo,external_id) in events.items():
        expected=next((label for label,pattern in RULES if pattern.search(name)),None)
        original=promo or ""
        if expected and original.strip().lower() not in FAMILY[expected]:
            joint=bool(JOINT.search(name) or JOINT.search(original))
            audit["eventPromotionReview" if joint else "eventPromotionCorrections"]+=1
            examples.append({"sourceEventId":event_id,"event":name,"date":day,
                             "sourcePromotion":promo,"expectedPromotion":expected,
                             "action":"review" if joint else "corrected"})
            if not joint:
                promo=expected
        fixed[event_id]=(name,day,promo,external_id)
    return fixed,audit,examples
