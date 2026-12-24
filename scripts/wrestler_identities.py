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
    # Reviewed distinct in-ring aliases; both occur as separate source profiles.
    # https://www.wwe.com/index.php/superstars/hulkhogan
    ("Hulk Hogan", ["Hulk Hogan", "Hollywood Hogan", "Hollywood Hulk Hogan"]),
    # AEW June 8, 2022 results identify "Hangman" Page versus David Finlay.
    # https://www.allelitewrestling.com/post/aew-dynamite-results-for-june-8-2022
    ("Adam Page", ["Adam Page", "Hangman Page", "Hangman Adam Page"]),
    # Match the reviewed Edge group in game-pairs.js and the starter archive.
    ("Adam Copeland", ["Edge", "Cope"]),
    ("AJ Styles", ["AJ Styles"]),
    ("AJ Lee", ["AJ Lee"]),
    ("AR Fox", ["AR Fox"]),
    ("Angélico", ["Angelico"]),
    ("Britt Baker", ["Britt Baker", "Dr. Britt Baker", "Dr. Britt Baker, D.M.D.", "Britt Baker D.M.D."]),
    ("Anna Jay", ["Anna Jay", "Anna Jay A.S."]),
    # Verified aliases: https://www.cagematch.net/?id=28&nr=1030
    ("Nick Jackson", ["Nick Jackson", "Nicholas Jackson", "Jeremy Buck"]),
    ("Matt Jackson", ["Matt Jackson", "Matthew Jackson", "Max Buck"]),
    ("Brutus Beefcake", ["Brutus Beefcake", 'Brutus "The Barber" Beefcake', "Ed Leslie"]),
    ("The Butcher (Andy Williams)", ["The Butcher (Andy Williams)"]),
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

# Shared characters are not identities. Exact normalized bare names only;
# numbered or otherwise disambiguated incarnations are not collapsed here.
REUSED_NAMES = ("The Butcher", "Butcher", "Tiger Mask", "Black Tiger", "Sin Cara",
                "Doink the Clown", "Doink", "Suicide", "La Parka", "The Patriot",
                "Patriot", "The Destroyer", "Destroyer", "Mistico", "Rey Mysterio")
REUSED_KEYS = {key(n) for n in REUSED_NAMES}

