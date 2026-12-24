"""Build a graph-preserving evidence archive from Ringside CSV tables."""
import argparse, csv, json, os, re, shutil, tempfile, unicodedata, urllib.request
from collections import Counter, defaultdict
from pathlib import Path
from wrestler_identities import reconcile
from coverage_audit import CoverageAudit
from recover_sides import recover
from composite_wrestlers import is_list, resolve_lists, expand, listed_sides
from contextual_identities import separate
from reused_name_audit import audit_reused_names, canonical_review
from event_promotions import correct_event_promotions, promotion_id_audit
from grid_appearances import keys_for_event

BASE = "https://huggingface.co/datasets/datamatters24/ringside-analytics"
REV = "61205b6"
TABLES = {
    "wrestlers": {"id", "ring_name"},
    "wrestler_aliases": {"wrestler_id", "alias"},
    "promotions": {"id", "abbreviation"},
    "events": {"id", "name", "date", "promotion_id", "cagematch_id"},
    "matches": {"id", "event_id", "match_type", "stipulation"},
    "match_participants": {"match_id", "wrestler_id", "team_number", "entry_order"},
}
EXCLUDED = re.compile(r"battle\s*royal|rumble|gauntlet|aztec\s*warfare|royal\s*rampage|casino\s*battle|battle\s*bowl|world\s*war\s*(3|iii)|battle\s*riot", re.I)
ALLOWED = set("singles|tag team|triple threat|fatal four way|four way|five way|six way|ladder|cage|steel cage|hell in a cell|handicap|elimination chamber|war games|wargames|six man tag|eight man tag|ten man tag|trios|three way|deathmatch|hardcore|street fight|no dq|no disqualification|tables|tlc|iron man|last man standing|submission|2 out of 3 falls|two out of three falls".split("|"))

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s).lower() if c.isalnum())

def kind(s):
    return " ".join(re.sub(r"[_-]+", " ", s.lower()).split())

def rows(d, table):
    with (d / (table + ".csv")).open(encoding="utf-8-sig", newline="") as f:
        r = csv.DictReader(f)
        if TABLES[table] - set(r.fieldnames or []):
            raise ValueError(f"Missing required columns: {table}")
        for row in r:
            yield {k: (v or "").strip() for k,v in row.items() if k is not None}

def corroborating_sides(d, parts, outcomes, individuals):
    """Only validated individual-side evidence, before identity reconciliation."""
    for m in rows(d,"matches"):
        mid=m["id"]
        ps=parts.get(mid, ())
        k,stip=kind(m["match_type"]),kind(m["stipulation"])
        if k not in ALLOWED or EXCLUDED.search(k+" "+stip) or any(p[2] for p in ps):
            continue
        ids=[p[0] for p in ps]
        if len(ids)<2 or len(ids)!=len(set(ids)) or any(i not in individuals for i in ids):
            continue
        sides=recover(k,stip,ps,outcomes.get(mid,{}))
        if sides:
            if k=="singles":
                k="tag team"
        elif k=="singles" and len(ids)==2 and all(not p[1] for p in ps):
            sides=[[ids[0]],[ids[1]]]
        elif all(re.fullmatch(r"\d+",p[1]) for p in ps):
            teams=defaultdict(list)
            for i,t,_ in ps:
                teams[int(t)].append(i)
            sides=list(teams.values())
        else:
            continue
        if (len(sides)<2 or (k=="singles" and (len(ids)!=2 or len(sides)!=2))
            or (k=="tag team" and any(len(s)<2 for s in sides))
            or (k in {"triple threat","three way"} and (len(sides)!=3 or len(ids)!=3))
            or (k in {"fatal four way","four way"} and (len(sides)!=4 or len(ids)!=4))):
            continue
        yield sides

def mystery_debut_years(individuals, identity, names, used, earliest):
    """Explicit source debut metadata only; never infer debut from a witness.
    Conflicting or impossible dates are omitted, not resolved by picking the earliest.
    """
    candidates=defaultdict(set)
    for i,r in individuals.items():
        root=identity.get(i)
        if root not in used:
            continue
        for field in ("debut_date","debut_year","debut"):
            value=r.get(field,"")
            match=re.fullmatch(r"(\d{4})(?:-\d{2}(?:-\d{2})?)?",value)
            if match and 1800<=int(match[1])<=2100:
                candidates[root].add(int(match[1]))
    return {names[i]:next(iter(years)) for i,years in sorted(candidates.items())
            if len(years)==1 and i in earliest and next(iter(years))<=earliest[i]}

