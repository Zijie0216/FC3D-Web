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
CWL_HOME_URL = "https://www.cwl.gov.cn/ygkj/wqkjgg/fc3d/"
CWL_API_URL = "https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=3d&issueCount=&issueStart=&issueEnd=&dayStart=&dayEnd=&pageNo=1&pageSize=100&week=&systemType=PC"
CWL_ARTICLE_URL = "https://www.cwl.gov.cn/html5/c/2026/12/19/676991.shtml"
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
        if re.fullmatch(r"20\d{5,6}", issue) and isinstance(nums, list) and len(nums) == 3:
            number = "".join(str(x) for x in nums)
            if re.fullmatch(r"\d{3}", number) and re.fullmatch(r"20\d{2}-\d{2}-\d{2}", date):
                result[issue] = {"issue": issue, "num": number, "date": date}
    if len(result) < 100:
        raise RuntimeError(f"Only {len(result)} valid primary records.")
    return result

def html_text(url):
    parser = TextExtractor()
    parser.feed(get(url).decode("utf-8", errors="replace"))
    return re.sub(r"\s+", " ", " ".join(parser.parts))

def parse_archive():
    content = html_text(CHECK_URL)
    result = {}
    pattern = re.compile(r"(20\d{5,6})\s+(20\d{2}-\d{2}-\d{2})\s*（[^）]*）?\s+([0-9]\s+[0-9]\s+[0-9])")
    for issue, date, spaced_num in pattern.findall(content):
        result[issue] = {"issue": issue, "date": date, "num": spaced_num.replace(" ", "")}
    if len(result) < 5:
        raise RuntimeError("Independent history archive exposed fewer than five parseable draws.")
    return result

def parse_yiqicai():
    """Read the latest FC3D draw from Yiqicai's public announcement page."""
    url = "https://www.yiqicai.com/kj/fc3dkj/"
    content = html_text(url)
    issue_dates = list(re.finditer(
        r"(20\d{5,6})期\s*\[?\s*(20\d{2}-\d{2}-\d{2})\s+星期[一二三四五六日]",
        content,
    ))
    if not issue_dates:
        raise RuntimeError("Yiqicai page exposed no issue/date entries.")
    latest = issue_dates[0]
    # The page lists issue tabs first, then the current result, then the trial/start numbers.
    last_tab = issue_dates[-1]
    trial_marker = content.find("开机号", last_tab.end())
    if trial_marker < 0:
        raise RuntimeError("Yiqicai page did not expose the result section.")
    result_section = content[last_tab.end():trial_marker]
    numbers = re.findall(r"(?<!\d)\d{3}(?!\d)", result_section)
    if not numbers:
        raise RuntimeError("Yiqicai page exposed no three-digit official result.")
    issue, date = latest.groups()
    return {issue: {"issue": issue, "date": date, "num": numbers[0]}}


def parse_8200():
    """Read an independent FC3D history page as an additional fallback source."""
    url = "https://www.8200.cn/kjh/3d/history.htm"
    content = html_text(url)
    result = {}
    pattern = re.compile(
        r"(20\d{5,6})\s+(?:(20\d{2})-)?(\d{2}-\d{2})\s+周[一二三四五六日]\s+([0-9]\s+[0-9]\s+[0-9])"
    )
    for issue, year, month_day, spaced_num in pattern.findall(content):
        draw_year = year or issue[:4]
        result[issue] = {
            "issue": issue,
            "date": f"{draw_year}-{month_day}",
            "num": re.sub(r"\s+", "", spaced_num),
        }
    if len(result) < 5:
        raise RuntimeError("8200 history page exposed fewer than five parseable draws.")
    return result


def parse_eastmoney():
    content = html_text(EASTMONEY_URL)
    result = {}
    pattern = re.compile(
        r"(20\d{5,6})期?\s+开奖日期[:：]\s*(20\d{2}-\d{2}-\d{2}).{0,500}?中奖号码[:：]\s*([0-9]\s*[0-9]\s*[0-9])",
        re.S,
    )
    for issue, date, number in pattern.findall(content):
        result[issue] = {"issue": issue, "date": date, "num": re.sub(r"\s+", "", number)}
    if len(result) < 5:
        raise RuntimeError("Eastmoney page exposed fewer than five parseable draws.")
    return result



def parse_9011():
    """Read the public FC3D history table at 9011 as an additional independent fallback."""
    content = html_text("https://www.9011.com.cn/lottery/fc3d")
    result = {}
    # The page's table exposes issue, three two-digit positions, and draw date.
    pattern = re.compile(
        r"(20\\d{5,6})\\s+(\\d{2})\\s+(\\d{2})\\s+(\\d{2})"
        r"\\s+\\d{1,2}\\s+\\d/\\d\\s+\\d/\\d\\s+(20\\d{2}-\\d{2}-\\d{2})"
    )
    for issue, a, b, c, date in pattern.findall(content):
        number = a[-1] + b[-1] + c[-1]
        if re.fullmatch(r"\\d{3}", number):
            result[issue] = {"issue": issue, "date": date, "num": number}
    if len(result) < 5:
        raise RuntimeError("9011 history page exposed fewer than five parseable draws.")
    return result


