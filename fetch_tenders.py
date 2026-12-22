#!/usr/bin/env python3
"""Fetch HVAC-related published notices from the public TED Search API."""
import json, os, re, sys, time
from datetime import datetime, timezone
from pathlib import Path
import requests

API = "https://api.ted.europa.eu/v3/notices/search"
OUT = Path(os.environ.get("OUTPUT_FILE", "docs/tenders.json"))
COUNTRIES = {"SVK": "Slovensko", "CZE": "Česko", "POL": "Poľsko"}
CPVS = ["45331000", "45331200", "45331220", "42512000", "42512200", "39717200"]
FIELDS = [
    "publication-number", "notice-type", "title-proc", "buyer-name",
    "buyer-country", "classification-cpv", "publication-date",
    "deadline-receipt-tender-date-lot", "estimated-value-proc",
    "estimated-value-cur-proc", "place-of-performance"
]

def first_text(value):
    if value is None: return ""
    if isinstance(value, str): return value
    if isinstance(value, (int, float)): return str(value)
    if isinstance(value, list):
        return next((first_text(x) for x in value if first_text(x)), "")
    if isinstance(value, dict):
        for lang in ("slk", "ces", "pol", "eng", "en"):
            if lang in value:
                result = first_text(value[lang])
                if result: return result
        for v in value.values():
            result = first_text(v)
            if result: return result
    return ""

def scalar(value):
    if isinstance(value, list): return first_text(value)
    if isinstance(value, dict): return first_text(value)
    return "" if value is None else str(value)

def build_query():
    cpv = " OR ".join(f"classification-cpv={c}" for c in CPVS)
    countries = " OR ".join(f"buyer-country={c}" for c in COUNTRIES)
    return f"({cpv}) AND ({countries}) AND publication-date>=today(-45) SORT BY publication-date DESC"

def main():
    query = build_query()
    payload = {"query": query, "fields": FIELDS, "limit": 100, "paginationMode": "ITERATION", "scope": "ACTIVE"}
    all_rows, token = [], None
    for _ in range(10):  # cap one run at 1,000 notices
        if token: payload["iterationNextToken"] = token
        response = requests.post(API, json=payload, timeout=60, headers={"Content-Type":"application/json"})
        response.raise_for_status()
        data = response.json()
        notices = data.get("notices", [])
        for n in notices:
            buyer_country = scalar(n.get("buyer-country"))
            if buyer_country not in COUNTRIES: continue
            pub = scalar(n.get("publication-number"))
            cpv_values = n.get("classification-cpv", [])
            cpv = ", ".join(str(x) for x in cpv_values) if isinstance(cpv_values, list) else scalar(cpv_values)
            title = first_text(n.get("title-proc")) or first_text(n.get("notice-title"))
            buyer = first_text(n.get("buyer-name"))
            pubdate = scalar(n.get("publication-date"))[:10]
            deadline = first_text(n.get("deadline-receipt-tender-date-lot"))
            val = scalar(n.get("estimated-value-proc"))
            currency = scalar(n.get("estimated-value-cur-proc"))
            url = f"https://ted.europa.eu/en/notice/-/detail/{pub}" if pub else "https://ted.europa.eu/"
            all_rows.append({
                "id": pub, "title": title, "buyer": buyer,
                "country": COUNTRIES[buyer_country], "published": pubdate,
                "deadline": deadline, "value": (val + (" " + currency if currency else "")).strip(),
                "cpv": cpv, "url": url,
                "summary": "Automaticky získané oznámenie TED. Overte predmet, lehotu a dokumentáciu v pôvodnom zdroji."
            })
        token = data.get("iterationNextToken")
        if not token or not notices: break
    # deduplicate and sort
    unique = {x["id"]: x for x in all_rows if x["id"]}
    rows = sorted(unique.values(), key=lambda x: x["published"], reverse=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "TED Search API",
        "query": query,
        "count": len(rows),
        "tenders": rows
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(rows)} notices to {OUT}")

if __name__ == "__main__":
    main()