def convert(d, diagnostics=None):
    d = Path(d)
    report = Counter()
    records = {r["id"]: r for r in rows(d,"wrestlers") if r["id"] and r["ring_name"]}
    aliases_by_id = defaultdict(list)
    for r in rows(d,"wrestler_aliases"):
        if r["wrestler_id"] in records and r["alias"]:
            aliases_by_id[r["wrestler_id"]].append(r["alias"])
    promos = {r["id"]:r["abbreviation"] for r in rows(d,"promotions")}
    event_rows = {r["id"]:r for r in rows(d,"events")}
    source_events = {i:(r["name"],r["date"],promos.get(r["promotion_id"]),r["cagematch_id"]) for i,r in event_rows.items()}
    events,promotion_audit,promotion_examples=correct_event_promotions(source_events)
    promotion_buckets=promotion_id_audit(source_events,{i:r["promotion_id"] for i,r in event_rows.items()},promotion_examples)
    print("RingLink promotion ID/year audit:",json.dumps({"suspectBuckets":len(promotion_buckets),"examples":promotion_buckets[:40]},ensure_ascii=False),flush=True)
    report.update(promotion_audit)
    print("RingLink event promotion corrections:",json.dumps({"counts":dict(promotion_audit),"examples":promotion_examples[:100]},ensure_ascii=False),flush=True)
    if diagnostics is not None:
        diagnostics["eventPromotionAudit"]={"counts":dict(promotion_audit),"events":promotion_examples,"sourceIdYearBuckets":promotion_buckets}
    parts = defaultdict(list)
    outcomes = defaultdict(dict)
    outcome_counts = Counter()
    for r in rows(d,"match_participants"):
        mid, wid = r["match_id"], r["wrestler_id"]
        parts[mid].append((wid,r["team_number"],r["entry_order"]))
        outcome = r.get("result", "").lower()
        outcome_counts[outcome or "(blank)"] += 1
        if outcome:
            outcomes[mid][wid] = outcome
    print("RingLink source participant result labels:", json.dumps(dict(outcome_counts), sort_keys=True), flush=True)
    reused_report = audit_reused_names(records,aliases_by_id,parts,rows(d,"matches"),events) if diagnostics is not None else None
    if reused_report is not None:
        print("RingLink reused ring name source audit:",json.dumps(reused_report,ensure_ascii=False),flush=True)
    context_counts=separate(records,aliases_by_id,parts,outcomes,rows(d,"matches"),events)
    report.update(context_counts)
    print("RingLink reviewed contextual identity corrections:",json.dumps(dict(context_counts),sort_keys=True),flush=True)
    composites = {i:r for i,r in records.items() if is_list(r["ring_name"])}
    individuals = {i:r for i,r in records.items() if i not in composites}
    # Composite rows are never identity candidates or aliases of one person.
    individual_aliases = {i:[a for a in values if not is_list(a)]
                          for i,values in aliases_by_id.items() if i in individuals}
    identity_details = {} if diagnostics is not None else None
    identity,names,aliases,audit = reconcile(individuals,individual_aliases,parts.values(),
        verified_sides=corroborating_sides(d,parts,outcomes,individuals),details=identity_details)
    report.update(audit)
    if reused_report is not None:
        print("RingLink reused ring name canonical audit:",json.dumps(canonical_review(reused_report,identity,names),ensure_ascii=False),flush=True)
    if identity_details is not None:
        print("RingLink alias identity audit:", json.dumps({"counts":dict(audit),
            **{bucket:{"total":len(entries),"examples":entries[:50]} for bucket,entries in identity_details.items()}},
            ensure_ascii=False), flush=True)
    groups, unresolved_groups = resolve_lists(composites, individuals, identity, names, aliases)
    report.update({"compositeSourceRows":len(composites), "compositeResolvedRows":len(groups),
                   "compositeUnresolvedRows":len(unresolved_groups)})
    print("RingLink composite wrestler cleanup:", json.dumps({
        "resolved": len(groups), "unresolved": len(unresolved_groups),
        "resolvedExamples": [{"name":composites[i]["ring_name"],"members":[names[j] for j in members]}
                             for i,members in list(groups.items())[:12]],
        "unresolvedExamples":list(unresolved_groups.values())[:30]}, ensure_ascii=False), flush=True)
    coverage = CoverageAudit(individuals, individual_aliases, identity, names) if diagnostics is not None else None
    seen, used, witnesses = set(), set(), []
    earliest = {}
    # Quiz appearance metadata is independent of opposing-side eligibility.
    # Collect before filtering match types or dropping redundant witnesses.
    career_promotions = defaultdict(dict)
    career_stipulations = defaultdict(dict)
    # The connection archive intentionally drops rematches. Keep separate
    # compact event/decade/branding witnesses for grid trivia before that drop.
    grid_references = defaultdict(dict)
    grid_event_keys = {eid: keys_for_event(event) for eid, event in events.items()}
    for m in rows(d,"matches"):
        report["sourceMatches"] += 1
        mid = m["id"]
        k,stip = kind(m["match_type"]),kind(m["stipulation"])
        ps = parts.pop(mid, [])
        raw = ps
        raw_outcomes = outcomes.pop(mid, {})
        has_group = any(i in composites for i,_,_ in raw)
        audit_raw, audit_outcomes = raw, raw_outcomes
        event_meta=events.get(m["event_id"])
        appearance_ids=[]
        for wid,_,_ in raw:
            if wid in identity:
                appearance_ids.append(identity[wid])
            elif wid in groups:
                appearance_ids.extend(groups[wid])
            else:
                appearance_ids=[]
                break
        if event_meta and all(event_meta[:3]) and len(appearance_ids)>=2 and len(set(appearance_ids))==len(appearance_ids):
            event_name,event_date,event_promo,event_id=event_meta
            appearance_url="https://www.cagematch.net/?id=1&nr="+event_id if event_id.isdigit() and int(event_id)>0 else BASE+"/tree/"+REV
            appearance_kind=k+(" ("+stip+")" if stip and stip!=k else "")
            appearance={"event":event_name,"date":event_date,"promotion":event_promo,"kind":appearance_kind,"url":appearance_url}
            # Positive attendance only, including Rumbles and other formats
            # excluded from the connection graph. No inferred opposing sides.
            if k or stip:
                for i in appearance_ids:
                    career_promotions[i].setdefault(event_promo,appearance)
                    for key in grid_event_keys.get(m["event_id"], ()):
                        grid_references[i].setdefault(key, (mid, appearance))
                    if re.search(r"texas|chamber|blood|guts|cell|war\s*games|rumble|ladder|tlc|collar|coffin|casket|buried|inferno|iron|standing|quit|lights\s*out|barbed|death|cage|tables|strap|falls\s*count|street\s*fight",appearance_kind,re.I):
                        career_stipulations[i].setdefault(appearance_kind,appearance)
        def observe(decision, pairs=(), retained=False):
            if coverage is not None:
                coverage.observe(mid, k, stip, audit_raw, decision, pairs, retained, audit_outcomes)
        if EXCLUDED.search(k+" "+stip) or any(p[2] for p in ps):
            report["excludedBattleRoyalOrGauntlet"] += 1
            observe("excludedBattleRoyalOrGauntlet")
            continue
        if k not in ALLOWED:
            report["unknownMatchType"] += 1
            observe("unknownMatchType")
            continue
        if has_group:
            report["compositeMatchGroups"] += 1
            expanded = expand(raw, raw_outcomes, identity, groups)
            if expanded is None:
                report["compositeRejectedMatches"] += 1
                observe("compositeUnresolvedOrConflict")
                continue
            ps, canonical_outcomes = expanded
            audit_raw, audit_outcomes = ps, canonical_outcomes
        else:
            if any(p[0] not in identity for p in ps):
                report["invalidParticipants"] += 1
                observe("invalidParticipants")
                continue
            ps = [(identity[i],team,entry) for i,team,entry in ps]
            canonical_outcomes = {identity[i]: v for i, v in raw_outcomes.items() if i in identity}
        ids = [p[0] for p in ps]
        if len(ids)<2 or len(ids)!=len(set(ids)) or any(i not in names for i in ids):
            report["invalidParticipants"] += 1
            observe("invalidParticipants")
            continue
        teams = defaultdict(list)
        recovered = False
        # Use participant results only when team IDs are wholly absent and the
        # match format and balanced outcome groups support exactly two sides.
        # Source rows that are two explicit lists preserve their member grouping.
        list_sides = listed_sides(raw, groups, k, stip) if has_group else None
        recovered_sides = recover(k, stip, ps, canonical_outcomes)
        if list_sides:
            teams = {str(i): side for i, side in enumerate(list_sides)}
            if k == "singles":
                k = "tag team"
        elif recovered_sides:
            teams = {str(i): side for i, side in enumerate(recovered_sides)}
            recovered = True
            if k == "singles":
                k = "tag team"
        elif k=="singles" and len(ids)==2 and all(not p[1] for p in ps):
            teams = {"0":[ids[0]],"1":[ids[1]]}
        elif all(re.fullmatch(r"\d+",p[1]) for p in ps):
            for i,t,_ in ps:
                teams[str(int(t))].append(i)
        else:
            report["ambiguousTeams"] += 1
            observe("ambiguousTeams")
            continue
        sides = list(teams.values())
        # A mislabeled singles bout can explicitly contain two multi-person sides.
        if has_group and k == "singles" and len(sides) == 2 and len(ids) > 2:
            k = "tag team" if all(len(s)>=2 for s in sides) else "handicap"
        if (len(sides)<2 or (k=="singles" and (len(ids)!=2 or len(sides)!=2))
            or (k=="tag team" and any(len(s)<2 for s in sides))
            or (k in {"triple threat","three way"} and (len(sides)!=3 or len(ids)!=3))
            or (k in {"fatal four way","four way"} and (len(sides)!=4 or len(ids)!=4))):
            report["ambiguousTeams"] += 1
            observe("ambiguousTeams")
            continue
        e = events.get(m["event_id"])
        if not e or not all(e[:3]):
            report["missingEventMetadata"] += 1
            observe("missingEventMetadata")
            continue
        event,date,promo,eid = e
        if re.match(r"^\d{4}(?:$|[-/.])",date):
            year=int(date[:4])
            for i in ids:
                earliest[i]=min(earliest.get(i,year),year)
        pairs = {tuple(sorted((a,b))) for j,side in enumerate(sides) for other in sides[j+1:] for a in side for b in other}
        report["qualifyingMatches"] += 1
        if has_group:
            report["compositeQualifiedMatches"] += 1
            report["compositeNewPairs"] += len(pairs-seen)
        if recovered:
            report["outcomeRecoveredMatches"] += 1
            report["outcomeRecoveredNewPairs"] += len(pairs-seen)
        observe("qualifiedOutcomeRecovered" if recovered else "qualified", pairs, bool(pairs-seen))
        if not pairs-seen:
            continue
        seen.update(pairs)
        used.update(ids)
        url = "https://www.cagematch.net/?id=1&nr="+eid if eid.isdigit() and int(eid)>0 else BASE+"/tree/"+REV
        witnesses.append({"id":"ringside-"+mid,"event":event,"date":date,"promotion":promo,"kind":k+(" ("+stip+")" if stip and stip!=k else ""),"url":url,"sides":[[names[i] for i in side] for side in sides]})
    if coverage is not None:
        for mid, raw in parts.items():
            coverage.observe(mid, "", "", raw, "orphanParticipantGroup")
        diagnostics.update(coverage.report())
    report.update({"witnessMatches":len(witnesses),"opponentPairs":len(seen),"wrestlers":len(used),"orphanParticipantGroups":len(parts)})
    debut_years=mystery_debut_years(individuals,identity,names,used,earliest)
    report["mysteryExplicitDebutYears"]=len(debut_years)
    careers={names[i]:{"promotions":sorted(career_promotions[i]),"promotionReferences":list(career_promotions[i].values()),
                       "stipulations":list(career_stipulations[i].values()),
                       "gridReferences":[dict(appearance, id="ringside-"+mid) for mid,appearance in
                           {mid:(mid,appearance) for mid,appearance in grid_references[i].values()}.values()]} for i in sorted(used)}
    report["mysteryCareerAppearances"]=len(careers)
    return {"matches":witnesses,"aliases":{names[i]:sorted(aliases[names[i]]) for i in sorted(used) if aliases[names[i]]},"meta":{"source":BASE,"revision":REV,"importReport":dict(report),"witnessOnly":True,"mysteryDebutYears":debut_years,"mysteryCareers":careers}}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--csv-dir",type=Path)
    p.add_argument("--download",action="store_true")
    p.add_argument("--output",type=Path,default=Path("generated/archive.json"))
    a=p.parse_args()
    if bool(a.csv_dir)==a.download:
        p.error("choose --csv-dir or --download")
    with tempfile.TemporaryDirectory() as tmp:
        d=a.csv_dir or Path(tmp)
        if a.download:
            for table in TABLES:
                print("Downloading",table,flush=True)
                with urllib.request.urlopen(f"{BASE}/resolve/{REV}/{table}.csv",timeout=120) as r,(d/(table+".csv")).open("wb") as f:
                    shutil.copyfileobj(r,f)
        diagnostics = {}
        archive=convert(d, diagnostics)
        print('RingLink source-to-import wrestler coverage:', json.dumps(diagnostics, ensure_ascii=False, indent=2), flush=True)
        report=archive["meta"]["importReport"]
        if not archive["matches"] or (a.download and report["qualifyingMatches"]<1000):
            raise SystemExit(f"Unexpectedly small archive: {report}")
        a.output.parent.mkdir(parents=True,exist_ok=True)
        temp=a.output.with_suffix(".tmp")
        temp.write_text(json.dumps(archive,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
        os.replace(temp,a.output)
        print(json.dumps(report,indent=2))

if __name__=="__main__":
    main()
