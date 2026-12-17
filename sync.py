#!/usr/bin/env python3
"""Fetch the latest 100 FC3D draws from the Shanghai Welfare Lottery official site."""
import json, re
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from urllib.request import Request, urlopen

URL = "https://www.swlc.net.cn/lottery/3d.html?limit=100&view=previous"
class TableParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows=[]; self.row=None; self.cell=None; self.buf=[]
    def handle_starttag(self, tag, attrs):
        if tag == "tr": self.row=[]
        elif tag in ("td","th") and self.row is not None: self.cell=True; self.buf=[]
    def handle_data(self, data):
        if self.cell: self.buf.append(data)
    def handle_endtag(self, tag):
        if tag in ("td","th") and self.cell:
            self.row.append(" ".join("".join(self.buf).split())); self.cell=False
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row); self.row=None

req=Request(URL, headers={"User-Agent":"Mozilla/5.0 (compatible; FC3DHistoryBot/1.0)"})
with urlopen(req, timeout=30) as resp:
    html=resp.read().decode("utf-8", errors="replace")
parser=TableParser(); parser.feed(html)
found={}
for row in parser.rows:
    if len(row) < 3: continue
    issue=re.search(r"^20\d{5,6}$", row[0])
    num=re.search(r"^\d{3}$", row[2])
    date=re.search(r"20\d{2}-\d{2}-\d{2}", row[1])
    if issue and num:
        found[issue.group(0)]={"issue":issue.group(0),"num":num.group(0),"date":date.group(0) if date else ""}
draws=sorted(found.values(), key=lambda x:x["issue"], reverse=True)[:100]
if len(draws) < 20:
    raise SystemExit(f"Official page parse returned only {len(draws)} valid rows; refusing to overwrite verified data.")
payload={
 "source":"上海市福利彩票发行中心",
 "sourceUrl":URL,
 "updatedAt":datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),
 "count":len(draws),
 "draws":draws
}
with open("draws.json","w",encoding="utf-8") as f:
    json.dump(payload,f,ensure_ascii=False,indent=2)
print(f"Saved {len(draws)} official draws; latest {draws[0]['issue']} {draws[0]['num']}")
