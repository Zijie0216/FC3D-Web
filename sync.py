#!/usr/bin/env python3
"""Publish FC3D history only after independent sources agree on the newest five draws."""
import json
import re
import time
import urllib.request
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from collections import Counter
import math

MIRROR_URL = "https://raw.githubusercontent.com/terry2010/china-lottery-caipiao-data/main/data/sd.json"
CHECK_URL = "https://www.19981.com/tools/lottery/fc3d/history"
EASTMONEY_URL = "https://caipiao.eastmoney.com/Result/Category/fc3d?id=2014171&type=fc3d"
YDNIU_FC3D_URL = "https://www.ydniu.com/open/sd-100.html"
LECAI_FC3D_URL = "https://www.17500.cn/kj/list-3d.html"
CWL_HOME_URL = "https://www.cwl.gov.cn/ygkj/wqkjgg/fc3d/"
CWL_API_URL = "https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=3d&issueCount=&issueStart=&issueEnd=&dayStart=&dayEnd=&pageNo=1&pageSize=100&week=&systemType=PC"
CWL_ARTICLE_URL = CWL_HOME_URL
SHANGHAI_URL = "https://www.swlc.net.cn/lottery/3d.html?view=previous&limit=100"
SIMULATION_URL = "https://711kc.com/lottery/FC3DKJH"
HISTORY_LIMIT = 1000
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36 FC3DHistorySync/2.0"

def get(url):
    last_error = None
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA,
                "Accept": "application/json,text/html,*/*",
                "Accept-Language": "zh-CN,zh;q=0.9",
                "Cache-Control": "no-cache",
            })
            with urllib.request.urlopen(req, timeout=12) as response:
                if response.status != 200:
                    raise RuntimeError(f"HTTP {response.status}: {url}")
                return response.read()
        except Exception as exc:
            last_error = exc
            if attempt < 1:
                time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Source unavailable after 2 attempts: {url}: {last_error}")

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


def parse_ydniu_fc3d():
    """Same public history reader as PL3; only the winning-result column."""
    from sync_simulations import read_public
    from sync_pl3 import parse_ydniu_draws
    rows = parse_ydniu_draws(read_public(YDNIU_FC3D_URL))
    return {row["issue"]: row for row in rows}


def parse_lecai_fc3d():
    """Public FC3D results table: issue, date, winning digits, startup, trial, watch."""
    from sync_simulations import read_public
    text = read_public(LECAI_FC3D_URL)
    # The next three columns may be absent; their tokens cannot shift into
    # the winning-result column. In particular, a pending '-' never votes.
    token = r"(?:[0-9](?:\s*[0-9]){2}|[-—]{1,3})"
    pattern = re.compile(
        r"(20\d{5})\s+(20\d{2}-\d{2}-\d{2})\s+([0-9](?:\s*[0-9]){2})\s+"
        + token + r"\s+" + token + r"\s+" + token + r"(?=\s|$)"
    )
    result = {issue: {"issue": issue, "date": date, "num": re.sub(r"\s+", "", num)}
              for issue, date, num in pattern.findall(text)}
    if not result:
        raise ValueError("No Lecai FC3D winning-result history")
    return result