def parse_zhcw():
    """Read Zhongcai's public FC3D JSON feed using a browser-like session."""
    import subprocess
    import tempfile
    from urllib.parse import urlencode

    page_url = "https://www.zhcw.com/kjxx/3d/?type=0"
    endpoint = "https://jc.zhcw.com/port/client_json.php"
    headers = [
        "-A", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "-H", "Accept: */*",
        "-H", "Accept-Language: zh-CN,zh;q=0.9",
        "-H", f"Referer: {page_url}",
    ]
    with tempfile.NamedTemporaryFile() as cookie_file:
        subprocess.run(
            ["curl", "-fsSL", "--retry", "1", "--max-redirs", "5", *headers,
             "-c", cookie_file.name, "-o", "/dev/null", page_url],
            check=True, capture_output=True, text=True, timeout=35,
        )
        errors = []
        for issue_count in ("100", ""):
            params = {
                "transactionType": "10001001", "lotteryId": "2",
                "issueCount": issue_count, "startIssue": "", "endIssue": "",
                "startDate": "", "endDate": "", "type": "0",
                "pageNum": "1", "pageSize": "100", "tt": str(int(time.time() * 1000)),
                "_": str(int(time.time() * 1000)),
            }
            url = endpoint + "?" + urlencode(params)
            try:
                proc = subprocess.run(
                    ["curl", "-fsSL", "--retry", "1", "--max-redirs", "5", *headers,
                     "-b", cookie_file.name, url],
                    check=True, capture_output=True, text=True, timeout=45,
                )
                body = proc.stdout.strip()
                # The endpoint may return JSON or JSONP depending on the deployment.
                if body and not body.startswith("{") and "(" in body and body.endswith(")"):
                    body = body[body.find("(") + 1:-1]
                data = json.loads(body)
                records = []
                def walk(value):
                    if isinstance(value, dict):
                        records.append(value)
                        for child in value.values():
                            walk(child)
                    elif isinstance(value, list):
                        for child in value:
                            walk(child)
                walk(data)
                result = {}
                for item in records:
                    issue = str(item.get("qh", item.get("issue", item.get("code", "")))).strip()
                    raw_date = str(item.get("kjsj", item.get("date", ""))).strip()
                    date_match = re.search(r"20\d{2}-\d{2}-\d{2}", raw_date)
                    raw_num = item.get("itemQq", item.get("red", item.get("number", item.get("kjjg", ""))))
                    if isinstance(raw_num, list):
                        number = "".join(str(x) for x in raw_num)
                    else:
                        number = re.sub(r"[^0-9]", "", str(raw_num))
                    if re.fullmatch(r"20\d{5,6}", issue) and date_match and re.fullmatch(r"\d{3}", number):
                        result[issue] = {"issue": issue, "date": date_match.group(0), "num": number}
                if len(result) >= 5:
                    return result
                errors.append(f"issueCount={issue_count!r}: only {len(result)} parseable records")
            except Exception as exc:
                errors.append(f"issueCount={issue_count!r}: {exc}")
        raise RuntimeError("Zhongcai JSON feed unavailable or unparseable: " + "; ".join(errors))


def parse_cwl_official():
    """Read the official CWL JSON feed; curl with a session cookie avoids the site's redirect loop."""
    import subprocess
    import tempfile

    official_ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    with tempfile.NamedTemporaryFile() as cookie_file:
        cookie_ready = False
        try:
            subprocess.run(
                ["curl", "-fsSL", "--retry", "1", "--max-redirs", "5", "-A", official_ua,
                 "-H", "Accept-Language: zh-CN,zh;q=0.9", "-c", cookie_file.name,
                 "-o", "/dev/null", CWL_HOME_URL],
                check=True, capture_output=True, text=True, timeout=30,
            )
            cookie_ready = True
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
            print(f"CWL homepage session unavailable; trying official JSON API directly: {exc}")

        api_command = [
            "curl", "-fsSL", "--retry", "2", "--max-redirs", "5", "-A", official_ua,
            "-H", "Accept: application/json, text/javascript, */*; q=0.01",
            "-H", "Accept-Language: zh-CN,zh;q=0.9",
            "-H", "X-Requested-With: XMLHttpRequest",
            "-H", f"Referer: {CWL_HOME_URL}",
        ]
        if cookie_ready:
            api_command.extend(["-b", cookie_file.name])
        api_command.append(CWL_API_URL)
        response = subprocess.run(
            api_command, check=True, capture_output=True, text=True, timeout=45,
        )
    data = json.loads(response.stdout)
    records = data.get("result", [])
    if not isinstance(records, list):
        raise RuntimeError("CWL official API returned an unexpected result format.")
    result = {}
    for item in records:
        issue = str(item.get("code", "")).strip()
        raw_number = item.get("red", "")
        if isinstance(raw_number, list):
            number = "".join(str(x) for x in raw_number)
        else:
            number = re.sub(r"[^0-9]", "", str(raw_number))
        raw_date = str(item.get("date", "")).split("(")[0].strip()
        if (re.fullmatch(r"20\d{5,6}", issue)
                and re.fullmatch(r"\d{3}", number)
                and re.fullmatch(r"20\d{2}-\d{2}-\d{2}", raw_date)):
            result[issue] = {"issue": issue, "date": raw_date, "num": number}
    if not result:
        raise RuntimeError("CWL official API returned no valid FC3D draws.")
    return result

