#!/usr/bin/env python3
"""Build verified FC3D history from a public mirror, cross-checked against a second archive.

The official China Welfare Lottery endpoint currently blocks GitHub-hosted runners (HTTP 403).
This job therefore fails closed unless the independent archive agrees on the newest five draws.
"""
import json
import re
import urllib.request
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path

MIRROR_URL = "https://raw.githubusercontent.com/terry2010/china-lottery-caipiao-data/main/data/sd.json"
CHECK_URL = "https://www.19981.com/tools/lottery/fc3d/history"
UA = "Mozilla/5.0 (compatible; FC3DHistorySync/1.0; +https://github.com/Zijie0216/FC3D-Web)"
# GitHub Actions runs this verified source check every five minutes; the web client polls published JSON every minute.

def get(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "application/json,text/html,*/*",
        "Accept-Language": "zh-CN,zh;q=0.9",
    })
    with urllib.request.urlopen(req, timeout=45) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        return response.read()

class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        if data.strip():
            self.parts.append(data.strip())

# Primary public history mirror (maintained by a separate repository/workflow).
raw = json.loads(get(MIRROR_URL).decode("utf-8"))
records = raw.get("data")
if not isinstance(records, list) or len(records) < 100:
    raise SystemExit("Primary history mirror returned fewer than 100 records.")

primary = {}
for item in records:
    issue = str(item.get("issue", "")).strip()
    nums = item.get("numbers")
    date = str(item.get("date", "")).strip()
    if re.fullmatch(r"20\d{5,6}", issue) and isinstance(nums, list) and len(nums) == 3:
        number = "".join(str(x) for x in nums)
        if re.fullmatch(r"\d{3}", number) and re.fullmatch(r"20\d{2}-\d{2}-\d{2}", date):
            primary[issue] = {"issue": issue, "num": number, "date": date}

ordered = sorted(primary.values(), key=lambda x: x["issue"], reverse=True)
if len(ordered) < 100:
    raise SystemExit(f"Only {len(ordered)} valid primary records; refusing to publish.")

# Independent archive cross-check. Do not update if the archive is unavailable or disagrees.
parser = TextExtractor()
parser.feed(get(CHECK_URL).decode("utf-8", errors="replace"))
text = re.sub(r"\s+", " ", " ".join(parser.parts))
secondary = {}
pattern = re.compile(r"(20\d{5,6})\s+(20\d{2}-\d{2}-\d{2})\s*（[^）]*）?\s+([0-9]\s+[0-9]\s+[0-9])")
for match in pattern.finditer(text):
    issue, date, spaced_num = match.groups()
    secondary[issue] = {"date": date, "num": spaced_num.replace(" ", "")}

checked = ordered[:5]
if len(secondary) < 5:
    raise SystemExit("Independent archive did not expose five parseable draws; refusing to update.")
mismatches = []
for draw in checked:
    other = secondary.get(draw["issue"])
    if not other or other["num"] != draw["num"] or other["date"] != draw["date"]:
        mismatches.append((draw, other))
if mismatches:
    raise SystemExit("Independent archive disagrees with primary source on latest draws: " + repr(mismatches))

now = datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")
payload = {
    "source": "公开历史数据镜像（terry2010）",
    "sourceUrl": MIRROR_URL,
    "verificationSource": "帮个忙福彩3D历史开奖档案",
    "verificationUrl": CHECK_URL,
    "verification": "最新5期与第二来源一致",
    "updatedAt": now,
    "count": 100,
    "draws": ordered[:100],
}
Path("draws.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
checked_at = datetime.now(timezone(timedelta(hours=8)))
next_check = (checked_at.replace(second=0, microsecond=0) + timedelta(minutes=5 - checked_at.minute % 5))
status_payload = {
    "checkedAt": checked_at.isoformat(timespec="seconds"),
    "nextCheckAt": next_check.isoformat(timespec="seconds"),
    "latestIssue": ordered[0]["issue"],
    "latestDrawDate": ordered[0]["date"],
    "latestNumber": ordered[0]["num"],
    "count": 100,
    "schedule": "每5分钟检查一次；浏览器每1分钟拉取一次；GitHub Actions启动可能有延迟",
}
Path("sync-status.json").write_text(json.dumps(status_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Verified {len(checked)} latest draws against independent archive; saved 100. Latest: {ordered[0]['issue']} {ordered[0]['num']} ({ordered[0]['date']}).")
