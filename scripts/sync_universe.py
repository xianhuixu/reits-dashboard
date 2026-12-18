#!/usr/bin/env python3
"""从交易所官方名单同步已上市 REITs 到 universe.json。

数据源（均为交易所一手）：
- 上交所：https://www.sse.com.cn/js/common/ssesuggestreitsdata.js （搜索建议数据，每日更新）
- 深交所：https://www.szse.cn/api/report/ShowReport/data?CATALOGID=reits_fund_list （基金列表报表）

新上市的基金按名称关键词推断板块/产权属性/策略，并打印出来供人工校对；
已存在条目保持原样（人工调整过的分类不会被覆盖）。
"""
from __future__ import annotations

import json
import re
import ssl
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UNIVERSE = ROOT / "universe.json"
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36"}

# 板块推断规则（按优先级匹配）；right/strategy 沿用同类既有口径
RULES = [
    (r"数据中心", ("数据中心", "产权", "扩张型")),
    (r"租赁住房|安居|宁巢|有巢", ("保租房", "产权", "防御型")),
    (r"商业|吾悦|安石|锦江|陆家嘴|凯德|保利|国资公司", ("商业不动产", "产权", "周期型")),
    (r"仓储|物流|菜鸟", ("仓储物流", "产权", "周期型")),
    (r"产业园|科创|高科", ("产业园", "产权", "周期型")),
    (r"供热|水务|水利|污水|垃圾|生物质", ("市政环保", "经营权", "防御型")),
    (r"新能源|光伏|风电|燃煤发电|清洁能源|水电", ("能源", "经营权", "防御型")),
    (r"高速|路桥|港口|交控|公路", ("高速公路", "经营权", "周期型")),
    (r"消费|奥莱|购物中心|农贸市场|万象", ("消费", "产权", "周期型")),
]


def _get(url: str, referer: str = "") -> str:
    headers = dict(UA)
    if referer:
        headers["Referer"] = referer
    ctx = ssl._create_unverified_context()  # noqa: SLF001
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30, context=ctx) as resp:
        return resp.read().decode("utf-8", "ignore")


def fetch_sse() -> list[dict]:
    """上交所已上市 REITs（官方搜索建议数据）。"""
    text = _get("https://www.sse.com.cn/js/common/ssesuggestreitsdata.js")
    rows = re.findall(r'val:"(\d+)",val2:"([^"]*)",val3:"([^"]*)"', text)
    return [{"code": f"{c}.SH", "name": n3} for c, _n2, n3 in rows]


def fetch_szse() -> list[dict]:
    """深交所已上市 REITs（官方基金列表报表，分页）。"""
    out = []
    page = 1
    while True:
        url = ("https://www.szse.cn/api/report/ShowReport/data?SHOWTYPE=JSON"
               f"&CATALOGID=reits_fund_list&TABKEY=tab1&PAGENO={page}&random=0.42")
        tabs = json.loads(_get(url, referer="https://reits.szse.cn/market/list/"))
        done = True
        for tab in tabs:
            data = tab.get("data") or []
            for r in data:
                name = re.sub(r"<[^>]+>", "", r.get("jjjcurl") or "")
                out.append({"code": f"{r['sys_key']}.SZ", "name": name})
            meta = tab.get("metadata") or {}
            if page < int(meta.get("pagecount") or 1):
                done = False
        if done:
            break
        page += 1
    return out


def classify(name: str) -> tuple[str, str, str]:
    for pattern, triple in RULES:
        if re.search(pattern, name):
            return triple
    return ("产业园", "产权", "周期型")  # 兜底，需人工校对


def main() -> None:
    universe = json.loads(UNIVERSE.read_text(encoding="utf-8"))
    have = {u["code"] for u in universe}
    official = fetch_sse() + fetch_szse()
    added = []
    for item in official:
        if item["code"] in have:
            continue
        sector, right, strategy = classify(item["name"])
        entry = {**item, "sector": sector, "right": right, "strategy": strategy}
        universe.append(entry)
        added.append(entry)
    universe.sort(key=lambda x: x["code"])
    UNIVERSE.write_text(json.dumps(universe, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[universe] 交易所官方名单 {len(official)} 只；本地原有 {len(have)} 只，新增 {len(added)} 只，合计 {len(universe)} 只")
    for a in added:
        print("  +", json.dumps(a, ensure_ascii=False))
    stale = sorted(have - {o["code"] for o in official})
    if stale:
        print("[warn] 本地有而交易所名单没有的代码（可能已更名或退市，请人工核查）:", stale)


if __name__ == "__main__":
    main()