primary = parse_primary()
archive = parse_archive()
eastmoney = parse_eastmoney()
sources = {"primary": primary, "archive": archive, "eastmoney": eastmoney}
try:
    yiqicai = parse_yiqicai()
    sources["yiqicai"] = yiqicai
    latest_yiqicai = next(iter(yiqicai.values()))
    print(f"Yiqicai: latest {latest_yiqicai['issue']} {latest_yiqicai['num']} ({latest_yiqicai['date']}).")
except Exception as exc:
    print(f"WARNING: Yiqicai temporarily unavailable: {exc}")
    yiqicai = {}
try:
    archive_8200 = parse_8200()
    sources["8200"] = archive_8200
    print(f"8200 independent history: parsed {len(archive_8200)} draws; latest {max(archive_8200)}.")
except Exception as exc:
    print(f"WARNING: 8200 history temporarily unavailable: {exc}")
    archive_8200 = {}
try:
    archive_9011 = parse_9011()
    sources["9011"] = archive_9011
    print(f"9011 independent history: parsed {len(archive_9011)} draws; latest {max(archive_9011)}.")
except Exception as exc:
    print(f"WARNING: 9011 history temporarily unavailable: {exc}")
    archive_9011 = {}
try:
    zhcw = parse_zhcw()
    sources["zhcw"] = zhcw
    print(f"Zhongcai JSON API: parsed {len(zhcw)} draws; latest {max(zhcw)}.")
except Exception as exc:
    print(f"WARNING: Zhongcai JSON API temporarily unavailable: {exc}")
    zhcw = {}
try:
    cwl_official = parse_cwl_official()
    sources["cwl_official"] = cwl_official
    print(f"CWL official API: parsed {len(cwl_official)} draws; latest {max(cwl_official)}.")
except Exception as exc:
    print(f"WARNING: CWL official API temporarily unavailable: {exc}")
    cwl_official = {}

# Merge available history, but do not let an unconfirmed newest issue block publication.
by_issue = {}
for source_name, records in sources.items():
    for issue, draw in records.items():
        by_issue.setdefault(issue, []).append((source_name, draw))

confirmed = {}
pending = []
for issue, entries in by_issue.items():
    variants = {}
    for source_name, draw in entries:
        key = (draw["num"], draw["date"])
        variants.setdefault(key, []).append(source_name)
    winners = [(key, names) for key, names in variants.items() if len(names) >= 2]
    if len(winners) > 1:
        raise RuntimeError(f"Multiple conflicting majorities for {issue}: {winners}")
    if winners:
        (number, date), agreeing = winners[0]
        confirmed[issue] = {"issue": issue, "num": number, "date": date}
    else:
        pending.append({
            "issue": issue,
            "candidates": [
                {"number": draw["num"], "date": draw["date"], "sources": [source_name]}
                for source_name, draw in entries
            ],
        })

if not confirmed:
    raise RuntimeError("No draws have two-source confirmation; refusing to publish.")

latest_confirmed_issue = max(confirmed)
# Keep older one-source history for depth, but exclude unconfirmed records newer than
# the latest confirmed issue so a premature scrape cannot become an official draw.
merged = {}
for issue, entries in by_issue.items():
    if issue > latest_confirmed_issue:
        continue
    if issue in confirmed:
        merged[issue] = confirmed[issue]
    elif len(entries) == 1:
        merged[issue] = entries[0][1]
    else:
        variants = {(d["num"], d["date"]) for _, d in entries}
        if len(variants) == 1:
            merged[issue] = entries[0][1]

ordered = sorted(merged.values(), key=lambda x: x["issue"], reverse=True)
if len(ordered) < 100:
    raise RuntimeError(f"Only {len(ordered)} safe merged records; refusing to publish.")

