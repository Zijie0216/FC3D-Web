#!/usr/bin/env python3
"""Publish FC3D history only after independent sources agree on the newest five draws."""
import json
import re
import time
import urllib.request
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path

MIRROR_URL = "https://raw.githubusercontent.com/terry2010/china-lottery-caipiao-data/main/data/sd.json"
CHECK_URL = "https://www.19981.com/tools/lottery/fc3d/history"
EASTMONEY_URL = "https://caipiao.eastmoney.com/Result/Category/fc3d?id=2014171&type=fc3d"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36 FC3DHistorySync/2.0"

def get(url):
    last_error = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA,
                "Accept": "application/json,text/html,*/*",
                "Accept-Language": "zh-CN,zh;q=0.9",
                "Cache-Control": "no-cache",
            })
            with urllib.request.urlopen(req, timeout=35) as response:
                if response.status != 200:
                    raise RuntimeError(f"HTTP {response.status}: {url}")
                return response.read()
        except Exception as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Source unavailable after 3 attempts: {url}: {last_error}")

class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        if data.strip():
            self.parts.append(data.strip())

def parse_primary():
    raw = json.loads(get(MIRROR_URL).decode("utf-8"))
    records = raw.get("data")
    if not isinstance(records, list) or len(records) < 100:
        raise RuntimeError("Primary mirror returned fewer than 100 records.")
    result = {}
    for item in records:
        issue = str(item.get("issue", "")).strip()
        nums = item.get("numbers")
        date = str(item.get("date", "")).strip()
        if re.fullmatch(r"20\\d{5,6}", issue) and isinstance(nums, list) and len(nums) == 3:
            number = "".join(str(x) for x in nums)
            if re.fullmatch(r"\\d{3}", number) and re.fullmatch(r"20\\d{2}-\\d{2}-\\d{2}", date):
                result[issue] = {"issue": issue, "num": number, "date": date}
    if len(result) < 100:
        raise RuntimeError(f"Only {len(result)} valid primary records.")
    return result

def html_text(url):
    parser = TextExtractor()
    parser.feed(get(url).decode("utf-8", errors="replace"))
    return re.sub(r"\\s+", " ", " ".join(parser.parts))

def parse_archive():
    content = html_text(CHECK_URL)
    result = {}
    pattern = re.compile(r"(20\\d{5,6})\\s+(20\\d{2}-\\d{2}-\\d{2})\\s*（[^）]*）?\\s+([0-9]\\s+[0-9]\\s+[0-9])")
    for issue, date, spaced_num in pattern.findall(content):
        result[issue] = {"issue": issue, "date": date, "num": spaced_num.replace(" ", "")}
    if len(result) < 5:
        raise RuntimeError("Independent history archive exposed fewer than five parseable draws.")
    return result

def parse_eastmoney():
    content = html_text(EASTMONEY_URL)
    result = {}
    pattern = re.compile(
        r"(20\\d{5,6})期?\\s+开奖日期[:：]\\s*(20\\d{2}-\\d{2}-\\d{2}).{0,500}?中奖号码[:：]\\s*([0-9]\\s*[0-9]\\s*[0-9])",
        re.S,
    )
    for issue, date, number in pattern.findall(content):
        result[issue] = {"issue": issue, "date": date, "num": re.sub(r"\\s+", "", number)}
    if len(result) < 5:
        raise RuntimeError("Eastmoney page exposed fewer than five parseable draws.")
    return result

primary = parse_primary()
archive = parse_archive()
eastmoney = parse_eastmoney()
sources = {"primary": primary, "archive": archive, "eastmoney": eastmoney}

# Merge all available history, rejecting any disagreement for the same issue.
merged = {}
for source_name, records in sources.items():
    for issue, draw in records.items():
        previous = merged.get(issue)
        if previous and (previous["num"] != draw["num"] or previous["date"] != draw["date"]):
            raise RuntimeError(f"Source disagreement for {issue}: {previous} vs {draw} ({source_name})")
        merged[issue] = draw

ordered = sorted(merged.values(), key=lambda x: x["issue"], reverse=True)
if len(ordered) < 100:
    raise RuntimeError(f"Only {len(ordered)} merged records; refusing to publish.")

# Require at least two independent sources to agree on each of the newest five issues.
verified = []
for draw in ordered[:5]:
    agreeing = [
        name for name, records in sources.items()
        if draw["issue"] in records
        and records[draw["issue"]]["num"] == draw["num"]
        and records[draw["issue"]]["date"] == draw["date"]
    ]
    if len(agreeing) < 2:
        raise RuntimeError(f"Latest draw {draw['issue']} is confirmed by fewer than two sources: {agreeing}")
    verified.append({"issue": draw["issue"], "sources": agreeing})

now = datetime.now(timezone(timedelta(hours=8)))
payload = {
    "source": "多源联合历史数据（公开镜像、独立档案、东方财富网）",
    "sourceUrl": MIRROR_URL,
    "verificationSource": "独立历史档案 + 东方财富网",
    "verificationUrl": EASTMONEY_URL,
    "verification": "最新5期均至少由两个独立来源交叉核验",
    "verifiedLatest": verified,
    "updatedAt": now.isoformat(timespec="seconds"),
    "count": 100,
    "draws": ordered[:100],
}
Path("draws.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
next_check = now.replace(second=0, microsecond=0) + timedelta(minutes=5 - now.minute % 5)
status_payload = {
    "checkedAt": now.isoformat(timespec="seconds"),
    "nextCheckAt": next_check.isoformat(timespec="seconds"),
    "latestIssue": ordered[0]["issue"],
    "latestDrawDate": ordered[0]["date"],
    "latestNumber": ordered[0]["num"],
    "count": 100,
    "verifiedLatestCount": len(verified),
    "schedule": "GitHub Actions每5分钟检查；网页每1分钟拉取；失败自动重试3次",
    "sources": ["terry2010公开历史镜像", "19981独立历史档案", "东方财富网开奖页"],
}
Path("sync-status.json").write_text(json.dumps(status_payload, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
print(f"Verified newest five draws against at least two sources each; saved 100. Latest: {ordered[0]['issue']} {ordered[0]['num']} ({ordered[0]['date']}).")
