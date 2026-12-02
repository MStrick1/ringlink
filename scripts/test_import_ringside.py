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
