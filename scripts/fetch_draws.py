import json
import re
from datetime import datetime, timezone
from pathlib import Path

import requests
from bs4 import BeautifulSoup

URL = "https://www.swlc.net.cn/lottery/3d.html?limit=100&view=previous"
response = requests.get(URL, timeout=30, headers={"User-Agent": "Mozilla/5.0 FC3D-Web/1.0"})
response.raise_for_status()
soup = BeautifulSoup(response.text, "html.parser")

draws = {}
for table in soup.find_all("table"):
    for row in table.find_all("tr"):
        cells = [cell.get_text(" ", strip=True) for cell in row.find_all(["td", "th"])]
        if len(cells) < 3:
            continue
        issue_match = re.search(r"^\d{7,8}$", cells[0])
        number_match = re.search(r"(?<!\d)(\d)\s*(\d)\s*(\d)(?!\d)", cells[2])
        if issue_match and number_match:
            issue = cells[0]
            number = "".join(number_match.groups())
            draws[issue] = {"issue": issue, "num": number, "date": cells[1]}

ordered = sorted(draws.values(), key=lambda item: item["issue"], reverse=True)[:100]
if len(ordered) < 20:
    raise RuntimeError(f"Official page yielded only {len(ordered)} valid draws; refusing to publish incomplete data.")

payload = {
    "source": "上海市福利彩票发行中心",
    "sourceUrl": URL,
    "updatedAt": datetime.now(timezone.utc).isoformat(),
    "count": len(ordered),
    "draws": ordered,
}
Path("draws.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Validated {len(ordered)} official draws; latest={ordered[0]}")
