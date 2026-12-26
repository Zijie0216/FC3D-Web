"""Official and independent public history for PL3, separate from FC3D and trial feeds."""
import json,re,urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor,as_completed
from datetime import datetime,timezone,timedelta
from sync_simulations import read_public
OFFICIAL_GANSU="https://www.gstc.org.cn/wanfa/pl3_history"
OFFICIAL_SHANGHAI="https://www.shsportslottery.com/pl3/kjgg.html"
SPORTTERY="https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=35&provinceId=0&pageSize=100&isVerify=1&pageNo=1"
LECAI="https://www.17500.cn/kj/list-pl3.html"
HISTORY="https://www.futifenxi.com/pls/history"
YDNIU_HISTORY="https://www.ydniu.com/open/pl3-100.html"
def normal(issue,date,num):
 issue, date=str(issue),str(date)[:10];num=re.sub(r"\s+","",str(num))
 if not re.fullmatch(r"20\d{2}-\d{2}-\d{2}",date):return None
 if re.fullmatch(r"\d{5}",issue):issue=date[:2]+issue
 if not re.fullmatch(r"20\d{5}",issue) or issue[:4]!=date[:4] or not re.fullmatch(r"\d{3}",num):return None
 return {"issue":issue,"date":date,"num":num}

def parse_gansu(text):
 rows=[]
 for date,issue,num in re.findall(r"(20\d{2}-\d{2}-\d{2})\s+(\d{5}|20\d{5})\s+(\d{3})(?!\d)",text):
  row=normal(issue,date,num)
  if row:rows.append(row)
 if not rows:raise ValueError("No Gansu official records")
 return rows

def parse_shanghai(text):
 m=re.search(r"第\s*(\d{5})\s*期(?:开奖公告)?\s+开奖日期\s*[:：]\s*(20\d{2})年(\d{1,2})月(\d{1,2})日.{0,400}?本期开奖号码\s*[:：]\s*([0-9]\s*[0-9]\s*[0-9])(?!\d)",text)
 if not m:raise ValueError("No Shanghai official draw")
 issue,y,mo,d,num=m.groups();row=normal(issue,f"{y}-{int(mo):02d}-{int(d):02d}",num)
 if not row:raise ValueError("Bad Shanghai official draw")
 return [row]

def parse_date_first(text):
 rows=[]
 for issue,date,num in re.findall(r"(20\d{5}|\d{5})\s*期?\s+(20\d{2}-\d{2}-\d{2})\s+(\d\s*\d\s*\d)(?!\d)",text):
  row=normal(issue,date,num)
  if row:rows.append(row)
 if not rows:raise ValueError("No independent PL3 results")
 return rows

def parse_ydniu_draws(text):
 # This is the official-result history column, not Yidiniu's separate trial history.
 # Require a date, weekday, three winning digits, and a result-type marker.
 rows=[]
 pattern=r"(20\d{5}|\d{5})\s*期?\s+(20\d{2}-\d{2}-\d{2})\s*(?:日\s*)?星期[一二三四五六日天]\s+(\d\s*\d\s*\d)\s+(?:组六|组三|豹子|组6|组3)(?=\s|$)"
 for issue,date,num in re.findall(pattern,text):
  row=normal(issue,date,num)
  if row:rows.append(row)
 if not rows:raise ValueError("No Yidiniu PL3 winning-result history")
 return rows

def parse_sporttery(payload):
 rows=[]
 def walk(node):
  if isinstance(node,dict):
   if "lotteryDrawResult" in node:
    row=normal(node.get("lotteryDrawNum",""),node.get("lotteryDrawTime",""),node["lotteryDrawResult"])
    if row and str(node.get("lotteryGameNum","35")) in ("35","None",""):rows.append(row)
   for v in node.values():walk(v)
  elif isinstance(node,list):
   for v in node:walk(v)
 walk(payload)
 if not rows:raise ValueError("No Sporttery PL3 records")
 return rows

def fetch_sporttery():
 req=urllib.request.Request(SPORTTERY,headers={"Accept":"application/json","User-Agent":"FC3DHistoricalData/4.3"})
 with urllib.request.urlopen(req,timeout=12) as r:return parse_sporttery(json.load(r))

def merge_sources(cache,source_data,now):
 today=now.date().isoformat();prior={}
 for r in cache.get("draws",[]):
  if isinstance(r,dict):
   row=normal(r.get("issue",""),r.get("date",""),r.get("num",""))
   if row and row["date"]<=today:prior[row["issue"]]=r
 votes={}
 for source,rows in source_data.items():
  for row in rows:
   if row["date"]>today:continue
   key=(row["num"],row["date"]);votes.setdefault(row["issue"],{}).setdefault(key,set()).add(source)
 pending=[]
 for issue,variants in votes.items():
  ranked=[]
  for (num,date),names in variants.items():
   official=sorted(n for n in names if n.startswith("官方"))
   if official or len(names)>=2:ranked.append((len(official),len(names),num,date,sorted(names)))
  ranked.sort(reverse=True)
  if not ranked or (len(ranked)>1 and ranked[0][:2]==ranked[1][:2]) or (len(variants)>1 and ranked[0][1]<2):
   pending.append(issue);continue
  _,_,num,date,names=ranked[0]
  prior[issue]={"issue":issue,"date":date,"num":num,"sources":names}
 ordered=sorted(prior.values(),key=lambda r:r["issue"],reverse=True)[:500]
 latest=ordered[0] if ordered else None
 state="ok" if source_data and latest else "unavailable"
 if latest and any(issue>latest["issue"] for issue in pending):state="waiting_for_confirmation"
 if now.hour==21 and now.minute>=40 or now.hour>21:
  if not latest or latest["date"]<today:state="waiting_for_today_draw"
 return {"source":"排列三正式开奖，官方来源优先，多源核验","status":state,"checkedAt":now.isoformat(timespec="seconds"),"count":len(ordered),"draws":ordered,"pendingIssue":max(pending,default=None),"sources":list(source_data)}

def refresh(now=None,path="pl3-draws.json"):
 now=now or datetime.now(timezone(timedelta(hours=8)))
 try:cache=json.loads(Path(path).read_text())
 except (OSError,ValueError):cache={}
 tasks={"官方甘肃体彩网":lambda:parse_gansu(read_public(OFFICIAL_GANSU)),"官方上海体彩网":lambda:parse_shanghai(read_public(OFFICIAL_SHANGHAI)),"官方中国体彩网":fetch_sporttery,
        "乐彩网公开历史":lambda:parse_date_first(read_public(LECAI)),"聊彩公开历史":lambda:parse_date_first(read_public(HISTORY)),
        "一定牛正式开奖历史":lambda:parse_ydniu_draws(read_public(YDNIU_HISTORY))}
 data={}
 with ThreadPoolExecutor(max_workers=6) as ex:
  futures={ex.submit(fn):n for n,fn in tasks.items()}
  for f in as_completed(futures):
   name=futures[f]
   try:data[name]=f.result();print("PL3",name,len(data[name]),flush=True)
   except Exception as exc:print("PL3",name,"unavailable:",exc,flush=True)
 output=merge_sources(cache,data,now)
 Path(path).write_text(json.dumps(output,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 return output
if __name__=="__main__":refresh()
