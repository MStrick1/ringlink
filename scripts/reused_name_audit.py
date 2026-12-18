"""Read-only source-level audit of known reused names and their alias claims.

Do not infer identity from an era, promotion or opponent alone. In particular,
multiple careers already stored under ONE source ID require occurrence-level
review; blocking merges of separate IDs cannot fix them.
"""
from collections import Counter, defaultdict
from datetime import date
from wrestler_identities import REUSED_KEYS, clean_name, key
from composite_wrestlers import pieces

def audit_reused_names(records, aliases, parts, matches, events):
    watch=defaultdict(set)
    reasons=defaultdict(set)
    for i,r in records.items():
        for member in pieces(r["ring_name"]):
            k=key(clean_name(member))
            if k in REUSED_KEYS:
                watch[k].add(i)
                reasons[(k,i)].add("ring name" if len(pieces(r["ring_name"]))==1 else "composite member")
        for alias in aliases.get(i,()):
            if key(clean_name(alias)) in REUSED_KEYS:
                k=key(clean_name(alias))
                watch[k].add(i)
                reasons[(k,i)].add("alias claim")
    watched={i for rows in watch.values() for i in rows}
    appearances=defaultdict(Counter)
    years=defaultdict(set)
    examples=defaultdict(dict)
    for m in matches:
        mid=m["id"]
        present={i for i,_,_ in parts.get(mid,())} & watched
        if not present:
            continue
        event,day,promotion,_=events.get(m["event_id"],("","","",""))
        try:
            year=date.fromisoformat(day).year
        except (TypeError,ValueError):
            year=None
        bucket=(promotion or "(unknown)",str(year//10*10)+"s" if year else "(unknown date)")
        for i in present:
            appearances[i][bucket]+=1
            if year:
                years[i].add(year)
            examples[i].setdefault(bucket,{"matchId":mid,"event":event,"date":day,"promotion":promotion,
                                          "participants":[{"id":j,"name":records.get(j,{}).get("ring_name",""),"team":t}
                                                          for j,t,_ in parts[mid]]})
    result={}
    for k,group in sorted(watch.items()):
        rows=[]
        for i in sorted(group):
            r=records[i]
            buckets=appearances[i]
            y=sorted(years[i])
            rows.append({"sourceId":i,"name":r["ring_name"],"evidence":sorted(reasons[(k,i)]),
                         "externalProfile":r.get("cagematch_id",""),"realName":r.get("real_name",""),
                         "sourceMatches":sum(buckets.values()),"firstYear":y[0] if y else None,
                         "lastYear":y[-1] if y else None,
                         "promotionDecades":[{"promotion":p,"decade":d,"matches":n,"example":examples[i][(p,d)]}
                                             for (p,d),n in sorted(buckets.items())]})
        result[k]={"sourceRows":rows,"requiresOccurrenceReview":any("ring name" in r["evidence"] or "composite member" in r["evidence"] for r in rows)}
    return result

def canonical_review(report, mapping, names):
    return {k:[{"sourceId":r["sourceId"],"sourceName":r["name"],
                "canonical":names.get(mapping.get(r["sourceId"])),
                "sourceMatches":r["sourceMatches"]} for r in v["sourceRows"]]
            for k,v in report.items()}
