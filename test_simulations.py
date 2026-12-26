import unittest
from sync_simulations import *
class SeparateFeeds(unittest.TestCase):
 def test_ydniu_both_games(self):
  t="3D 2026345期 3 5 3 试机号：7 9 3 金码：2 关注码：4 9 2 对应码：7 8 4 开奖结果每日21:15 排列3 2026345期 2 0 4 试机号：1 2 3 金码：7 关注码：9 5 1 对应码：2 0 3 开奖结果"
  a=parse_ydniu(t,"fc3d")[0];b=parse_ydniu(t,"pl3")[0]
  self.assertEqual((a["num"],a["watch"],a["gold"],a["correspond"]),("793","492","2","784"))
  self.assertEqual((b["num"],b["watch"],b["gold"],b["correspond"]),("123","951","7","203"))
 def test_lecai_pl3(self):
  t="期号 开奖日期 开奖号 开机号 模拟试机号 关注码 投注总额 2026346 2026-12-26 - - - - 0 新窗口打开 2026345 2026-12-25 204 857 402 345 49,694,570 新窗口打开 2026344 2026-12-24 341 282 824 348 47,964,642"
  rows=parse_lecai_pl3(t);self.assertEqual([(r["issue"],r["num"],r["watch"]) for r in rows],[("2026345","402","345"),("2026344","824","348")])
 def test_lecai_same_issue(self):
  self.assertEqual(parse_lecai_fc3d("第2026345期(2026-12-25 星期五) 3 5 3 345期模拟试机号: 1 3 1 乐彩关注码: 9 2 5 福彩3D")[0]["watch"],"925")
  with self.assertRaises(ValueError):parse_lecai_fc3d("第2026345期 353 344期模拟试机号: 782 乐彩关注码:529")
 def test_no_code_mix_on_change(self):
  old={"draws":[{"issue":"2026345","num":"131","watch":"925"}]}
  new=merge_feed(old,[{"issue":"2026345","num":"907"}],"now")
  self.assertNotIn("watch",new["draws"][0])
 def test_pinble_code_unknown(self):
  rows=parse_pinble("17:00 2026345 9 0 7 17:00 2026344 4 7 4 17:00 2026343 0 4 3")
  self.assertEqual(rows[0],{"issue":"2026345","num":"907"})
 def test_legacy_migration(self):
  feeds=upgrade_schema({"draws":[{"issue":"2026345","num":"907"}]})
  self.assertEqual(feeds["pinble_fc3d"]["draws"][0]["num"],"907")
  self.assertFalse(feeds["pinble_pl3"]["draws"])
if __name__=="__main__":unittest.main()
