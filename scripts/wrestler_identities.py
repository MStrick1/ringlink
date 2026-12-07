"""Conservative identity cleanup for the pinned Ringside snapshot."""
import re
import unicodedata
from collections import Counter, defaultdict

# These two source IDs were identified as the same Kane in a user report.
# Verify the source names as well, so an ID reused in another snapshot cannot merge blindly.
REVIEWED = [("Kane", {"4148", "5244"})]
# Distinctive ring names and known variations, including user-reported duplicates.
# Exact normalized names only; never match a substring or generic nickname.
CANONICAL_NAMES = [
    ("AJ Styles", ["AJ Styles"]),
    ("AJ Lee", ["AJ Lee"]),
    ("AR Fox", ["AR Fox"]),
    ("Angélico", ["Angelico"]),
    ("Britt Baker", ["Britt Baker", "Dr. Britt Baker", "Dr. Britt Baker, D.M.D.", "Britt Baker D.M.D."]),
    ("Anna Jay", ["Anna Jay", "Anna Jay A.S."]),
    # Verified aliases: https://www.cagematch.net/?id=28&nr=1030
    ("Nick Jackson", ["Nick Jackson", "Nicholas Jackson", "Jeremy Buck"]),
    ("Matt Jackson", ["Matt Jackson", "Matthew Jackson", "Max Buck"]),
]
CHAMPION = re.compile(r"\s*\((?:c|champion)\)\s*$", re.I)

def clean_name(name):
    name = name.strip()
    while True:
        cleaned = CHAMPION.sub("", name).strip()
        if cleaned == name:
            break
        name = cleaned
    if len(name) > 1 and (name[0], name[-1]) in {('"','"'), ("“","”")}:
        name = name[1:-1].strip()
    return name

def key(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s).casefold() if c.isalnum())

