import unittest
from datetime import datetime,timezone,timedelta
from sync_pl3 import *
class Pl3Official(unittest.TestCase):
 def test_sources(self):
  a=parse_gansu("开奖日期 开奖期次 开奖号码 2026-12-25 26345 204 2026-12-24 26344 341")
  self.assertEqual(a[0],{"issue":"2026345","date":"2026-12-25","num":"204"})
  self.assertEqual(parse_date_first("2026345 2026-12-25 204 857 402 345 2026344 2026-12-24 341 282 824 348")[0],a[0])
  self.assertEqual(parse_shanghai("中国体育彩票排列3（上海市） 第26344期开奖公告 开奖日期：2026年12月24日 全国销售金额 47,964,642 本期开奖号码：3 4 1")[0],a[1])
 def test_api(self):
  self.assertEqual(parse_sporttery({"value":{"list":[{"lotteryDrawNum":"26345","lotteryDrawTime":"2026-12-25","lotteryDrawResult":"2 0 4","lotteryGameNum":"35"}]}})[0]["num"],"204")
 def test_verify_latest(self):
  now=datetime(2026,12,26,21,40,tzinfo=timezone(timedelta(hours=8)))
  older={"issue":"2026345","date":"2026-12-25","num":"204"}
  new={"issue":"2026346","date":"2026-12-26","num":"012"}
  self.assertEqual(merge_sources({"draws":[older]},{"第三方A":[new]},now)["draws"][0]["issue"],"2026345")
  good=merge_sources({"draws":[older]},{"官方甘肃体彩网":[new]},now)
  self.assertEqual(good["draws"][0]["num"],"012")
  self.assertEqual(good["status"],"ok")
  conflict=merge_sources({"draws":[older]},{"官方甘肃体彩网":[new],"第三方A":[{**new,"num":"333"}]},now)
  self.assertEqual(conflict["draws"][0]["issue"],"2026345")
  self.assertEqual(conflict["status"],"waiting_for_today_draw")
if __name__=="__main__":unittest.main()
