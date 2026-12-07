"""Read-only diagnostic of source participant coverage and importer decisions."""
from collections import Counter, defaultdict
import unicodedata

WATCH = {
    "Nick Jackson": ("Nick Jackson", "Nicholas Jackson", "Jeremy Buck", "Nick Massie", "Nicholas Massie"),
    "Matt Jackson": ("Matt Jackson", "Matthew Jackson", "Max Buck", "Matt Massie", "Matthew Massie"),
    "Dax Harwood": ("Dax Harwood", "Scott Dawson"),
    "Cash Wheeler": ("Cash Wheeler", "Dash Wilder"),
    "Jimmy Uso": ("Jimmy Uso", "Jonathan Fatu"),
    "Jey Uso": ("Jey Uso", "Joshua Fatu"),
}

def key(value):
    return "".join(c for c in unicodedata.normalize("NFKD", value or "").lower() if c.isalnum())

class CoverageAudit:
    def __init__(self, records, aliases, identity, names, watch=WATCH):
        self.identity = identity
        self.names = names
        self.watch = watch
        self.groups = defaultdict(list)
        self.identities = {}
        for label, terms in watch.items():
            wanted = {key(t) for t in terms}
            roots = {identity[i] for i, r in records.items()
                     if i in identity and any(key(v) in wanted for v in
                         [r["ring_name"], r.get("real_name", ""), *aliases.get(i, [])])}
            for root in sorted(roots):
                self.groups[root].append(label)
                self.identities[(label, root)] = {
                    "canonical": names[root],
                    "sourceRows": [{"id": i, "ringName": records[i]["ring_name"]}
                                   for i in sorted(identity) if identity[i] == root],
                    "sourceMatchGroups": 0, "sourceCoParticipants": set(),
                    "explicitOpponentsBeforeFilters": set(), "qualifiedOpponents": set(),
                    "decisions": Counter(), "rejectedTypes": Counter(), "examples": defaultdict(list),
                    "witnessMatches": 0,
                }

    def observe(self, mid, k, stip, raw, decision, pairs=(), retained=False, outcomes=None):
        roots = {self.identity[i] for i, _, _ in raw if i in self.identity}
        watched = roots & self.groups.keys()
        if not watched:
            return
        # Diagnostic only: explicit cross-team rows can still belong to an excluded or malformed match.
        # Never turn co-participants or rejected rows into accepted game edges.
        for root in watched:
            explicit = set()
            for i, t, _ in raw:
                if self.identity.get(i) != root or not t.isdigit():
                    continue
                explicit.update(self.identity[j] for j, u, _ in raw
                                if j in self.identity and self.identity[j] != root
                                and u.isdigit() and int(u) != int(t))
            qualified = {b if a == root else a for a, b in pairs if root in (a, b)}
            for label in self.groups[root]:
                r = self.identities[(label, root)]
                r["sourceMatchGroups"] += 1
                r["sourceCoParticipants"].update(roots - {root})
                r["explicitOpponentsBeforeFilters"].update(explicit)
                r["qualifiedOpponents"].update(qualified)
                r["decisions"][decision] += 1
                if decision not in {"qualified", "qualifiedOutcomeRecovered"}:
                    r["rejectedTypes"][k or "(empty)"] += 1
                    if len(r["examples"][decision]) < 3:
                        r["examples"][decision].append({"matchId": mid, "type": k, "stipulation": stip,
                            "participants": [{"id": i, "team": t, "entry": e, "result": (outcomes or {}).get(i, "")} for i,t,e in raw]})
                if retained:
                    r["witnessMatches"] += 1

    def report(self):
        result = {}
        for label in self.watch:
            entries = []
            for (name, root), r in self.identities.items():
                if name != label:
                    continue
                entry = dict(r)
                for field in ("sourceCoParticipants", "explicitOpponentsBeforeFilters", "qualifiedOpponents"):
                    values = r[field]
                    entry[field] = len(values)
                    if field == "qualifiedOpponents":
                        entry["qualifiedOpponentNames"] = sorted(self.names[i] for i in values)
                entry["decisions"] = dict(r["decisions"])
                entry["rejectedTypes"] = dict(r["rejectedTypes"])
                entry["examples"] = dict(r["examples"])
                entries.append(entry)
            result[label] = entries
        return result
