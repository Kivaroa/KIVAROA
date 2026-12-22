#!/usr/bin/env python3
"""Fetch active public procurement notices from TED for Slovakia and Czechia."""
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

API = "https://api.ted.europa.eu/v3/notices/search"
OUT = Path(os.environ.get("OUTPUT_FILE", "tenders.json"))
COUNTRIES = {"SVK": "Slovensko", "CZE": "Česko"}
FIELDS = [
    "publication-number", "notice-type", "title-proc", "buyer-name",
    "buyer-country", "classification-cpv", "publication-date",
    "deadline-receipt-tender-date-lot", "estimated-value-proc",
    "estimated-value-cur-proc", "place-of-performance"
]


def first_text(value):
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, list):
        return next((first_text(x) for x in value if first_text(x)), "")
    if isinstance(value, dict):
        for lang in ("slk", "ces", "eng", "en"):
            if lang in value:
                result = first_text(value[lang])
                if result:
                    return result
        for item in value.values():
            result = first_text(item)
            if result:
                return result
    return ""


def scalar(value):
    if isinstance(value, (list, dict)):
        return first_text(value)
    return "" if value is None else str(value)


def build_query():
    countries = " OR ".join(f"buyer-country={code}" for code in COUNTRIES)
    return f"({countries}) AND publication-date>=today(-45) SORT BY publication-date DESC"


def main():
    query = build_query()
    payload = {
        "query": query,
        "fields": FIELDS,
        "limit": 100,
        "paginationMode": "ITERATION",
        "scope": "ACTIVE",
    }
    all_rows = []
    token = None
    for _ in range(10):
        if token:
            payload["iterationNextToken"] = token
        # TED may temporarily rate-limit requests. Retry 429 and transient
        # server errors, respecting Retry-After when the API provides it.
        for attempt in range(6):
            response = requests.post(
                API, json=payload, timeout=60,
                headers={"Content-Type": "application/json"},
            )
            if response.status_code not in (429, 500, 502, 503, 504):
                response.raise_for_status()
                break
            if attempt == 5:
                response.raise_for_status()
            retry_after = response.headers.get("Retry-After")
            try:
                delay = min(max(float(retry_after), 1), 120) if retry_after else min(5 * (2 ** attempt), 120)
            except ValueError:
                delay = min(5 * (2 ** attempt), 120)
            print(f"TED returned HTTP {response.status_code}; retrying in {delay:.0f}s ({attempt + 1}/6)")
            time.sleep(delay)
        data = response.json()
        notices = data.get("notices", [])
        for notice in notices:
            country_code = scalar(notice.get("buyer-country"))
            if country_code not in COUNTRIES:
                continue
            publication_number = scalar(notice.get("publication-number"))
            cpv_values = notice.get("classification-cpv", [])
            cpv = ", ".join(str(x) for x in cpv_values) if isinstance(cpv_values, list) else scalar(cpv_values)
            title = first_text(notice.get("title-proc")) or first_text(notice.get("notice-title"))
            publication_date = scalar(notice.get("publication-date"))[:10]
            value = scalar(notice.get("estimated-value-proc"))
            currency = scalar(notice.get("estimated-value-cur-proc"))
            url = (
                f"https://ted.europa.eu/en/notice/-/detail/{publication_number}"
                if publication_number else "https://ted.europa.eu/"
            )
            all_rows.append({
                "id": publication_number,
                "opportunity_type": "public_tender",
                "target_audience": ["Firma / dodávateľ"],
                "title": title,
                "buyer": first_text(notice.get("buyer-name")),
                "country": COUNTRIES[country_code],
                "published": publication_date,
                "deadline": first_text(notice.get("deadline-receipt-tender-date-lot")),
                "value": (value + (" " + currency if currency else "")).strip(),
                "cpv": cpv,
                "url": url,
                "source": "TED",
                "verification": "source_record",
                "summary": "Verejné oznámenie z TED. Pred podaním ponuky overte podmienky a lehotu v pôvodnom zdroji.",
            })
        token = data.get("iterationNextToken")
        if not token or not notices:
            break

    unique = {row["id"]: row for row in all_rows if row["id"]}
    rows = sorted(unique.values(), key=lambda row: row["published"], reverse=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "TED Search API",
        "coverage": "Active public procurement notices, last 45 days, buyer countries SK/CZ; maximum 1,000 records per run.",
        "query": query,
        "count": len(rows),
        "tenders": rows,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(rows)} public notices to {OUT}")


if __name__ == "__main__":
    main()
