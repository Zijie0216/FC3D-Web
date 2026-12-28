"""Independent statistical model history. Only official result pages; no prior app recommendations or derived data."""
import json,re,urllib.request
from pathlib import Path
from datetime import datetime,timezone,timedelta
from concurrent.futures import ThreadPoolExecutor
from sync_math import URLS as AUX,parse as parse_aux,text
URLS={
 "fc3d":[("上海福彩3D官方档案","https://www.swlc.net.cn/lottery/3d.html?limit=100&view=previous")],
 "pl3":[("甘肃体彩网","https://www.gstc.org.cn/wanfa/pl3_history"),("上海体彩排列3公告","https://www.shsportslottery.com/pl3/kjgg.html")],
 **AUX
}
def normalize_digital(issue,date,nums,width):
 try:
  datetime.strptime(date,"%Y-%m-%d")
  if len(issue)==5:issue=date[:2]+issue
  if not re.fullmatch(r"20\d{5}",issue) or issue[:4]!=date[:4] or len(nums)!=width or any(not re.fullmatch(r"\d",x) for x in nums):return
  return {"issue":issue,"date":date,"num":"".join(nums)}
 except (ValueError,TypeError):return
def parse_stat(game,source,html):
 if game in AUX:return parse_aux(game,source,html)
 rows=[]
 if game=="fc3d":
  for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',html,re.S|re.I):
   c=re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.S|re.I)
   if len(c)<3:continue
   issue=text(c[0]);d=re.search(r"20\d{2}-\d{2}-\d{2}",text(c[1]))
   nums=re.findall(r'<i\b[^>]*>\s*(\d)\s*</i>',c[2])
   if not nums:
    raw=text(c[2]);nums=re.findall(r"\d",raw) if re.fullmatch(r"\d\s*\d\s*\d",raw) else []
   if d:rows.append(normalize_digital(issue,d.group(),nums,3))
 elif source=="甘肃体彩网":
  for date,issue,balls in re.findall(r'<span class="lott_date"[^>]*>(20\d{2}-\d{2}-\d{2})</span>\s*<span class="lott_period"[^>]*>(\d+)</span>\s*<span class="lott_number"[^>]*>(.*?)</span>',html,re.S):
   rows.append(normalize_digital(issue,date,re.findall(r'<i\b[^>]*>\s*(\d)\s*</i>',balls),3))
 else:
  t=text(html)
  m=re.search(r'第\s*(\d{5})\s*期开奖公告\s+开奖日期\s*[:：]\s*(20\d{2})年(\d{1,2})月(\d{1,2})日',t)
  num=re.search(r'本期开奖号码[:：]\s*((?:\d\s+){2}\d)(?!\d)',t)
  if m and num:
   issue,y,mo,d=m.groups();rows.append(normalize_digital(issue,f"{y}-{int(mo):02d}-{int(d):02d}",num.group(1).split(),3))
 valid=[r for r in rows if r]
 if not valid:raise ValueError("No verified official rows")
 return valid
def fetch(g,s,u):
 req=urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0","Accept":"text/html"})
 with urllib.request.urlopen(req,timeout=12) as f:return parse_stat(g,s,f.read().decode("utf-8",errors="replace"))
def refresh(path="stat-draws.json"):
 now=datetime.now(timezone(timedelta(hours=8)));today=now.date().isoformat()
 try:old=json.loads(Path(path).read_text(encoding="utf-8"))
 except (ValueError,OSError):old={}
 result={"source":"独立官方原始开奖样本库（不使用其他模块预测或派生结果）","games":{}}
 with ThreadPoolExecutor(max_workers=8) as pool:
  tasks=[(g,s,pool.submit(fetch,g,s,u)) for g,items in URLS.items() for s,u in items]
  received={g:{} for g in URLS}
  for g,s,f in tasks:
   try:received[g][s]=f.result();print(g,s,len(received[g][s]),flush=True)
   except Exception as e:print(g,s,"unavailable",str(e)[:100],flush=True)
 for g,urls in URLS.items():
  previous=old.get("games",{}).get(g,{});prior={r["issue"]:r for r in previous.get("draws",[]) if r.get("date","")<=today}
  votes={}
  for s,rows in received[g].items():
   for r in rows:
    if r["date"]<=today:
     k=json.dumps(r,sort_keys=True);votes.setdefault(r["issue"],{}).setdefault(k,set()).add(s)
  conflicts=[]
  for issue,variants in votes.items():
   if len(variants)>1:conflicts.append(issue);continue
   k,names=next(iter(variants.items()));r=json.loads(k)
   previous_row=prior.get(issue)
   if previous_row and {k:v for k,v in previous_row.items() if k!="sources"}!=r:conflicts.append(issue);continue
   prior[issue]={**r,"sources":sorted(names|set((previous_row or {}).get("sources",[])))}
  rows=sorted(prior.values(),key=lambda r:r["issue"],reverse=True)[:500]
  result["games"][g]={"draws":rows,"count":len(rows),"sourceUrls":[u for s,u in urls],"status":"conflict" if conflicts else ("ok" if received[g] else "unavailable"),"conflicts":conflicts,"checkedAt":now.isoformat(timespec="seconds")}
 Path(path).write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 return result
if __name__=="__main__":refresh()
