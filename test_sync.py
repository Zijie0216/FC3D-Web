import json, tempfile, unittest, os
from pathlib import Path
from datetime import datetime, timezone, timedelta
from unittest.mock import patch
import sync
def fixture():
    start=datetime(2026,12,25).date()
    return [{"issue":str(2026345-i),"num":f"{(353+137*i)%1000:03d}","date":(start-timedelta(days=i)).isoformat()} for i in range(100)]

class SyncTests(unittest.TestCase):
    def test_shanghai_official(self):
        sample = " ".join(f"2026{i:03d} 2026-12-{25-(345-i):02d}(五) 0 4 9 2,173,132.00 5" for i in range(345,340,-1))
        with patch.object(sync,"html_text",return_value=sample):
            rows=sync.parse_shanghai()
        self.assertEqual(rows["2026345"]["num"],"049")
        self.assertEqual(len(rows),5)
    def test_contiguous(self):
        data=[{"issue":"2027002"},{"issue":"2027001"},{"issue":"2026351"},{"issue":"2026350"},{"issue":"2026348"}]
        self.assertEqual(len(sync.latest_contiguous(data)),4)
        self.assertTrue(sync.next_period("2026351","2027001"))
        self.assertFalse(sync.next_period("2026345","2026347"))
    def test_history_order_and_future_data(self):
        now=datetime(2026,12,26,11,tzinfo=timezone(timedelta(hours=8)))
        sample={"2026346":{"issue":"2026346","num":"012","date":"2026-12-27"},"2026345":{"issue":"2026345","num":"353","date":"2026-12-25"}}
        self.assertEqual(list(sync.normalize_records(sample,now)),["2026345"])
    def test_record_is_frozen(self):
        sample=fixture()
        with tempfile.TemporaryDirectory() as tmp:
            old=os.getcwd()
            try:
                os.chdir(tmp)
                now=datetime(2026,12,26,11,tzinfo=timezone(timedelta(hours=8)))
                sync.update_recommendations(sample,"ok",now)
                records=json.loads(Path("recommendations.json").read_text())["records"]
                self.assertEqual(len(records),1)
                self.assertEqual(len(set(records[0]["picks"])),10)
                sync.update_recommendations(sample,"ok",now+timedelta(minutes=2))
                self.assertEqual(json.loads(Path("recommendations.json").read_text())["records"],records)
                target={"issue":"2026346","date":"2026-12-26","num":records[0]["picks"][0]}
                sync.update_recommendations([target]+sample,"ok",now.replace(hour=22))
                latest=json.loads(Path("recommendations.json").read_text())["records"]
                self.assertEqual(len(latest),2)
                self.assertTrue(latest[1]["result"]["hit"])
            finally:os.chdir(old)
    def test_no_post_draw_archive(self):
        sample=fixture()
        with tempfile.TemporaryDirectory() as tmp:
            old=os.getcwd()
            try:
                os.chdir(tmp);now=datetime(2026,12,26,22,tzinfo=timezone(timedelta(hours=8)))
                sync.update_recommendations(sample,"waiting_for_today_draw",now)
                self.assertEqual(json.loads(Path("recommendations.json").read_text())["records"],[])
            finally:os.chdir(old)
if __name__=="__main__": unittest.main()
