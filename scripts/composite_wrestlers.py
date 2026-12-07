"""Expand source rows that represent lists of wrestlers, never individual identities."""
import re
from collections import defaultdict
from functools import lru_cache
from wrestler_identities import clean_name, key

# Commas before conventional individual suffixes are not member separators.
SUFFIX = re.compile(r"^(?:jr\.?|sr\.?|ii|iii|iv|v|d\.?\s*m\.?\s*d\.?|ph\.?\s*d\.?)$", re.I)
DELIMITER = re.compile(r"\s*[,;]\s*|\s+(?:&|\+)\s+")

def pieces(name):
    chunks = DELIMITER.split(clean_name(name))
    result = []
    for chunk in chunks:
        if result and SUFFIX.fullmatch(chunk):
            result[-1] += ", " + chunk
        else:
            result.append(chunk)
    return result

def is_list(name):
    return len(pieces(name)) > 1

def resolve_lists(composites, individual_records, identity, labels, aliases):
    lookup = defaultdict(set)
    for i, r in individual_records.items():
        root = identity[i]
        for value in [r["ring_name"], labels[root], *aliases.get(labels[root], ())]:
            if not is_list(value):
                lookup[key(clean_name(value))].add(root)
    resolved, unresolved = {}, {}
    for i, r in composites.items():
        chunks = pieces(r["ring_name"])
        members = []
        for chunk in chunks:
            candidates = lookup.get(key(clean_name(chunk)), set())
            if len(candidates) != 1:
                unresolved[i] = {"name": r["ring_name"], "unresolvedMember": chunk,
                                 "candidates": sorted(labels[c] for c in candidates)}
                break
            members.append(next(iter(candidates)))
        else:
            if len(set(members)) != len(members):
                unresolved[i] = {"name": r["ring_name"], "reason": "duplicate member"}
            else:
                resolved[i] = tuple(members)
    return resolved, unresolved

def expand(raw, results, identity, groups):
    """Return canonical participants and outcomes, or None for unknown/conflicting sides.

    Group rows and individual rows may overlap on the same side. Deduplicate only
    when team, entry and nonblank result agree; never erase conflicting evidence.
    """
    entries = {}
    expanded_outcomes = {}
    for i, team, entry in raw:
        members = groups.get(i) or ((identity[i],) if i in identity else ())
        if not members:
            return None
        result = results.get(i, "")
        for member in members:
            assignment = (team, entry)
            if member in entries:
                if entries[member] != assignment:
                    return None
                previous = expanded_outcomes.get(member, "")
                if previous and result and previous != result:
                    return None
                # With no side information, overlapping lists are ambiguous.
                if not team:
                    return None
            entries[member] = assignment
            if result:
                expanded_outcomes[member] = result
    return [(i,t,e) for i,(t,e) in entries.items()], expanded_outcomes

def listed_sides(raw, groups, kind, stip):
    """Two complete member-list rows can supply explicit sides in ordinary tag bouts."""
    if len(raw) != 2 or any(t or e for _,t,e in raw):
        return None
    if kind not in {"singles","tag team","six man tag","trios","eight man tag","ten man tag"}:
        return None
    if re.search(r"battle|rumble|gauntlet|elimination|survivor|multi|three way|four way|five way|six way|handicap|royal|tournament", stip):
        return None
    a,b = (groups.get(i, ()) for i,_,_ in raw)
    expected = {"singles":{2,3,4,5},"tag team":{2,3,4,5},"six man tag":{3},"trios":{3},"eight man tag":{4},"ten man tag":{5}}
    if len(a) != len(b) or len(a) not in expected[kind] or set(a)&set(b):
        return None
    return [list(a),list(b)]
