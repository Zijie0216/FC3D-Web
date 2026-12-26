"""Separately archive public third-party simulated trial figures. Never mix feeds."""
import json,re,urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from html.parser import HTMLParser
from datetime import datetime, timezone,timedelta

SOURCES={
 "pinble_fc3d":("拼搏历史镜像（福）","https://711kc.com/lottery/FC3DKJH","fc3d"),
 "pinble_pl3":("拼搏历史镜像（体）","https://711kc.com/lottery/PL3KJH","pl3"),
 "ydniu_fc3d":("一定牛","https://www.ydniu.com/","fc3d"),
 "ydniu_pl3":("一定牛","https://www.ydniu.com/","pl3"),
 "lecai_fc3d":("乐彩网","https://3dx.17500.cn/","fc3d"),
 "lecai_pl3":("乐彩网","https://www.17500.cn/kj/list-pl3.html","pl3"),
}
HISTORY_URLS={"ydniu_fc3d":"https://www.ydniu.com/open/sdsjh-100.html","ydniu_pl3":"https://www.ydniu.com/open/pl3sjh-100.html"}
class VisibleText(HTMLParser):
 def __init__(self):super().__init__();self.parts=[];self.skip=0
 def handle_starttag(self,tag,attrs):
  if tag in ("script","style","template"):self.skip+=1
 def handle_endtag(self,tag):
  if tag in ("script","style","template") and self.skip:self.skip-=1
 def handle_data(self,data):
  if not self.skip and data.strip():self.parts.append(data.strip())

def read_public(url):
 req=urllib.request.Request(url,headers={"User-Agent":"FC3DHistoricalData/4.3","Accept":"text/html"})
 with urllib.request.urlopen(req,timeout=12) as response:
  payload=response.read()
  charset=response.headers.get_content_charset() or "utf-8"
 parser=VisibleText();parser.feed(payload.decode(charset,errors="replace"))
 return re.sub(r"\s+"," "," ".join(parser.parts))

def compact(value):
 return re.sub(r"[^0-9]","",value or "")
def valid(v,n):return isinstance(v,str) and bool(re.fullmatch(rf"\d{{{n}}}",v))
def field(text,label,n):
 match=re.search(label+r"\s*[:：]?\s*([0-9](?:[ ,，]*[0-9]){"+str(n-1)+r"})(?![ ,，]*[0-9])",text)
 return compact(match.group(1)) if match else None

def parse_pinble(text):
 result={}
 for issue,a,b,c in re.findall(r"17:00\s+(20\d{5})\s+(\d)\s+(\d)\s+(\d)(?!\d)",text):
  result[issue]={"issue":issue,"num":a+b+c}
 if len(result)<3:raise ValueError("No usable public Pinble mirror history")
 return list(result.values())

def parse_ydniu(text,game):
 heading=r"(?<![A-Za-z0-9])(?:福彩\s*)?3D\s*(20\d{5})\s*期" if game=="fc3d" else r"(?:体彩\s*)?排列\s*[3三]\s*(20\d{5})\s*期"
 for match in re.finditer(heading,text,re.I):
  block=text[match.end():match.end()+450]
  end=re.search(r"开奖结果|开奖查询|试机号查询|热门走势图|(?:排列[35三五]|福彩3D)\s*20\d{5}\s*期",block)
  if end:block=block[:end.start()]
  num=field(block,r"(?:模拟)?试机号",3)
  if not num:continue
  return [{"issue":match.group(1),"num":num,"watch":field(block,r"关注码",3),"gold":field(block,r"金码",1),"correspond":field(block,r"对应码",3)}]
 raise ValueError("No same-issue Yidiniu simulation record")

def parse_ydniu_history(text):
 records=[]
 for m in re.finditer(r"(20\d{5})\s*期\s*(20\d{2}-\d{2}-\d{2})\s*星期[一二三四五六日天]\s+(\d)\s+(\d)\s+(\d)(?!\d)",text):
  records.append({"issue":m.group(1),"date":m.group(2),"num":"".join(m.groups()[2:])})
 if len(records)<10:raise ValueError("No usable Yidiniu same-source history")
 return records

def parse_lecai_fc3d(text):
 for m in re.finditer(r"第\s*(20\d{5})\s*期",text):
  issue=m.group(1);block=text[m.end():m.end()+420]
  found=re.search(r"(\d{3})期\s*模拟试机号\s*[:：]?\s*([0-9](?:\s*[0-9]){2})(?!\s*\d)",block)
  if not found:continue
  suffix=found.group(1)
  if suffix==issue[-3:]:trial_issue=issue
  elif int(suffix)==int(issue[-3:])+1:trial_issue=issue[:4]+suffix
  elif suffix=="001" and int(issue[-3:])>=340:trial_issue=str(int(issue[:4])+1)+suffix
  else:continue
  watch=field(block[found.end():],r"(?:乐彩)?关注码",3)
  return [{"issue":trial_issue,"num":compact(found.group(2)),"watch":watch}]
 raise ValueError("No same-issue Lecai FC3D simulation record")

