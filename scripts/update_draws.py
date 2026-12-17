#!/usr/bin/env python3
"""Refresh the latest 100 福彩3D draws from the public historical mirror."""
import json
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

SOURCE = "https://raw.githubusercontent.com/terry2010/china-lottery-caipiao-data/main/data/sd.json"
OUT = Path("draws.json")
TZ = timezone(timedelta(hours=8))

req = urllib.request.Request(SOURCE, headers={"User-Agent": "FC3D-Web-data-refresh/1.0"})
with urllib.request.urlopen(req, timeout=30) as response:
    raw = json.loads(response.read().decode("utf-8"))

items = raw.get("data")
if not isinstance(items, list):
    raise SystemExit("Source schema changed: data[] missing")

rows = []
seen = set()
for item in items:
    issue = str(item.get("issue", ""))
    numbers = item.get("numbers")
    if isinstance(numbers, list) and len(numbers) == 3:
        number = "".join(str(x) for x in numbers)
    else:
        number = str(item.get("num", ""))
    if len(issue) not in (7, 8) or not issue.isdigit():
        continue
    if len(number) != 3 or not number.isdigit() or issue in seen:
        continue
    seen.add(issue)
    rows.append({"issue": issue, "num": number, "date": str(item.get("date", ""))})

rows.sort(key=lambda x: x["issue"], reverse=True)
if len(rows) < 100:
    raise SystemExit(f"Only {len(rows)} valid draws; refusing to overwrite current data")
if OUT.exists():
    try:
        previous = json.loads(OUT.read_text(encoding="utf-8"))
        old_latest = max((str(x.get("issue", "")) for x in previous.get("draws", [])), default="")
        if old_latest and rows[0]["issue"] < old_latest:
            raise SystemExit(f"Source latest issue {rows[0]['issue']} is older than stored issue {old_latest}; refusing downgrade")
    except json.JSONDecodeError:
        raise SystemExit("Existing draws.json is invalid JSON; refusing overwrite")

payload = {
    "source": "公开历史数据镜像（terry2010）",
    "sourceUrl": SOURCE,
    "verificationSource": "第三方历史开奖档案；建议以福彩官方公告为准",
    "verificationUrl": "https://www.swlc.net.cn/lottery/3d.html",
    "verification": "自动格式校验；非官方发布源",
    "updatedAt": datetime.now(TZ).isoformat(timespec="seconds"),
    "count": 100,
    "draws": rows[:100],
}
OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Prepared {len(payload['draws'])} draws; latest {rows[0]['issue']} {rows[0]['num']}")
