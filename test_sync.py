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
    def test_fast_ydniu_only_official_result(self):
        sample = ("2026347 2026-12-27 星期日 3 3 3 豹子 2 9 7 - 查看 "
                  "2026346 2026-12-26 星期六 8 2 4 组六 2 0 3 - 查看 "
                  "2026348 2026-12-28 星期一 - - 1 2 3 - 查看")
        with patch("sync_simulations.read_public",return_value=sample) as reader:
            rows=sync.parse_ydniu_fc3d()
        reader.assert_called_once_with(sync.YDNIU_FC3D_URL)
        self.assertEqual({i:r["num"] for i,r in rows.items()},{"2026347":"333","2026346":"824"})
    def test_fast_lecai_only_winning_column(self):
        sample = ("期号 开奖日期 开奖号 开机号 模拟试机号 关注码 投注总额 "
                  "2026348 2026-12-28 - - 123 456 0 "
                  "2026347 2026-12-27 3 3 3 9 0 1 4 3 5 6 0 3 0 "
                  "2026346 2026-12-26 824 179 394 824 101,653,332 "
                  "2026345 2026-12-25 012 - - - 111,098,256")
        with patch("sync_simulations.read_public",return_value=sample) as reader:
            rows=sync.parse_lecai_fc3d()
        reader.assert_called_once_with(sync.LECAI_FC3D_URL)
        self.assertEqual({i:r["num"] for i,r in rows.items()},{"2026347":"333","2026346":"824","2026345":"012"})
    def test_latest_needs_two_live_votes_unchanged_history_can_be_reused(self):
        history=fixture()
        prior={r["issue"]:r for r in history}
        saved={"verifiedLatest":[{"issue":r["issue"],"sources":["archive","eastmoney"]} for r in history[:5]]}
        new={"issue":"2026346","date":"2026-12-26","num":"012"}
        ordered=[new]+history
        fresh={"ydniu_fc3d":{new["issue"]:new},"lecai_fc3d":{new["issue"]:new}}
        verified=sync.verified_recent(ordered,fresh,prior,saved)
        self.assertEqual(len(verified),5)
        self.assertEqual(set(verified[0]["sources"]),{"ydniu_fc3d","lecai_fc3d"})
        self.assertEqual(len(sync.verified_recent(ordered,{"ydniu_fc3d":fresh["ydniu_fc3d"]},prior,saved)),4)
        altered={**history[0],"num":"999"}
        self.assertEqual(len(sync.verified_recent([new,altered]+history[1:],fresh,prior,saved)),4)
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