verified = []
for draw in ordered[:5]:
    agreeing = [
        name for name, records in sources.items()
        if draw["issue"] in records
        and records[draw["issue"]]["num"] == draw["num"]
        and records[draw["issue"]]["date"] == draw["date"]
    ]
    if len(agreeing) < 2:
        raise RuntimeError(f"Published history contains an unverified recent draw {draw['issue']}: {agreeing}")
    verified.append({"issue": draw["issue"], "sources": agreeing})

now = datetime.now(timezone(timedelta(hours=8)))
pending_newer = any(p["issue"] > latest_confirmed_issue for p in pending)
# 福彩3D通常在北京时间21:15开奖，给数据源留出15分钟发布缓冲。
today_draw_missing = now.time() >= datetime.strptime("21:30", "%H:%M").time() and ordered[0]["date"] < now.date().isoformat()
sync_state = "waiting_for_confirmation" if pending_newer else ("waiting_for_today_draw" if today_draw_missing else "ok")
payload = {
    "source": "多源联合历史数据（" + ("含一起彩、" if yiqicai else "") + ("含中彩网数据接口、" if zhcw else "") + ("含中国福彩网官方接口、" if cwl_official else "") + "公开镜像、独立档案、东方财富网）",
    "yiqicaiSourceUrl": "https://www.yiqicai.com/kj/fc3dkj/",
    "yiqicaiSourceStatus": "ok" if yiqicai else "unavailable",
    "yiqicaiRecordsCount": len(yiqicai),
    "zhcwSourceUrl": "https://jc.zhcw.com/port/client_json.php",
    "zhcwSourceStatus": "ok" if zhcw else "unavailable",
    "zhcwRecordsCount": len(zhcw),
    "officialSourceUrl": CWL_API_URL,
    "officialSourceStatus": "ok" if cwl_official else "unavailable",
    "officialRecordsCount": len(cwl_official),
    "sourceDiagnostics": {
        name: {
            "status": "ok" if records else "unavailable",
            "recordsCount": len(records),
            "latestIssue": max(records) if records else None,
        }
        for name, records in sources.items()
    },
    "officialArticleUrl": CWL_ARTICLE_URL,
    "sourceUrl": MIRROR_URL,
    "verificationSource": ("中彩网接口 + " if zhcw else "") + ("中国福彩网官方接口 + " if cwl_official else "") + "独立历史档案 + 东方财富网",
    "verificationUrl": EASTMONEY_URL,
    "verification": "最近5期至少由两个独立来源交叉核验；未确认的新期仅标记待核验",
    "verifiedLatest": verified,
    "pendingDraws": [p for p in pending if p["issue"] > latest_confirmed_issue],
    "updatedAt": now.isoformat(timespec="seconds"),
    "count": 100,
    "draws": ordered[:100],
}
Path("draws.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
next_check = now.replace(second=0, microsecond=0) + timedelta(minutes=5 - now.minute % 5)
status_payload = {
    "checkedAt": now.isoformat(timespec="seconds"),
    "nextCheckAt": next_check.isoformat(timespec="seconds"),
    "latestIssue": ordered[0]["issue"],
    "latestConfirmedIssue": latest_confirmed_issue,
    "pendingIssue": max((p["issue"] for p in pending if p["issue"] > latest_confirmed_issue), default=None),
    "pendingDraws": [p for p in pending if p["issue"] > latest_confirmed_issue],
    "status": sync_state,
    "latestDrawDate": ordered[0]["date"],
    "latestNumber": ordered[0]["num"],
    "count": 100,
    "verifiedLatestCount": len(verified),
    "schedule": "每日北京时间21:35执行开奖数据同步并刷新AI推荐；GitHub Actions每5分钟检查补偿；网页每1分钟拉取；失败自动重试3次",
    "sources": (["中彩网 JSON 接口"] if zhcw else []) + (["中国福彩网官方开奖接口"] if cwl_official else []) + ["terry2010公开历史镜像", "19981独立历史档案", "东方财富网开奖页"],
    "officialSourceStatus": "ok" if cwl_official else "unavailable",
    "officialRecordsCount": len(cwl_official),
    "sourceDiagnostics": {
        name: {
            "status": "ok" if records else "unavailable",
            "recordsCount": len(records),
            "latestIssue": max(records) if records else None,
        }
        for name, records in sources.items()
    },
    "officialArticleUrl": CWL_ARTICLE_URL,
    "officialApiUrl": CWL_API_URL,
}
Path("sync-status.json").write_text(json.dumps(status_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Published {len(ordered[:100])} records. Latest confirmed: {ordered[0]['issue']} {ordered[0]['num']} ({ordered[0]['date']}). Pending newer issues: {[p['issue'] for p in pending if p['issue'] > latest_confirmed_issue]}. Sync status: {sync_state}")