def reconcile(records, aliases_by_id, participant_groups, verified_sides=None, details=None):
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
        if verified_sides is None and len(ps)==2 and len(ids)==2 and not any(p[2] for p in ps):
            a,b=ps
            if (not a[1] and not b[1]) or (a[1] and b[1] and a[1]!=b[1]):
                opponents[a[0]].add(b[0]); opponents[b[0]].add(a[0])
    if verified_sides is not None:
        for sides in verified_sides:
            for j, side in enumerate(sides):
                for other in sides[j+1:]:
                    for a in side:
                        for b in other:
                            if a in parent and b in parent and a != b:
                                opponents[a].add(b)
                                opponents[b].add(a)
    audit = Counter()
    audit["sourceAliasRows"] = sum(len(v) for v in aliases_by_id.values())
    def note(bucket,a,b,reason):
        if details is not None:
            details.setdefault(bucket, []).append({"left":sorted(members[a]),"right":sorted(members[b]),
                "leftNames":sorted({names[i] for i in members[a]}),
                "rightNames":sorted({names[i] for i in members[b]}),"reason":reason})
    def root(i):
        while parent[i] != i:
            i = parent[i]
        return i
    def profile(i):
        v=records[i].get("cagematch_id","")
        return str(int(v)) if v.isdigit() and int(v)>0 else ""
    def real_name(i):
        v=key(records[i].get("real_name",""))
        return v if len(v)>=5 and v not in {"unknown","notknown","unavailable","private","anonymous","notavailable","notspecified","notprovided","undisclosed"} else ""
    def birth(i):
        v=records[i].get("birth_date","")
        return v if re.fullmatch(r"\d{4}-\d{2}-\d{2}",v) and not v.startswith("0000") else ""
    def values(group,fn):
        return {v for i in members[group] if (v:=fn(i))}
    def compatible(a,b):
        for fn in (profile,real_name,birth,lambda i:records[i].get('identity_partition','')):
            x,y=values(a,fn),values(b,fn)
            if x and y and x!=y:
                return False
        return True
    def merge(a,b,reason):
        a,b = root(a),root(b)
        if a == b:
            return True
        if any(cooccur[i] & members[b] for i in members[a]):
            audit["identityMergeConflicts"] += 1
            note("conflicts",a,b,"co-participants")
            return False
        if not compatible(a,b):
            audit["identityMetadataConflicts"] += 1
            note("conflicts",a,b,"conflicting profile, real name or birth date")
            return False
        # An inherited character can share opponents and even reciprocal alias
        # claims with a successor. Neither is sufficient for a known shared name.
        if reason in {"identityHistoryMerges","identityReciprocalAliasMerges","identityChampionMerges"}:
            if any(key(names[i]) in REUSED_KEYS for i in members[a] | members[b]):
                audit["identityReusedNameBlocks"] += 1
                note("conflicts",a,b,"reviewed reused ring name; stronger identity evidence required")
                return False
        note("merges",a,b,reason)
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
    # For other potential duplicates, require corroboration.
    def shared_opponents(a,b):
        x={root(j) for i in members[a] for j in opponents[i]}
        y={root(j) for i in members[b] for j in opponents[i]}
        return len((x&y)-{a,b})
    by_ring=defaultdict(list)
    for i,n in names.items():
        by_ring[key(n)].append(i)
    # Explicit alias rows are directional evidence, not equivalence classes.
    alias_keys={i:{key(clean_name(v)) for v in aliases_by_id.get(i,[]) if len(key(clean_name(v)))>=5}
                for i in names}
    claims=defaultdict(set)
    for i,keys in alias_keys.items():
        for k in keys:
            claims[k].add(i)
    candidates=set()
    for ids in by_ring.values():
        for pos,i in enumerate(ids):
            for j in ids[pos+1:]:
                candidates.add(tuple(sorted((i,j))))
    for i,keys in alias_keys.items():
        for k in keys:
            for j in by_ring.get(k,[]):
                if i!=j:
                    candidates.add(tuple(sorted((i,j))))
    audit["identityCandidates"]=len(candidates)
    def group_keys(g):
        return {key(names[i]) for i in members[g]}
    def group_aliases(g):
        return {k for i in members[g] for k in alias_keys[i]}
    def unique_claim(k,owner,target):
        # Ignore self-claims, but reject a third party using or claiming the name.
        return {root(i) for i in by_ring.get(k,())}=={target} and {root(i) for i in claims.get(k,())}<={owner,target}
    # Evaluate strongest source evidence before history-based candidates.
    for i,j in sorted(candidates):
        a,b=root(i),root(j)
        if a==b:
            continue
        ak,bk=group_keys(a),group_keys(b)
        forward=group_aliases(a)&(bk-ak)
        reverse=group_aliases(b)&(ak-bk)
        f=any(unique_claim(k,a,b) for k in forward)
        r=any(unique_claim(k,b,a) for k in reverse)
        same_real=bool(values(a,real_name)&values(b,real_name))
        if f and r:
            merge(a,b,"identityReciprocalAliasMerges")
        elif (f or r) and same_real:
            merge(a,b,"identityAliasRealNameMerges")
    for i,j in sorted(candidates):
        a,b=root(i),root(j)
        if a==b:
            continue
        if shared_opponents(a,b)>=3:
            merge(a,b,"identityHistoryMerges")
    for i,j in sorted(candidates):
        a,b=root(i),root(j)
        if a!=b:
            audit["identityUnresolvedCandidates"]+=1
            note("review",a,b,"insufficient or conflicting evidence")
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

