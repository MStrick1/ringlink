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
