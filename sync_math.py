"""Read official draw history for auxiliary lottery diagnostics; isolated from FC3D/PL3."""
import json,re,urllib.request
from datetime import datetime,timezone,timedelta
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from html import unescape
URLS={
 "pl5":[("甘肃体彩网","https://www.gstc.org.cn/wanfa/pl5_history"),("上海体彩网","https://www.shsportslottery.com/pl5/kjgg.html")],
 "dlt":[("甘肃体彩网","https://www.gstc.org.cn/wanfa/dlt_history"),("上海体彩网","https://www.shsportslottery.com/dlt/kjgg.html")],
 "ssq":[("上海福彩","https://www.swlc.net.cn/lottery/ssq.html?limit=100&view=previous")]
}
def row(game,issue,date,nums):
 try:
  d=datetime.strptime(date,"%Y-%m-%d");issue=str(issue)
  if len(issue)==5:issue=date[:2]+issue
  if not re.fullmatch(r"20\d{5}",issue) or issue[:4]!=date[:4]:return
  n=list(map(int,nums))
  if game=="pl5":
   if len(n)!=5 or any(x not in range(10) for x in n):return
   return {"issue":issue,"date":date,"num":"".join(map(str,n))}
  k,front,back,limit=(5,35,2,12) if game=="dlt" else (6,33,1,16)
  if len(n)!=k+back or len(set(n[:k]))!=k or len(set(n[k:]))!=back or any(not 1<=x<=front for x in n[:k]) or any(not 1<=x<=limit for x in n[k:]):return
  return {"issue":issue,"date":date,"front":sorted(n[:k]),"back":sorted(n[k:])}
 except (TypeError,ValueError):return
def text(s):return " ".join(unescape(re.sub(r"<[^>]*>"," ",s)).split())
def parse(game,source,html):
 out=[]
 if source=="甘肃体彩网":
  p=r'<span class="lott_date"[^>]*>(20\d{2}-\d{2}-\d{2})</span>\s*<span class="lott_period"[^>]*>(\d+)</span>\s*<span class="lott_number"[^>]*>(.*?)</span>'
  for date,issue,balls in re.findall(p,html,re.S):out.append(row(game,issue,date,re.findall(r'<i\b[^>]*>\s*(\d{1,2})\s*</i>',balls)))
 elif source=="上海福彩":
  for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',html,re.S|re.I):
   cells=re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.S|re.I)
   if len(cells)<4:continue
   ds=re.search(r"20\d{2}-\d{2}-\d{2}",text(cells[1]))
   if ds:out.append(row(game,text(cells[0]),ds.group(),re.findall(r'<i\b[^>]*>\s*(\d{1,2})\s*</i>',cells[2]+cells[3])))
 else:
  t=text(html)
  p=r'第\s*(\d{5})\s*期开奖公告\s+开奖日期\s*[:：]\s*(20\d{2})年(\d{1,2})月(\d{1,2})日'
  m=re.search(p,t); num=re.search(r'本期开奖号码[:：]\s*((?:\d{1,2}\s+){'+str(4 if game=="pl5" else 6)+r'}\d{1,2})(?!\d)',t)
  if m and num:
   issue,y,mo,d=m.groups();out.append(row(game,issue,f"{y}-{int(mo):02d}-{int(d):02d}",num.group(1).split()))
 result=[r for r in out if r]
 if not result:raise ValueError("No validated official draw rows")
 return result
def fetch(game,source,url):
 req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"text/html"})
 with urllib.request.urlopen(req,timeout=12) as res:return parse(game,source,res.read().decode("utf-8",errors="replace"))
def refresh(path="math-draws.json"):
 now=datetime.now(timezone(timedelta(hours=8)));today=now.date().isoformat()
 try:old=json.loads(Path(path).read_text(encoding="utf-8"))
 except (ValueError,OSError):old={}
 output={"games":{}}
 tasks=[(g,s,u) for g,srcs in URLS.items() for s,u in srcs]
 with ThreadPoolExecutor(max_workers=5) as pool:
  futures=[(g,s,pool.submit(fetch,g,s,u)) for g,s,u in tasks]
  received={g:{} for g in URLS}
  for g,s,f in futures:
   try:received[g][s]=f.result();print(g,s,len(received[g][s]))
   except Exception as e:print(g,s,"unavailable",str(e)[:200])
 for g,srcs in URLS.items():
  prev=old.get("games",{}).get(g,{});prior={r["issue"]:r for r in prev.get("draws",[]) if r.get("date","")<=today}
  votes={}
  for source,rows in received[g].items():
   for r in rows:
    if r["date"]<=today:
     k=json.dumps(r,sort_keys=True);votes.setdefault(r["issue"],{}).setdefault(k,[]).append(source)
  conflicts=[]
  for issue,variants in votes.items():
   if len(variants)>1:conflicts.append(issue);continue
   k,names=next(iter(variants.items()));r=json.loads(k)
   oldrow=prior.get(issue)
   if oldrow and {k:v for k,v in oldrow.items() if k!="sources"}!=r:conflicts.append(issue);continue
   prior[issue]={**r,"sources":sorted(set(names+(oldrow or {}).get("sources",[])))}
  ordered=sorted(prior.values(),key=lambda x:x["issue"],reverse=True)[:500]
  output["games"][g]={"draws":ordered,"count":len(ordered),"sourceUrls":[u for _,u in srcs],"status":"ok" if received[g] and not conflicts else ("conflict" if conflicts else "unavailable"),"conflicts":sorted(conflicts),"checkedAt":now.isoformat(timespec="seconds")}
 Path(path).write_text(json.dumps(output,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 return output
if __name__=="__main__":refresh()