def parse_lecai_pl3(text):
 token=r"(?:\d\s*\d\s*\d|[-—]{1,3})"
 pattern=re.compile(r"(20\d{5})\s+(20\d{2}-\d{2}-\d{2})\s+"+token+r"\s+"+token+r"\s+("+token+r")\s+("+token+r")(?=\s+(?:[\d,]+|[-—]))")
 records=[]
 for m in pattern.finditer(text):
  num=compact(m.group(3));watch=compact(m.group(4))
  if valid(num,3):records.append({"issue":m.group(1),"date":m.group(2),"num":num,"watch":watch if valid(watch,3) else None})
 if not records:raise ValueError("No Lecai PL3 simulation history")
 return records

def merge_feed(old,rows,now):
 by={r["issue"]:r for r in old.get("draws",[]) if isinstance(r,dict) and re.fullmatch(r"20\d{5}",str(r.get("issue",""))) and valid(r.get("num"),3)}
 for r in rows:
  issue=str(r.get("issue",""));num=r.get("num")
  if not re.fullmatch(r"20\d{5}",issue) or not valid(num,3):continue
  existing=by.get(issue,{})
  # If the source changes its simulation for the same issue, NEVER keep an old code.
  newer=dict(existing) if existing.get("num")==num else {}
  newer.update({"issue":issue,"num":num})
  for key,n in (("watch",3),("gold",1),("correspond",3)):
   if valid(r.get(key),n):newer[key]=r[key]
  if re.fullmatch(r"20\d{2}-\d{2}-\d{2}",str(r.get("date",""))):newer["date"]=r["date"]
  by[issue]=newer
 if not rows:raise ValueError("Empty source")
 return {**old,"status":"ok","checkedAt":now,"lastSuccessAt":now,"draws":sorted(by.values(),key=lambda r:r["issue"],reverse=True)[:100]}

def upgrade_schema(cache):
 feeds=cache.get("feeds") if isinstance(cache.get("feeds"),dict) else {}
 if "pinble_fc3d" not in feeds:
  feeds["pinble_fc3d"]={k:cache[k] for k in ("status","checkedAt","draws") if k in cache}
 for key,(label,url,game) in SOURCES.items():
  feeds[key]={**feeds.get(key,{}),"name":label,"source":url,"game":game}
  feeds[key].setdefault("draws",[]);feeds[key].setdefault("status","unavailable")
 return feeds

def refresh(now=None,path="simulations-v2.json"):
 now=(now or datetime.now(timezone(timedelta(hours=8)))).isoformat(timespec="seconds")
 try:cache=json.loads(Path(path).read_text(encoding="utf-8"))
 except (OSError,ValueError):cache={}
 feeds=upgrade_schema(cache)
 # Seed older verified source records without overriding live rows or marking them fresh.
 try:seed=json.loads(Path(__file__).with_name("simulation-history.json").read_text(encoding="utf-8"))
 except (OSError,ValueError):seed={}
 for key in HISTORY_URLS:
  historical=seed.get("feeds",{}).get(key,{}).get("draws",[])
  seen={r.get("issue") for r in feeds[key].get("draws",[])}
  if historical:
   old=feeds[key]
   merged=merge_feed(old,[r for r in historical if r.get("issue") not in seen],now) if any(r.get("issue") not in seen for r in historical) else old
   feeds[key]={**old,"draws":merged["draws"]}
 tasks={"pinble_fc3d":lambda:parse_pinble(read_public(SOURCES["pinble_fc3d"][1])),
        "pinble_pl3":lambda:parse_pinble(read_public(SOURCES["pinble_pl3"][1])),
        "lecai_fc3d":lambda:parse_lecai_fc3d(read_public(SOURCES["lecai_fc3d"][1])),
        "lecai_pl3":lambda:parse_lecai_pl3(read_public(SOURCES["lecai_pl3"][1]))}
 with ThreadPoolExecutor(max_workers=7) as pool:
  ydn=pool.submit(read_public,"https://www.ydniu.com/")
  ydn_history={key:pool.submit(read_public,url) for key,url in HISTORY_URLS.items()}
  futures={pool.submit(fn):key for key,fn in tasks.items()}
  for future in as_completed(futures):
   key=futures[future]
   try:feeds[key]=merge_feed(feeds[key],future.result(),now)
   except Exception as exc:feeds[key].update({"status":"unavailable","checkedAt":now});print(f"{key} unavailable: {exc}",flush=True)
  for key,game in (("ydniu_fc3d","fc3d"),("ydniu_pl3","pl3")):
   ok=False
   try:
    rows=parse_ydniu_history(ydn_history[key].result())
    feeds[key]=merge_feed(feeds[key],rows,now);ok=True
   except Exception as exc:print(f"{key} history unavailable: {exc}",flush=True)
   try:feeds[key]=merge_feed(feeds[key],parse_ydniu(ydn.result(),game),now);ok=True
   except Exception as exc:print(f"{key} current unavailable: {exc}",flush=True)
   if not ok:feeds[key].update({"status":"unavailable","checkedAt":now})
 output={**feeds["pinble_fc3d"],"version":2,"feeds":feeds,"checkedAt":now}
 Path(path).write_text(json.dumps(output,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
if __name__=="__main__":refresh()
