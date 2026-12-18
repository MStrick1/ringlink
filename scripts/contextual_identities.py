"""Reviewed match-context overrides for reused source ring names.

Ed Leslie: https://www.cagematch.net/?id=2&nr=689&page=20
Andy Williams: https://www.cagematch.net/?id=2&nr=21060
Known examples: WCW Clash XXIX/XXX and AEW Dynamite 196.
No general inference from a wrestler's era alone.
"""
from collections import Counter
from datetime import date
from wrestler_identities import clean_name, key
from composite_wrestlers import pieces

AMBIGUOUS = {"thebutcher","butcher"}
WCW_ID = "context-butcher-wcw"
AEW_ID = "context-butcher-aew"
UNKNOWN_ID = "context-butcher-unresolved"
LABELS = {WCW_ID:"Brutus Beefcake", AEW_ID:"The Butcher (Andy Williams)"}
PROFILES = {WCW_ID:"689", AEW_ID:"21060"}

def ambiguous(name):
    return key(clean_name(name)) in AMBIGUOUS

def context(event):
    if not event:
        return None
    _, raw_date, promo, _ = event
    try:
        day=date.fromisoformat(raw_date)
    except (TypeError,ValueError):
        return None
    promotion=key(promo or "")
    if promotion in {"wcw","worldchampionshipwrestling"} and date(1994,1,1)<=day<=date(1995,12,31):
        return WCW_ID
    if promotion in {"aew","allelitewrestling"} and day>=date(2019,1,1):
        return AEW_ID
    return None

def separate(records, aliases, parts, outcomes, matches, events):
    """Rewrite ambiguous participant occurrences BEFORE identity or edge creation.

    A mixed source row's biography/aliases cannot be inherited by either person.
    Unknown context is retained as an invalid participant, so no partial bout
    can create an unsupported edge. Composite members are rewritten in context.
    """
    counts=Counter()
    affected={i:pieces(r["ring_name"]) for i,r in records.items()
              if any(ambiguous(p) for p in pieces(r["ring_name"]))}
    if not affected:
        return counts
    for i in affected:
        records.pop(i)
        aliases.pop(i,None)
    # Ensure the shared name cannot resolve uniquely to the wrong career when
    # expanding a composite or searching the archive.
    for i,values in list(aliases.items()):
        aliases[i]=[a for a in values if not ambiguous(a)]
    for i,label in LABELS.items():
        if i in records:
            raise ValueError("Reserved context wrestler ID already present")
        records[i]={"id":i,"ring_name":label,"cagematch_id":PROFILES[i],"identity_partition":i}
        aliases[i]=["The Butcher","Butcher"]+ (["Andy Williams"] if i==AEW_ID else [])
    clones={}
    for m in matches:
        mid=m["id"]
        raw=parts.get(mid,())
        if not any(i in affected for i,_,_ in raw):
            continue
        target=context(events.get(m["event_id"]))
        result=outcomes.get(mid,{})
        updated=[]
        counts["contextAffectedMatches"]+=1
        for i,t,e in raw:
            if i not in affected:
                updated.append((i,t,e))
                continue
            if target is None:
                replacement=UNKNOWN_ID
                counts["contextUnresolvedOccurrences"]+=1
            elif len(affected[i])==1:
                replacement=target
            else:
                pair=(i,target)
                if pair not in clones:
                    replacement="context-composite-"+str(len(clones)+1)
                    if replacement in records:
                        raise ValueError("Reserved composite ID already present")
                    clones[pair]=replacement
                    label=", ".join(LABELS[target] if ambiguous(p) else p for p in affected[i])
                    records[replacement]={"id":replacement,"ring_name":label}
                replacement=clones[pair]
            if target:
                counts["contextWCWOccurrences" if target==WCW_ID else "contextAEWOccurrences"]+=1
            updated.append((replacement,t,e))
            if i in result:
                value=result.pop(i)
                if replacement in result and result[replacement]!=value:
                    result[replacement]="conflicting"
                else:
                    result[replacement]=value
        parts[mid]=updated
    return counts