def reconcile(records, aliases_by_id, participant_groups):
    """Return source-ID -> representative ID, display labels, aliases, and audit counters."""
    names = {i: clean_name(r["ring_name"]) or r["ring_name"] for i,r in records.items()}
    parent = {i:i for i in names}
    members = {i:{i} for i in names}
    cooccur = defaultdict(set)
    opponents = defaultdict(set)
    for ps in participant_groups:
        ids = {p[0] for p in ps if p[0] in parent}
        for i in ids:
            cooccur[i].update(ids-{i})
        # Corroboration only: small, non-entry-order bouts with distinct sides.
        if len(ps)==2 and len(ids)==2 and not any(p[2] for p in ps):
            a,b=ps
            if (not a[1] and not b[1]) or (a[1] and b[1] and a[1]!=b[1]):
                opponents[a[0]].add(b[0]); opponents[b[0]].add(a[0])
    audit = Counter()
    def root(i):
        while parent[i] != i:
            i = parent[i]
        return i
    def merge(a,b,reason):
        a,b = root(a),root(b)
        if a == b:
            return True
        if any(cooccur[i] & members[b] for i in members[a]):
            audit["identityMergeConflicts"] += 1
            return False
        # Stable representative independent of set iteration.
        a,b = sorted((a,b))
        parent[b] = a
        members[a].update(members.pop(b))
        audit[reason] += 1
        return True
    # Stable external profile IDs are strong identity evidence, when populated.
    by_profile = defaultdict(list)
    for i,r in records.items():
        v = r.get("cagematch_id","")
        if v.isdigit() and int(v)>0:
            by_profile[str(int(v))].append(i)
    for ids in by_profile.values():
        for i in ids[1:]:
            merge(ids[0],i,"identityProfileMerges")
    for label,ids in REVIEWED:
        eligible=sorted(i for i in ids if i in names and key(names[i])==key(label))
        for i in eligible[1:]:
            merge(eligible[0],i,"identityReviewedMerges")
    # Require both a matching ring name and a matching non-placeholder real name.
    by_real = defaultdict(list)
    for i,r in records.items():
        real=key(r.get("real_name",""))
        if len(real)>=5 and real not in {"unknown","notknown","unavailable","private","anonymous"}:
            by_real[(key(names[i]),real)].append(i)
    for ids in by_real.values():
        for i in ids[1:]:
            merge(ids[0],i,"identityRealNameMerges")
    # User-reported / distinctive known names, including their unmarked records.
    canonical_keys = {key(n): label for label, variants in CANONICAL_NAMES for n in [label,*variants]}
    by_known = defaultdict(list)
    for i,n in names.items():
        if key(n) in canonical_keys:
            by_known[canonical_keys[key(n)]].append(i)
    for ids in by_known.values():
        ids=sorted(ids)
        for i in ids[1:]:
            merge(ids[0],i,"identityKnownNameMerges")
    # For other potential duplicates, require corroboration. Source aliases
    # are candidates, not proof: the same alias can belong to multiple people.
    def profile(i):
        v=records[i].get("cagematch_id","")
        return str(int(v)) if v.isdigit() and int(v)>0 else ""
    def real_name(i):
        v=key(records[i].get("real_name",""))
        return v if len(v)>=5 and v not in {"unknown","notknown","unavailable","private","anonymous","notavailable","notspecified"} else ""
    def values(group,fn):
        return {v for i in members[group] if (v:=fn(i))}
    def compatible(a,b):
        for fn in (profile,real_name):
            x,y=values(a,fn),values(b,fn)
            if x and y and x!=y:
                return False
        return True
    def shared_opponents(a,b):
        x={root(j) for i in members[a] for j in opponents[i]}
        y={root(j) for i in members[b] for j in opponents[i]}
        return len((x&y)-{a,b})
    by_ring=defaultdict(list)
    for i,n in names.items():
        by_ring[key(n)].append(i)
    candidates={}
    def propose(i,j,threshold):
        if i==j:
            return
        pair=tuple(sorted((i,j)))
        candidates[pair]=min(candidates.get(pair,threshold),threshold)
    for ids in by_ring.values():
        for pos,i in enumerate(ids):
            for j in ids[pos+1:]:
                propose(i,j,3)
    for i in names:
        for alias in aliases_by_id.get(i,[]):
            k=key(clean_name(alias))
            # Avoid linking short/generic aliases or self-name-only claims.
            if len(k)<5 or k==key(names[i]):
                continue
            for j in by_ring.get(k,[]):
                propose(i,j,3)
    # Re-evaluate candidates after earlier merges, but do not merge solely
    # on name equality or transitive alias overlap.
    for (i,j),threshold in sorted(candidates.items()):
        a,b=root(i),root(j)
        if a==b:
            continue
        if compatible(a,b) and shared_opponents(a,b)>=threshold:
            merge(a,b,"identityHistoryMerges")
    # A champion marker is match status, not a gimmick. Attach it only when
    # the underlying unmarked name has one unambiguous identity.
    by_base=defaultdict(list)
    for i,n in names.items():
        by_base[key(n)].append(i)
    for ids in by_base.values():
        plain={root(i) for i in ids if not CHAMPION.search(records[i]["ring_name"])}
        if len(plain)==1:
            target=next(iter(plain))
            for i in ids:
                if CHAMPION.search(records[i]["ring_name"]):
                    if compatible(root(target),root(i)):
                        merge(target,i,"identityChampionMerges")
    mapping={i:root(i) for i in names}
    groups=defaultdict(list)
    for i,r in mapping.items():
        groups[r].append(i)
    labels={}
    for r,ids in groups.items():
        # Prefer an unannotated name. Reviewed canonical spelling wins when present.
        preferred=next((label for label,reviewed in REVIEWED if reviewed & set(ids) and any(key(names[i])==key(label) for i in ids)),None)
        best=min(ids,key=lambda i:(bool(CHAMPION.search(records[i]["ring_name"])),records[i]["ring_name"]!=names[i],i))
        known={canonical_keys[key(names[i])] for i in ids if key(names[i]) in canonical_keys}
        labels[r]=preferred or (next(iter(known)) if len(known)==1 else names[best])
    collisions=Counter(key(n) for n in labels.values())
    labels={r:n if collisions[key(n)]==1 else f"{n} [Ringside {r}]" for r,n in labels.items()}
    all_aliases=defaultdict(set)
    for r,ids in groups.items():
        for i in ids:
            for alias in [records[i]["ring_name"],names[i],*aliases_by_id.get(i,[])]:
                for value in (alias,clean_name(alias)):
                    if value and value!=labels[r]:
                        all_aliases[labels[r]].add(value)
    audit["sourceIdentities"]=len(names)
    audit["canonicalIdentities"]=len(groups)
    audit["identityMerges"]=len(names)-len(groups)
    audit["unresolvedNameCollisions"]=sum(1 for v in collisions.values() if v>1)
    return mapping,labels,all_aliases,audit
