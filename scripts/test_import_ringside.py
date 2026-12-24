import csv, tempfile, unittest
from pathlib import Path
from import_ringside import convert,TABLES

class ImportTests(unittest.TestCase):
    def test_rules(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=sorted(TABLES[table]))
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":str(i),"ring_name":n} for i,n in enumerate(["A","B","C","D","E","F","G","A"],1)])
            write("wrestler_aliases",[{"wrestler_id":"1","alias":"Alias A"}])
            write("promotions",[{"id":"1","abbreviation":"TEST"}])
            write("events",[{"id":"1","name":"Event","date":"2020-01-01","promotion_id":"1","cagematch_id":"123"}])
            kinds=["tag_team","royal_rumble","singles","tag_team","singles","singles","triple_threat","singles"]
            write("matches",[{"id":str(i),"event_id":"1","match_type":k,"stipulation":"battle royal" if i==6 else ""} for i,k in enumerate(kinds,1)])
            groups=[[(1,"1"),(2,"1"),(3,"2"),(4,"2")],[(1,"1"),(5,"2")],[(3,""),(5,"")],[(2,"1"),(5,""),(6,"2")],[(3,"1"),(5,"2")],[(2,"1"),(6,"2")],[(5,"1"),(6,"2"),(7,"3")],[(1,"1"),(8,"2")]]
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(w),"team_number":t,"entry_order":""} for i,g in enumerate(groups,1) for w,t in g])
            a=convert(d); r=a["meta"]["importReport"]
            self.assertEqual(r["qualifyingMatches"],5)
            self.assertEqual(r["witnessMatches"],4)
            self.assertEqual(r["opponentPairs"],9)
            self.assertEqual(r["excludedBattleRoyalOrGauntlet"],2)
            self.assertEqual(r["ambiguousTeams"],1)
            self.assertEqual(a["matches"][0]["sides"],[["A [Ringside 1]","B"],["C","D"]])
            self.assertIn("Alias A",a["aliases"]["A [Ringside 1]"])

    def test_identity_cleanup(self):
        from wrestler_identities import reconcile
        records={
            "4148":{"ring_name":"Kane"},
            "5244":{"ring_name":'"Kane"'},
            "88":{"ring_name":"Kane (c)"},
            "91":{"ring_name":"Damien Kane"},
            "1":{"ring_name":"Same Name"},
            "2":{"ring_name":"Same Name"},
            "3":{"ring_name":"Edge","cagematch_id":"100"},
            "4":{"ring_name":"Adam Copeland","cagematch_id":"100"},
            "5":{"ring_name":"Other (c)"},
            "6":{"ring_name":"Other"},
        }
        mapping,labels,aliases,audit=reconcile(records,{"5244":["Isaac Yankem"]},[[("1","1",""),("2","2","")],[("5","1",""),("6","2","")]])
        self.assertEqual(mapping["4148"],mapping["5244"])
        self.assertEqual(mapping["4148"],mapping["88"])
        self.assertEqual(labels[mapping["88"]],"Kane")
        self.assertIn("Kane (c)",aliases["Kane"])
        self.assertIn("Isaac Yankem",aliases["Kane"])
        self.assertNotEqual(mapping["91"],mapping["88"])
        self.assertNotEqual(mapping["1"],mapping["2"])
        self.assertNotEqual(mapping["5"],mapping["6"])
        self.assertEqual(mapping["3"],mapping["4"])
        self.assertEqual(audit["identityMerges"],3)

    def test_hogan_reviewed_aliases_merge_without_weakening_conflict_guards(self):
        from wrestler_identities import reconcile
        records={"2643":{"ring_name":"Hulk Hogan"},"4818":{"ring_name":"Hollywood Hogan"},
                 "11014":{"ring_name":"Hulk Hogan (c)"},"11718":{"ring_name":"Hollywood Hogan (c)"},
                 "9":{"ring_name":"Horace Hogan"}}
        mapping,labels,aliases,_=reconcile(records,{},[])
        self.assertEqual({mapping[i] for i in ("2643","4818","11014","11718")},{mapping["2643"]})
        self.assertEqual(labels[mapping["2643"]],"Hulk Hogan")
        self.assertIn("Hollywood Hogan",aliases["Hulk Hogan"])
        self.assertNotEqual(mapping["9"],mapping["2643"])
        mapping,_,_,_=reconcile({i:records[i] for i in ("2643","4818")},{},[[('2643','1',''),('4818','2','')]])
        self.assertNotEqual(mapping["2643"],mapping["4818"])

    def test_edge_and_cope_merge_without_external_profile_ids(self):
        from wrestler_identities import reconcile
        records = {i: {"ring_name": name} for i, name in [
            ("1237", "Edge"), ("9897", "Edge (c)"), ("177", "Adam Copeland"),
            ("781", "Adam Copeland (c)"), ("12209", "Cope"), ("9", "Cutting Edge"),
        ]}
        mapping, labels, aliases, _ = reconcile(records, {}, [])
        owner = mapping["177"]
        self.assertEqual({mapping[i] for i in records if i != "9"}, {owner})
        self.assertEqual(labels[owner], "Adam Copeland")
        self.assertTrue({"Edge", "Cope"}.issubset(aliases["Adam Copeland"]))
        self.assertNotEqual(mapping["9"], owner)

    def test_adam_page_reviewed_ring_name_reunites_daily_identity(self):
        from wrestler_identities import reconcile
        records={"178":{"ring_name":"Adam Page"},"2110":{"ring_name":"Hangman Page"},
                 "1128":{"ring_name":"Adam Page (c)"},"7":{"ring_name":"The Hangman"}}
        mapping,labels,aliases,_=reconcile(records,{},[])
        self.assertEqual({mapping[i] for i in ("178","2110","1128")},{mapping["178"]})
        self.assertEqual(labels[mapping["178"]],"Adam Page")
        self.assertIn("Hangman Page",aliases["Adam Page"])
        self.assertNotEqual(mapping["7"],mapping["178"])

    def test_import_reunites_match_histories(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=sorted(TABLES[table]))
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":i,"ring_name":n} for i,n in [("4148","Kane"),("5244",'"Kane"'),("88","Kane (c)"),("9","Opponent A"),("10","Opponent B"),("11","Opponent C"),("12","Damien Kane")]])
            write("wrestler_aliases",[])
            write("promotions",[{"id":"1","abbreviation":"TEST"}])
            write("events",[{"id":"1","name":"Event","date":"2020-01-01","promotion_id":"1","cagematch_id":"123"}])
            write("matches",[{"id":str(i),"event_id":"1","match_type":"singles","stipulation":""} for i in range(1,5)])
            groups=[("4148","9"),("5244","10"),("88","11"),("12","9")]
            write("match_participants",[{"match_id":str(j),"wrestler_id":w,"team_number":str(t),"entry_order":""} for j,group in enumerate(groups,1) for t,w in enumerate(group,1)])
            a=convert(d)
            self.assertEqual(a["meta"]["importReport"]["wrestlers"],5)
            self.assertEqual(a["meta"]["importReport"]["opponentPairs"],4)
            self.assertEqual([m["sides"][0][0] for m in a["matches"]],["Kane","Kane","Kane","Damien Kane"])
            self.assertIn("Kane (c)",a["aliases"]["Kane"])

    def test_broader_duplicate_cleanup(self):
        from wrestler_identities import reconcile
        records={
            "498":{"ring_name":"A.J. Styles"},
            "504":{"ring_name":"A.J. Styles"},
            "7618":{"ring_name":"AJ Styles"},
            "6620":{"ring_name":"A.J. Lee"},
            "9234":{"ring_name":"A.J. Lee"},
            "714":{"ring_name":"A. R. Fox"},
            "185":{"ring_name":"AR Fox"},
            "181":{"ring_name":"Angelico"},
            "552":{"ring_name":"Angélico"},
            "520":{"ring_name":"Dr. Britt Baker, D.M.D."},
            "7686":{"ring_name":"Dr. Britt Baker, D.M.D."},
            "100":{"ring_name":"Britt Baker"},
            "1322":{"ring_name":"Anna Jay A.S."},
            "101":{"ring_name":"Anna Jay"},
            "102":{"ring_name":"Example Person"},
            "103":{"ring_name":"Example Person"},
            "104":{"ring_name":"Unrelated Same Name"},
            "105":{"ring_name":"Unrelated Same Name"},
            "106":{"ring_name":"Former Name"},
            "107":{"ring_name":"New Name"},
            "108":{"ring_name":"Conflicting Name","cagematch_id":"123"},
            "109":{"ring_name":"Conflicting Name","cagematch_id":"456"},
            "110":{"ring_name":"Cooccurring Name"},
            "111":{"ring_name":"Cooccurring Name"},
            **{str(i):{"ring_name":"Opponent "+str(i)} for i in range(200,203)},
        }
        bouts=[]
        for i in ["102","103","106","107","108","109","110","111"]:
            for j in range(200,203):
                bouts.append([(i,"1",""),(str(j),"2","")])
        bouts.append([("110","1",""),("111","2","")])
        mapping,labels,aliases,audit=reconcile(records,{"106":["New Name"]},bouts)
        for group,label in [
            (["498","504","7618"],"AJ Styles"),(["6620","9234"],"AJ Lee"),
            (["714","185"],"AR Fox"),(["181","552"],"Angélico"),
            (["520","7686","100"],"Britt Baker"),(["1322","101"],"Anna Jay")
        ]:
            self.assertEqual(len({mapping[i] for i in group}),1)
            self.assertEqual(labels[mapping[group[0]]],label)
        self.assertEqual(mapping["102"],mapping["103"])
        self.assertEqual(mapping["106"],mapping["107"])
        self.assertNotEqual(mapping["104"],mapping["105"])
        self.assertNotEqual(mapping["108"],mapping["109"])
        self.assertNotEqual(mapping["110"],mapping["111"])
        self.assertIn("Dr. Britt Baker, D.M.D.",aliases["Britt Baker"])
        self.assertEqual(audit["identityKnownNameMerges"],8)
        self.assertEqual(audit["identityHistoryMerges"],2)


    def test_wrestler_coverage_distinguishes_filtered_matches_and_witnesses(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=sorted(TABLES[table]))
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":str(i),"ring_name":n} for i,n in enumerate(["Nick Jackson","Matt Jackson","A","B","C","D","Nick Massie"],1)])
            write("wrestler_aliases",[])
            write("promotions",[{"id":"1","abbreviation":"TEST"}])
            write("events",[{"id":"1","name":"Event","date":"2020-01-01","promotion_id":"1","cagematch_id":"123"}])
            kinds=["tag_team","tag_team","tag_team","royal_rumble","unknown","singles"]
            write("matches",[{"id":str(i),"event_id":"1","match_type":k,"stipulation":""} for i,k in enumerate(kinds,1)])
            groups=[[(1,"1"),(2,"1"),(3,"2"),(4,"2")],[(1,"1"),(2,"1"),(3,"2"),(4,"2")],[(1,"1"),(2,"1"),(5,"2")],[(1,"1"),(6,"2")],[(1,"1"),(5,"2")],[(7,"1"),(6,"2")],[(1,"1")]]
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(w),"team_number":t,"entry_order":""} for i,g in enumerate(groups,1) for w,t in g])
            diag={}
            archive=convert(d,diag)
            self.assertEqual(archive,convert(d))
            self.assertEqual(len(diag["Nick Jackson"]),2)
            nick=next(x for x in diag["Nick Jackson"] if x["canonical"]=="Nick Jackson")
            self.assertEqual(nick["sourceMatchGroups"],6)
            self.assertEqual(nick["sourceCoParticipants"],5)
            self.assertEqual(nick["explicitOpponentsBeforeFilters"],4)
            self.assertEqual(nick["qualifiedOpponents"],2)
            self.assertEqual(nick["qualifiedOpponentNames"],["A","B"])
            self.assertEqual(nick["witnessMatches"],1)
            self.assertEqual(nick["decisions"],{"qualified":2,"ambiguousTeams":1,"excludedBattleRoyalOrGauntlet":1,"unknownMatchType":1,"orphanParticipantGroup":1})
            self.assertEqual(nick["examples"]["ambiguousTeams"][0]["matchId"],"3")


    def test_recover_only_balanced_two_sided_outcomes(self):
        from recover_sides import recover
        ps=[(str(i),"","") for i in range(1,5)]
        results={"1":"win","2":"win","3":"loss","4":"loss"}
        self.assertEqual(recover("tag team","",ps,results),[["1","2"],["3","4"]])
        self.assertEqual(recover("singles","",ps,results),[["1","2"],["3","4"]])
        self.assertIsNone(recover("other","",ps,results))
        self.assertIsNone(recover("tag team","battle royal",ps,results))
        self.assertIsNone(recover("tag team","",ps,{"1":"win","2":"loss","3":"loss","4":"loss"}))
        self.assertIsNone(recover("tag team","",ps,{"1":"win","2":"win","3":"loss"}))
        self.assertIsNone(recover("tag team","",[("1","1",""),*ps[1:]],results))
        self.assertIsNone(recover("tag team","",[("1","","1"),*ps[1:]],results))

    def test_outcome_recovery_import_and_young_bucks_aliases(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                fields=sorted(TABLES[table] | ({"result"} if table=="match_participants" else set()))
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=fields)
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":str(i),"ring_name":n} for i,n in enumerate(["Nick Jackson","Matt Jackson","A","B","Nicholas Jackson","Matthew Jackson","C","D"],1)])
            write("wrestler_aliases",[])
            write("promotions",[{"id":"1","abbreviation":"TEST"}])
            write("events",[{"id":"1","name":"Event","date":"2020-01-01","promotion_id":"1","cagematch_id":"123"}])
            kinds=["singles","tag_team","royal_rumble","other","tag_team"]
            write("matches",[{"id":str(i),"event_id":"1","match_type":k,"stipulation":""} for i,k in enumerate(kinds,1)])
            groups=[(1,2,3,4),(5,6,7,8),(1,2,3,4),(1,2,3,4),(1,2,3,4)]
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(w),"team_number":"","entry_order":"","result":("win" if j<2 else "loss") if i!=5 else "draw"} for i,group in enumerate(groups,1) for j,w in enumerate(group)])
            diag={}
            a=convert(d,diag)
            r=a["meta"]["importReport"]
            self.assertEqual(r["qualifyingMatches"],2)
            self.assertEqual(r["outcomeRecoveredMatches"],2)
            self.assertEqual(r["opponentPairs"],8)
            self.assertEqual(a["matches"][0]["kind"],"tag team")
            self.assertEqual(a["matches"][0]["sides"],[["Nick Jackson","Matt Jackson"],["A","B"]])
            self.assertIn("Nicholas Jackson",a["aliases"]["Nick Jackson"])
            self.assertIn("Matthew Jackson",a["aliases"]["Matt Jackson"])
            self.assertEqual(diag["Nick Jackson"][0]["qualifiedOpponents"],4)
            self.assertEqual(diag["Nick Jackson"][0]["decisions"]["qualifiedOutcomeRecovered"],2)


    def test_composite_rows_expand_to_individual_opponents(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                fields=sorted(TABLES[table] | ({"result"} if table=="match_participants" else set()))
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=fields)
                    out.writeheader()
                    out.writerows(entries)
            names=["Nick Jackson","Matt Jackson","Adam Page","Katsuyori Shibata","Powerhouse Hobbs",
                   "Claudio Castagnoli","Jon Moxley","Nick Jackson, Matt Jackson",
                   "Adam Page, Katsuyori Shibata, Powerhouse Hobbs","Claudio Castagnoli, Jon Moxley",
                   "Nick Jackson, Unknown Member","Dr. Britt Baker, D.M.D.","Opponent",
                   "Nick Jackson, Matt Jackson, Adam Page"]
            write("wrestlers",[{"id":str(i),"ring_name":n} for i,n in enumerate(names,1)])
            write("wrestler_aliases",[{"wrestler_id":"1","alias":"Nick Jackson, Matt Jackson"}])
            write("promotions",[{"id":"1","abbreviation":"TEST"}])
            write("events",[{"id":"1","name":"Event","date":"2020-01-01","promotion_id":"1","cagematch_id":"123"}])
            kinds=["singles","tag_team","tag_team","singles","singles","royal_rumble","tag_team"]
            write("matches",[{"id":str(i),"event_id":"1","match_type":k,"stipulation":""} for i,k in enumerate(kinds,1)])
            bouts=[[(8,"1"),(10,"2")],[(14,""),(9,"")],[(8,"1"),(1,"2"),(10,"2")],
                   [(11,"1"),(13,"2")],[(12,"1"),(13,"2")],[(8,"1"),(10,"2")],
                   [(8,"1"),(1,"1"),(10,"2")]]
            # Second bout intentionally repeats Adam Page across sides: reject it.
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(w),"team_number":t,"entry_order":""}
                  for i,g in enumerate(bouts,1) for w,t in g])
            a=convert(d); r=a["meta"]["importReport"]
            self.assertEqual(r["compositeSourceRows"],5)
            self.assertEqual(r["compositeResolvedRows"],4)
            self.assertEqual(r["compositeUnresolvedRows"],1)
            self.assertEqual(r["compositeRejectedMatches"],3)
            self.assertEqual(r["compositeQualifiedMatches"],2)
            self.assertEqual(r["opponentPairs"],5)
            self.assertEqual(a["matches"][0]["sides"],[["Nick Jackson","Matt Jackson"],["Claudio Castagnoli","Jon Moxley"]])
            self.assertEqual(a["matches"][0]["kind"],"tag team")
            self.assertIn("Britt Baker",a["matches"][1]["sides"][0])
            self.assertNotIn("Nick Jackson, Matt Jackson",a["aliases"].get("Nick Jackson",[]))
            roster={n for m in a["matches"] for side in m["sides"] for n in side}
            self.assertFalse(any("," in n for n in roster))

    def test_composite_resolver_respects_aliases_and_punctuation(self):
        from composite_wrestlers import is_list, resolve_lists, expand, listed_sides
        self.assertFalse(is_list("Dr. Britt Baker, D.M.D."))
        self.assertFalse(is_list("Dory Funk, Jr."))
        self.assertTrue(is_list("Adam Page, Katsuyori Shibata, Powerhouse Hobbs"))
        records={"a":{"ring_name":"Nick Jackson"},"b":{"ring_name":"Matt Jackson"},
                 "c":{"ring_name":"A"},"d":{"ring_name":"B"}}
        identity={i:i for i in records}
        labels={i:r["ring_name"] for i,r in records.items()}
        groups,unresolved=resolve_lists({"x":{"ring_name":"Nicholas Jackson, Matt Jackson"},
                    "y":{"ring_name":"A, B"},"z":{"ring_name":"A, Nobody"}},records,identity,labels,
                    {"Nick Jackson":["Nicholas Jackson"]})
        self.assertEqual(groups,{"x":("a","b"),"y":("c","d")})
        self.assertIn("z",unresolved)
        raw=[("x","",""),("y","","")]
        self.assertEqual(listed_sides(raw,groups,"singles",""),[["a","b"],["c","d"]])
        self.assertIsNone(listed_sides(raw,groups,"other",""))
        self.assertIsNone(listed_sides(raw,groups,"tag team","battle royal"))
        participants,results=expand(raw,{"x":"win","y":"loss"},identity,groups)
        self.assertEqual(results,{"a":"win","b":"win","c":"loss","d":"loss"})
        self.assertIsNone(expand([("x","1",""),("a","2","")],{},identity,groups))


    def test_source_alias_identity_evidence_and_conflicts(self):
        from wrestler_identities import reconcile
        records={
            "1":{"ring_name":"Old Character"},"2":{"ring_name":"New Character"},
            "3":{"ring_name":"Former Hero","real_name":"Real Person"},
            "4":{"ring_name":"Current Hero","real_name":"Real Person"},
            "5":{"ring_name":"Shared Mask"},"6":{"ring_name":"Other Mask"},
            "7":{"ring_name":"Third Mask"},
            "8":{"ring_name":"Past Name","birth_date":"1980-01-01"},
            "9":{"ring_name":"Present Name","birth_date":"1990-01-01"},
            "10":{"ring_name":"Tag Gimmick"},"11":{"ring_name":"Later Gimmick"},
            "12":{"ring_name":"Teammate"},"13":{"ring_name":"Opponent A"},
            "14":{"ring_name":"Opponent B"},"15":{"ring_name":"Opponent C"},
            "16":{"ring_name":"Before Gimmick"},"17":{"ring_name":"After Gimmick"},
            "18":{"ring_name":"One Way Old"},"19":{"ring_name":"One Way New"},
        }
        aliases={"1":["New Character"],"2":["Old Character"],"3":["Current Hero"],
                 "5":["Other Mask"],"6":["Shared Mask"],"7":["Other Mask"],
                 "8":["Present Name"],"9":["Past Name"],"10":["Later Gimmick"],
                 "16":["After Gimmick"],"17":["Before Gimmick"],"18":["One Way New"]}
        sides=[[["10","12"],["13","14","15"]],[["11","12"],["13","14","15"]]]
        raw=[[(i,str(t),"") for t,side in enumerate(s) for i in side] for s in sides]
        raw.append([("16","1",""),("17","2","")])
        details={}
        mapping,labels,all_aliases,audit=reconcile(records,aliases,raw,verified_sides=sides,details=details)
        for a,b in [("1","2"),("3","4"),("10","11")]:
            self.assertEqual(mapping[a],mapping[b])
        for a,b in [("5","6"),("6","7"),("8","9"),("16","17"),("18","19")]:
            self.assertNotEqual(mapping[a],mapping[b])
        self.assertIn("New Character",all_aliases[labels[mapping["1"]]])
        self.assertEqual(audit["identityReciprocalAliasMerges"],1)
        self.assertEqual(audit["identityAliasRealNameMerges"],1)
        self.assertEqual(audit["identityHistoryMerges"],1)
        self.assertTrue(details["conflicts"])
        self.assertTrue(details["review"])

    def test_corroboration_uses_only_eligible_opposing_sides(self):
        from import_ringside import corroborating_sides
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            with (d/"matches.csv").open("w",newline="",encoding="utf-8") as f:
                writer=csv.DictWriter(f,fieldnames=sorted(TABLES["matches"]))
                writer.writeheader()
                writer.writerows([{"id":str(i),"event_id":"1","match_type":k,"stipulation":""}
                    for i,k in enumerate(["tag_team","singles","royal_rumble","other","tag_team"],1)])
            ps=[(str(i),"","") for i in range(1,5)]
            parts={str(i):ps for i in range(1,6)}
            parts["1"]=[("1","1",""),("2","1",""),("3","2",""),("4","2","")]
            outcomes={"2":{"1":"win","2":"win","3":"loss","4":"loss"}}
            result=list(corroborating_sides(d,parts,outcomes,{str(i):{} for i in range(1,5)}))
            self.assertEqual(result,[[["1","2"],["3","4"]],[["1","2"],["3","4"]]])


    def test_reused_butcher_source_id_is_split_before_graph_construction(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                fields=TABLES[table] | ({"result"} if table=="match_participants" else set())
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=sorted(fields))
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":str(i),"ring_name":n} for i,n in enumerate(
                ["The Butcher","Hulk Hogan","MJF","Brutus Beefcake","The Butcher, Matt Menard","Matt Menard","Adam Cole","Unknown Opponent"],1)])
            write("wrestler_aliases",[{"wrestler_id":"1","alias":"Andy Williams"},{"wrestler_id":"1","alias":"Ed Leslie"}])
            write("promotions",[{"id":"1","abbreviation":"WCW"},{"id":"2","abbreviation":"AEW"},{"id":"3","abbreviation":"TEST"}])
            dates=["1994-11-16","2023-07-05","1990-01-01","2023-07-05","2005-01-01"]
            write("events",[{"id":str(i),"name":"Event "+str(i),"date":day,"promotion_id":p,"cagematch_id":str(i)}
                for i,(day,p) in enumerate(zip(dates,["1","2","3","2","3"]),1)])
            write("matches",[{"id":str(i),"event_id":str(i),"match_type":"tag_team" if i==4 else "singles","stipulation":""} for i in range(1,6)])
            bouts=[[(1,"1"),(2,"2")],[(1,"1"),(3,"2")],[(4,"1"),(8,"2")],
                   [(5,"1"),(3,"2"),(7,"2")],[(1,"1"),(8,"2")]]
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(w),"team_number":t,"entry_order":""}
                  for i,g in enumerate(bouts,1) for w,t in g])
            a=convert(d);r=a["meta"]["importReport"]
            self.assertEqual(r["contextWCWOccurrences"],1)
            self.assertEqual(r["contextAEWOccurrences"],2)
            self.assertEqual(r["contextUnresolvedOccurrences"],1)
            self.assertEqual(r["qualifyingMatches"],4)
            self.assertEqual(a["matches"][0]["sides"],[["Brutus Beefcake"],["Hulk Hogan"]])
            self.assertEqual(a["matches"][1]["sides"],[["The Butcher (Andy Williams)"],["MJF"]])
            self.assertEqual(a["matches"][2]["sides"],[["Brutus Beefcake"],["Unknown Opponent"]])
            self.assertEqual(a["matches"][3]["sides"],[["The Butcher (Andy Williams)","Matt Menard"],["MJF","Adam Cole"]])
            self.assertIn("The Butcher",a["aliases"]["Brutus Beefcake"])
            self.assertIn("The Butcher",a["aliases"]["The Butcher (Andy Williams)"])
            self.assertNotIn("Andy Williams",a["aliases"]["Brutus Beefcake"])

    def test_context_split_blocks_merges_even_with_shared_opponents(self):
        from wrestler_identities import reconcile
        records={"1":{"ring_name":"Brutus Beefcake","identity_partition":"old"},
                 "2":{"ring_name":"The Butcher (Andy Williams)","identity_partition":"new"},
                 **{str(i):{"ring_name":"Opponent "+str(i)} for i in range(3,6)}}
        bouts=[[(i,"1",""),(str(j),"2","")] for i in ("1","2") for j in range(3,6)]
        mapping,_,_,audit=reconcile(records,{"1":["The Butcher (Andy Williams)"],"2":["Brutus Beefcake"]},bouts)
        self.assertNotEqual(mapping["1"],mapping["2"])
        self.assertGreater(audit["identityMetadataConflicts"],0)


    def test_reused_names_block_weak_identity_merges(self):
        from wrestler_identities import reconcile
        records={"1":{"ring_name":"Tiger Mask"},"2":{"ring_name":"Tiger Mask (c)"},
                 "3":{"ring_name":"Former Gimmick"},"4":{"ring_name":"Black Tiger"},
                 "5":{"ring_name":"Black Tiger","cagematch_id":"55"},"6":{"ring_name":"Known Person","cagematch_id":"55"},
                 **{str(i):{"ring_name":"Opponent "+str(i)} for i in range(10,13)}}
        bouts=[[(i,"1",""),(str(j),"2","")] for i in ("1","2","3","4") for j in range(10,13)]
        aliases={"3":["Black Tiger"],"4":["Former Gimmick"]}
        details={}
        mapping,_,_,counts=reconcile(records,aliases,bouts,details=details)
        self.assertNotEqual(mapping["1"],mapping["2"])
        self.assertNotEqual(mapping["3"],mapping["4"])
        self.assertEqual(mapping["5"],mapping["6"])
        self.assertGreater(counts["identityReusedNameBlocks"],0)
        self.assertTrue(any("reused ring name" in r["reason"] for r in details["conflicts"]))

    def test_reused_name_audit_finds_single_source_id_across_eras_and_alias_claims(self):
        from reused_name_audit import audit_reused_names, canonical_review
        records={"1":{"ring_name":"Tiger Mask"},"2":{"ring_name":"Other Gimmick"},
                 "3":{"ring_name":"Tiger Mask, Partner"},"4":{"ring_name":"Opponent"}}
        aliases={"2":["Tiger Mask"]}
        parts={"1":[("1","1",""),("4","2","")],"2":[("1","1",""),("4","2","")],
               "3":[("3","1",""),("4","2","")]}
        events={"1":("Old event","1982-01-01","NJPW",""),"2":("New event","2022-01-01","NJPW",""),
                "3":("Team event","2022-02-01","NJPW","")}
        matches=[{"id":i,"event_id":i} for i in parts]
        report=audit_reused_names(records,aliases,parts,matches,events)
        rows=report["tigermask"]["sourceRows"]
        self.assertEqual([r["sourceId"] for r in rows],["1","2","3"])
        self.assertEqual(rows[0]["sourceMatches"],2)
        self.assertEqual((rows[0]["firstYear"],rows[0]["lastYear"]),(1982,2022))
        self.assertEqual(len(rows[0]["promotionDecades"]),2)
        self.assertEqual(rows[1]["evidence"],["alias claim"])
        self.assertEqual(rows[2]["evidence"],["composite member"])
        self.assertTrue(report["tigermask"]["requiresOccurrenceReview"])
        self.assertEqual(canonical_review(report,{"1":"1"},{"1":"Tiger Mask"})["tigermask"][0]["canonical"],"Tiger Mask")


    def test_mystery_debut_years_are_explicit_and_consistent(self):
        from import_ringside import mystery_debut_years
        records={"1":{"debut_date":"2008-05-24"},"2":{"debut_year":"2008"},
                 "3":{"debut_date":"2025-01-01"},"4":{"debut_date":"1998"},
                 "5":{"debut_year":"2000"},"6":{},"7":{"debut_date":"unknown"}}
        identity={"1":"1","2":"1","3":"3","4":"4","5":"4","6":"6","7":"7"}
        names={"1":"A","3":"B","4":"C","6":"D","7":"E"}
        earliest={i:2020 for i in names}
        self.assertEqual(mystery_debut_years(records,identity,names,set(names),earliest),{"A":2008})


    def test_mystery_career_metadata_includes_rematches_and_excluded_formats(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=sorted(TABLES[table]))
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":str(i),"ring_name":n} for i,n in enumerate(["Alpha","Beta","Gamma"],1)])
            write("wrestler_aliases",[])
            write("promotions",[{"id":str(i),"abbreviation":n} for i,n in enumerate(["AEW","NJPW","ROH","PWG"],1)])
            write("events",[{"id":str(i),"name":"Event "+str(i),"date":"2020-01-0"+str(i),"promotion_id":str(i),"cagematch_id":str(i)} for i in range(1,5)])
            write("matches",[{"id":str(i),"event_id":str(i),"match_type":k,"stipulation":s}
                for i,(k,s) in enumerate([("singles",""),("singles","Texas Death Match"),("royal rumble",""),("blood and guts","")],1)])
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(j),"team_number":str(j),"entry_order":""}
                for i in range(1,5) for j in ([1,2,3] if i>=3 else [1,2])])
            archive=convert(d)
            self.assertEqual(len(archive["matches"]),1)
            a=archive["meta"]["mysteryCareers"]["Alpha"]
            self.assertEqual(a["promotions"],["AEW","NJPW","PWG","ROH"])
            kinds=[m["kind"] for m in a["stipulations"]]
            self.assertTrue(any("texas death match" in k for k in kinds))
            self.assertIn("royal rumble",kinds)
            self.assertIn("blood and guts",kinds)


    def test_grid_references_retain_named_event_rematches_and_other_decades(self):
        from grid_appearances import keys_for_event
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    out=csv.DictWriter(f,fieldnames=sorted(TABLES[table]))
                    out.writeheader()
                    out.writerows(entries)
            write("wrestlers",[{"id":"1","ring_name":"Alpha"},{"id":"2","ring_name":"Beta"}])
            write("wrestler_aliases",[])
            write("promotions",[{"id":"1","abbreviation":"AEW"}])
            shows=[("AEW Dynamite","2019-10-02"),("AEW Full Gear 2021","2021-11-13"),("AEW All Out 2022","2022-09-04"),("AEW Full Gear 2023","2023-11-18")]
            write("events",[{"id":str(i),"name":name,"date":day,"promotion_id":"1","cagematch_id":str(i)}
                            for i,(name,day) in enumerate(shows,1)])
            write("matches",[{"id":str(i),"event_id":str(i),"match_type":"singles","stipulation":""} for i in range(1,5)])
            write("match_participants",[{"match_id":str(i),"wrestler_id":str(j),"team_number":str(j),"entry_order":""} for i in range(1,5) for j in (1,2)])
            archive=convert(d)
            self.assertEqual(len(archive["matches"]),1)
            self.assertEqual(archive["matches"][0]["event"],"AEW Dynamite")
            for name in ("Alpha","Beta"):
                refs=archive["meta"]["mysteryCareers"][name]["gridReferences"]
                self.assertEqual({r["event"] for r in refs},{"AEW Dynamite","AEW Full Gear 2021","AEW All Out 2022"})
                self.assertEqual(next(r for r in refs if r["event"]=="AEW Full Gear 2021")["id"],"ringside-2")
            self.assertIn(("series","Full Gear","aew"),keys_for_event(("AEW Full Gear 2021","2021-11-13","AEW","2")))
            self.assertNotIn(("series","WrestleMania","wwe"),keys_for_event(("WWE WrestleMania Backlash","2021-05-16","WWE","3")))
            self.assertNotIn(("series","Full Gear","wwe"),keys_for_event(("Full Gear","2021-11-13","WWE","4")))

    def test_wcpbtw_fan_appreciation_night(self):
        from event_promotions import correct_event_promotions
        events={"1":("WCPBTW Fan Appreciation Night","2026-04-10","AEW","450848"),
                "2":("WCP BTW Fan Appreciation Night","2026-04-10","AEW","450848"),
                "3":("WCPBTW x AEW","2026-04-10","AEW","")}
        fixed,_,_=correct_event_promotions(events)
        self.assertEqual([fixed[k][2] for k in events],["WCPBTW","WCPBTW","AEW"])

    def test_explicit_event_brand_corrections_are_conservative(self):
        from event_promotions import correct_event_promotions
        events={"1":("WWE Friday Night SmackDown #1391","2026-04-17","AEW","1"),
                "2":("AEW Dynamite #196","2023-07-05","WWE","2"),
                "3":("WWE NXT #200","2020-01-01","NJPW","3"),
                "4":("AEW x NJPW Forbidden Door","2024-06-30","AEW / NJPW","4"),
                "5":("Revolution","2020-01-01","TEST","5"),
                "6":("WWE Raw","2020-01-01","WWF","6"),
                "7":("WWE Raw","2020-01-01","WWE / AAA","7")}
        fixed,audit,examples=correct_event_promotions(events)
        self.assertEqual([fixed[str(i)][2] for i in range(1,8)],
                         ["WWE","AEW","NXT","AEW / NJPW","TEST","WWF","WWE / AAA"])
        self.assertEqual(audit["eventPromotionCorrections"],3)
        self.assertEqual(audit.get("eventPromotionReview",0),2)
        self.assertEqual(examples[0]["sourcePromotion"],"AEW")

    def test_event_brand_fix_applies_before_trivia_and_graph_import(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            def write(table,entries):
                with (d/(table+".csv")).open("w",newline="",encoding="utf-8") as f:
                    writer=csv.DictWriter(f,fieldnames=sorted(TABLES[table]))
                    writer.writeheader()
                    writer.writerows(entries)
            write("wrestlers",[{"id":"1","ring_name":"Alpha"},{"id":"2","ring_name":"Beta"}])
            write("wrestler_aliases",[])
            write("promotions",[{"id":"1","abbreviation":"AEW"}])
            write("events",[{"id":"1","name":"WWE Friday Night SmackDown #1391","date":"2026-04-17","promotion_id":"1","cagematch_id":"123"}])
            write("matches",[{"id":"1","event_id":"1","match_type":"singles","stipulation":""}])
            write("match_participants",[{"match_id":"1","wrestler_id":i,"team_number":i,"entry_order":""} for i in ("1","2")])
            a=convert(d)
            self.assertEqual(a["matches"][0]["promotion"],"WWE")
            self.assertEqual(a["meta"]["mysteryCareers"]["Alpha"]["promotions"],["WWE"])
            self.assertEqual(a["meta"]["importReport"]["eventPromotionCorrections"],1)


    def test_promotion_prefixes_cover_ppvs_house_shows_and_tournaments(self):
        from event_promotions import correct_event_promotions, promotion_id_audit
        events={
            "1":("WWE Elimination Chamber 2026","2026-02-28","AEW","437043"),
            "2":("WWE Live - Road To Bash In Berlin","2024-08-29","AEW","2"),
            "3":("AEW Blood & Guts","2025-01-01","WWE","3"),
            "4":("NJPW G1 Climax","2025-01-01","AEW","4"),
            "5":("ROH Final Battle","2025-01-01","WWE","5"),
            "6":("TNA Bound For Glory","2025-01-01","WWE","6"),
            "7":("AEW x NJPW Forbidden Door","2025-01-01","WWE","7"),
            "8":("Revolution","2026-01-01","AEW","8"),
            "9":("WrestleMania 42","2026-04-18","AEW","9"),
            "10":("WWE NXT TV Taping","2025-01-01","NXT","10"),
            "11":("WWEish event","2026-01-01","AEW","11"),
        }
        fixed,audit,changes=correct_event_promotions(events)
        self.assertEqual([fixed[str(i)][2] for i in range(1,12)],
                         ["WWE","WWE","AEW","NJPW","ROH","TNA","WWE","AEW","WWE","NXT","AEW"])
        self.assertEqual(audit["eventPromotionCorrections"],7)
        self.assertEqual(audit["eventPromotionReview"],1)
        self.assertEqual(audit["eventPromotionUnbranded"],2)
        buckets=promotion_id_audit(events,{i:"10" if e[2]=="AEW" else "20" for i,e in events.items()},changes)
        bucket=next(b for b in buckets if b["sourcePromotionId"]=="10" and b["year"]=="2026")
        self.assertEqual(bucket["events"],4)
        self.assertEqual(bucket["corrected"],2)
        self.assertEqual(bucket["unbranded"],2)
        self.assertEqual(bucket["expected"],{"WWE":2})

