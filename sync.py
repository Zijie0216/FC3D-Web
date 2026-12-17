#!/usr/bin/env python3
"""Sync FC3D history from China Welfare Lottery's official public endpoint."""
import json, re, subprocess, tempfile
from datetime import datetime, timezone, timedelta
from pathlib import Path

HOME = "https://www.cwl.gov.cn/"
REFERER = "https://www.cwl.gov.cn/ygkj/wqkjgg/fc3d/"
API = ("https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice"
       "?name=3d&issueCount=&issueStart=&issueEnd=&dayStart=&dayEnd="
       "&pageNo=1&pageSize=100&week=&systemType=PC")
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
      "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")

def curl(url, cookiejar, referer=None):
    cmd = ["curl", "-sSL", "--http1.1", "--compressed", "--max-redirs", "8",
           "--retry", "2", "--retry-all-errors", "--connect-timeout", "20",
           "--max-time", "90", "-A", UA, "-b", cookiejar, "-c", cookiejar,
           "-H", "Accept: application/json, text/plain, */*",
           "-H", "Accept-Language: zh-CN,zh;q=0.9,en;q=0.8",
           "-H", "X-Requested-With: XMLHttpRequest",
           "-w", "\\n__HTTP_STATUS__%{http_code}"]
    if referer:
        cmd += ["-e", referer]
    cmd += [url]
    result = subprocess.run(cmd, check=True, capture_output=True, text=True)
    body, marker, status = result.stdout.rpartition("\\n__HTTP_STATUS__")
    if not marker or status.strip() != "200":
        raise RuntimeError(f"China Welfare Lottery returned HTTP {status.strip() or 'unknown'} for {url}")
    return body

with tempfile.NamedTemporaryFile() as cookies:
    # First establish cookies from the official domain root.
    curl(HOME, cookies.name)
    raw = curl(API, cookies.name, REFERER)

try:
    data = json.loads(raw)
except json.JSONDecodeError as exc:
    raise SystemExit(f"Official endpoint did not return JSON: {exc}; response begins: {raw[:180]!r}")

items = data.get("result") or []
found = {}
for item in items:
    issue = str(item.get("code", "")).strip()
    raw_num = str(item.get("red", "")).strip()
    digits = re.findall(r"\\d", raw_num)
    if re.fullmatch(r"20\\d{5,6}", issue) and len(digits) == 3:
        date = re.match(r"(20\\d{2}-\\d{2}-\\d{2})", str(item.get("date", "")))
        found[issue] = {"issue": issue, "num": "".join(digits),
                        "date": date.group(1) if date else ""}

draws = sorted(found.values(), key=lambda x: x["issue"], reverse=True)[:100]
if len(draws) < 20:
    raise SystemExit(
        f"Official API returned only {len(draws)} valid rows "
        f"(state={data.get('state')!r}, message={data.get('message')!r}); refusing to overwrite."
    )

payload = {
    "source": "中国福利彩票官网（中国福彩网）",
    "sourceUrl": API,
    "updatedAt": datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),
    "count": len(draws),
    "draws": draws
}
Path("draws.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
print(f"Saved {len(draws)} official draws; latest {draws[0]['issue']} {draws[0]['num']}")