def verified_recent(ordered, source_results, prior, saved):
    """Keep the five-draw integrity gate, reusing only already-verified unchanged rows.
    A new draw must have two independent live votes, not a cached vote.
    """
    previous = {r.get("issue"): r.get("sources", []) for r in saved.get("verifiedLatest", [])
                if isinstance(r, dict)}
    verified = []
    for row in ordered[:5]:
        issue = row["issue"]
        names = sorted(name for name, records in source_results.items() if records.get(issue) == row)
        if len(names) >= 2:
            verified.append({"issue": issue, "sources": names})
        elif prior.get(issue) == row and len(set(previous.get(issue, []))) >= 2:
            # A previously confirmed draw stays trusted during source lag,
            # but never accepts a correction or a new issue without fresh consensus.
            verified.append({"issue": issue, "sources": previous[issue]})
    return verified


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
        r"(20\d{5,6})\s+(\d{2})\s+(\d{2})\s+(\d{2})"
        r"\s+\d{1,2}\s+\d/\d\s+\d/\d\s+(20\d{2}-\d{2}-\d{2})"
    )
    for issue, a, b, c, date in pattern.findall(content):
        number = a[-1] + b[-1] + c[-1]
        if re.fullmatch(r"\d{3}", number):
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
            ["curl", "-fsSL", "--retry", "0", "--max-redirs", "5", *headers,
             "-c", cookie_file.name, "-o", "/dev/null", page_url],
            check=True, capture_output=True, text=True, timeout=18,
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
                    ["curl", "-fsSL", "--retry", "0", "--max-redirs", "5", *headers,
                     "-b", cookie_file.name, url],
                    check=True, capture_output=True, text=True, timeout=20,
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
                ["curl", "-fsSL", "--retry", "0", "--max-redirs", "5", "-A", official_ua,
                 "-H", "Accept-Language: zh-CN,zh;q=0.9", "-c", cookie_file.name,
                 "-o", "/dev/null", CWL_HOME_URL],
                check=True, capture_output=True, text=True, timeout=18,
            )
            cookie_ready = True
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
            print(f"CWL homepage session unavailable; trying official JSON API directly: {exc}")

        api_command = [
            "curl", "-fsSL", "--retry", "0", "--max-redirs", "5", "-A", official_ua,
            "-H", "Accept: application/json, text/javascript, */*; q=0.01",
            "-H", "Accept-Language: zh-CN,zh;q=0.9",
            "-H", "X-Requested-With: XMLHttpRequest",
            "-H", f"Referer: {CWL_HOME_URL}",
        ]
        if cookie_ready:
            api_command.extend(["-b", cookie_file.name])
        api_command.append(CWL_API_URL)
        response = subprocess.run(
            api_command, check=True, capture_output=True, text=True, timeout=20,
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

def parse_shanghai():
    """Shanghai Welfare Lottery official public history table."""
    content = html_text(SHANGHAI_URL)
    pattern = re.compile(r"(20\d{5})\s+(20\d{2}-\d{2}-\d{2})\s*[（(][一二三四五六日][）)]\s+([0-9]\s*[0-9]\s*[0-9])(?!\d)")
    result = {}
    for issue, date, number in pattern.findall(content):
        result[issue] = {"issue": issue, "num": re.sub(r"\s+", "", number), "date": date}
    if len(result) < 5:
        raise RuntimeError(f"Shanghai official table returned only {len(result)} parseable draws")
    return result

def read_json(path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default

def write_json(path, payload):
    Path(path).write_text(json.dumps(payload, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")

def normalize_records(records, now):
    out = {}
    for key, row in records.items():
        if not isinstance(row, dict): continue
        issue, number, date = (str(row.get(k, "")) for k in ("issue","num","date"))
        if re.fullmatch(r"20\d{5}", issue) and re.fullmatch(r"\d{3}", number) and re.fullmatch(r"20\d{2}-\d{2}-\d{2}", date) and date <= now.date().isoformat() and issue[:4] == date[:4]:
            out[issue] = {"issue":issue,"num":number,"date":date}
    return out

def next_period(previous, target):
    # A new year may reset its issue number to 001. Within a year no gaps permitted.
    return (target[:4] == previous[:4] and int(target) == int(previous)+1) or (int(target[:4]) == int(previous[:4])+1 and target.endswith("001"))

def latest_contiguous(rows, limit=HISTORY_LIMIT):
    kept=[]
    for row in rows:
        if kept and not next_period(row["issue"], kept[-1]["issue"]):
            break
        kept.append(row)
        if len(kept)==limit: break
    return kept

def daily_picks(rows):
    """Exact mirror of app.js rankDailyPicks; score is ranking only, not probability."""
    rows = rows[:100]
    weights = [0.5,0.3,0.2]
    wins=[rows[:10],rows[:30],rows]
    pos=[[Counter(int(r["num"][k]) for r in w) for k in range(3)] for w in wins]
    over=[Counter(int(d) for r in w for d in r["num"]) for w in wins]
    digit=lambda k,d: sum(weights[j]*pos[j][k][d]/len(wins[j]) for j in range(3))
    ranked=[]
    # Match JS operations to avoid unstable floating-point ties.
    for i in range(1000):
        s=f"{i:03d}"; ds=list(map(int,s))
        position=sum(digit(k,d) for k,d in enumerate(ds))/3
        overall=sum(0.65*over[1][d]/(3*len(wins[1]))+0.35*over[2][d]/(3*len(wins[2])) for d in ds)/3
        ranked.append((s,position*0.8+overall*0.2))
    return [s for s,_ in sorted(ranked,key=lambda x:(-round(x[1],12),x[0]))[:10]]

def update_recommendations(ordered, state, now):
    archive=read_json("recommendations.json",{"records":[]})
    records=archive.get("records",[])
    if not isinstance(records,list): records=[]
    by_issue={r["issue"]:r for r in ordered}
    for record in records:
        if not record.get("result"):
            possible=[r for r in ordered if next_period(record.get("baseIssue","0000000"),r["issue"])] if re.fullmatch(r"20\d{5}",str(record.get("baseIssue",""))) else []
            if possible:
                r=possible[-1]; record["result"]={"issue":r["issue"],"num":r["num"],"hit":r["num"] in record.get("picks",[])}
    latest=ordered[0]
    latest_date=datetime.strptime(latest["date"],"%Y-%m-%d").date()
    before_event=latest_date==now.date() or (latest_date==now.date()-timedelta(days=1) and now.time()<datetime.strptime("21:15","%H:%M").time())
    if state=="ok" and before_event and len(ordered)>=100 and not any(r.get("baseIssue")==latest["issue"] for r in records):
        records.insert(0,{"baseIssue":latest["issue"],"createdAt":now.isoformat(timespec="seconds"),"model":"daily-v41","picks":daily_picks(ordered),"result":None})
    write_json("recommendations.json",{"records":records[:1000]})

def refresh_simulation(now):
    from sync_simulations import refresh
    refresh(now)

def synchronize():
    now=datetime.now(timezone(timedelta(hours=8)))
    from sync_pl3 import refresh as refresh_pl3
    extra_pool=ThreadPoolExecutor(max_workers=2)
    extra_trials=extra_pool.submit(refresh_simulation,now)
    extra_pl3=extra_pool.submit(refresh_pl3,now)
    readers={"primary":parse_primary,"archive":parse_archive,"eastmoney":parse_eastmoney,"yiqicai":parse_yiqicai,"8200":parse_8200,"9011":parse_9011,"zhcw":parse_zhcw,"cwl_official":parse_cwl_official,"shanghai_official":parse_shanghai,"ydniu_fc3d":parse_ydniu_fc3d,"lecai_fc3d":parse_lecai_fc3d}
    source_labels={"primary":"terry2010公开历史镜像","archive":"19981独立档案","eastmoney":"东方财富网","yiqicai":"一起彩","8200":"8200历史档案","9011":"9011历史档案","zhcw":"中彩网接口","cwl_official":"中国福彩网官方接口","shanghai_official":"上海福彩官方历史公告","ydniu_fc3d":"一定牛正式开奖历史","lecai_fc3d":"乐彩网公开历史"}
    source_results={}; diagnostics={}
    with ThreadPoolExecutor(max_workers=len(readers)) as pool:
        futures={pool.submit(fn):name for name,fn in readers.items()}
        for future in as_completed(futures):
            name=futures[future]
            try:
                records=normalize_records(future.result(),now)
                if not records: raise RuntimeError("没有有效记录")
                source_results[name]=records
                diagnostics[name]={"status":"ok","recordsCount":len(records),"latestIssue":max(records)}
                print(f"{name}: {len(records)} valid; latest {max(records)}")
            except Exception as exc:
                diagnostics[name]={"status":"unavailable","recordsCount":0}
                print(f"WARNING: {name} unavailable: {exc}")
    saved=read_json("draws.json",{})
    prior=normalize_records({r["issue"]:r for r in saved.get("draws",[]) if isinstance(r,dict) and "issue" in r},now)
    by_issue={}
    for name,records in source_results.items():
        for issue,draw in records.items():
            by_issue.setdefault(issue,[]).append((name,draw))
    confirmed={};pending=[]
    for issue,entries in by_issue.items():
        variants={}
        for name,draw in entries:
            variants.setdefault((draw["num"],draw["date"]),[]).append(name)
        winners=[(key,names) for key,names in variants.items() if len(names)>=2]
        if len(winners)==1:
            (number,date),agreeing=winners[0]
            confirmed[issue]={"issue":issue,"num":number,"date":date}
        elif not winners or len(winners)>1:
            pending.append({"issue":issue,"candidates":[{"number":num,"date":date,"sources":names} for (num,date),names in variants.items()]})
    # A cached verified issue stays visible during source outages, but never counts as an independent vote.
    candidate=max(confirmed,default="")
    prior_latest=max(prior,default="")
    newest=max(candidate,prior_latest)
    next_check=now.replace(second=0,microsecond=0)+timedelta(minutes=5-now.minute%5)
    state="ok"
    if not newest:
        raise RuntimeError("No confirmed or previously verified history is available")
    merged=dict(prior)
    for issue,entries in by_issue.items():
        if issue>newest:continue
        if issue in confirmed:
            merged[issue]=confirmed[issue]
        elif issue not in merged and len({(r["num"],r["date"]) for _,r in entries})==1:
            merged[issue]=entries[0][1]
    ordered=latest_contiguous(sorted(merged.values(),key=lambda r:r["issue"],reverse=True))
    if len(ordered)<100 or (prior_latest and ordered[0]["issue"]<prior_latest):
        ordered=latest_contiguous(sorted(prior.values(),key=lambda r:r["issue"],reverse=True))
        state="sources_unavailable"
    if not ordered or len(ordered)<100:raise RuntimeError("No contiguous verified 100-draw history")
    verified=verified_recent(ordered,source_results,prior,saved)
    if len(verified)<5:
        if not prior: raise RuntimeError("Recent five records are not independently verified")
        # Do not promote uncertain recent issues; keep original persisted history if available.
        if prior:
            ordered=latest_contiguous(sorted(prior.values(),key=lambda r:r["issue"],reverse=True))
            verified=saved.get("verifiedLatest",[])
        state="sources_unavailable"
    latest=ordered[0]
    pending_newer=[p for p in pending if p["issue"]>latest["issue"]]
    if state=="ok":
        if pending_newer:state="waiting_for_confirmation"
        elif now.time()>=datetime.strptime("21:30","%H:%M").time() and latest["date"]<now.date().isoformat():state="waiting_for_today_draw"
    names=[source_labels[k] for k in sorted(source_results)]
    status={"checkedAt":now.isoformat(timespec="seconds"),"nextCheckAt":next_check.isoformat(timespec="seconds"),"latestIssue":latest["issue"],"latestConfirmedIssue":latest["issue"],"pendingIssue":max((p["issue"] for p in pending_newer),default=None),"pendingDraws":pending_newer,"status":state,"latestDrawDate":latest["date"],"latestNumber":latest["num"],"count":len(ordered),"verifiedLatestCount":len(verified),"schedule":"北京时间17:00模拟试机号与关注码同步；21:25后福彩3D及排列三正式开奖核验，目标21:40前刷新；后台每5分钟检查，网页每分钟读取，实际发布可能延迟。","sources":names,"officialSourceStatus":"ok" if "cwl_official" in source_results else "unavailable","officialRecordsCount":len(source_results.get("cwl_official",{})),"shanghaiSourceStatus":"ok" if "shanghai_official" in source_results else "unavailable","sourceDiagnostics":diagnostics,"officialArticleUrl":CWL_ARTICLE_URL,"officialApiUrl":CWL_API_URL}
    payload={**saved,"source":"多源历史数据（"+"、".join(names)+"）","officialSourceStatus":status["officialSourceStatus"],"officialRecordsCount":status["officialRecordsCount"],"shanghaiSourceStatus":status["shanghaiSourceStatus"],"sourceDiagnostics":diagnostics,"officialArticleUrl":CWL_ARTICLE_URL,"verification":"新增期至少两个实时来源一致；最近5期均保留双源核验记录（含未改变的既有已核验记录）；较早期可能为单源历史","verifiedLatest":verified,"pendingDraws":pending_newer,"count":len(ordered),"draws":ordered}
    # Generation timestamp should reflect actual history changes, not each successful poll.
    if saved.get("draws")!=ordered or not saved.get("updatedAt"):
        payload["updatedAt"]=now.isoformat(timespec="seconds")
    write_json("draws.json",payload);write_json("sync-status.json",status)
    update_recommendations(ordered,state,now)
    for extra in (extra_trials,extra_pl3):
        try:extra.result()
        except Exception as exc:print("Independent data sync failed:",exc,flush=True)
    extra_pool.shutdown()
    print(f"Published {len(ordered)} records; latest {latest['issue']} {latest['num']}; sync {state}")

if __name__=="__main__":
    synchronize()
