#!/usr/bin/env python3
"""Import Polish national BZP notices from the official e-Zamowienia read API."""
import json
import os
import re
import time
import unicodedata
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import requests

API = "https://ezamowienia.gov.pl/mo-board/api/v1/notice"
OUT = Path(os.environ.get("OUTPUT_FILE", "tenders.json"))
USER_AGENT = "TenderRadarCEE/1.0 (public procurement data aggregator)"
NOTICE_TYPES = ("ContractNotice", "SmallContractNotice", "AgreementIntentionNotice")
PAGE_SIZE = 100
MAX_REQUESTS_PER_RUN = 24
REQUEST_INTERVAL_SECONDS = 2.1
LOOKBACK_DAYS = 45


def text(value):
    if value is None:
        return ""
    if isinstance(value, (str, int, float)):
        return str(value).strip()
    if isinstance(value, list):
        return next((text(x) for x in value if text(x)), "")
    if isinstance(value, dict):
        for key in ("value", "name", "text", "label", "pl", "en"):
            if key in value and text(value[key]):
                return text(value[key])
    return ""


def first(record, *keys):
    for key in keys:
        value = text(record.get(key))
        if value:
            return value
    return ""


def records_from(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("content", "items", "notices", "data", "results"):
            value = payload.get(key)
            if isinstance(value, list):
                return value
    return []


def normalize(notice):
    number = first(notice, "noticeNumber", "bzpNumber", "publicationNumber", "id")
    tender_id = first(notice, "tenderId", "ocid")
    title = first(notice, "orderObject", "noticeTitle", "title", "name")
    buyer = first(notice, "organizationName", "buyerName", "orderingPartyName")
    published = first(notice, "publicationDate", "publishedDate", "publication-date")[:10]
    deadline = first(notice, "submittingOffersDate", "offerSubmissionDeadline", "submissionDeadline")[:10]
    cpv = first(notice, "cpvCode", "mainCpvCode", "classificationCpv")
    amount = first(notice, "tenderAmount", "estimatedValue", "estimatedContractValue")
    currency = first(notice, "currency", "currencyCode")
    kind = first(notice, "noticeType", "type") or "BZP"
    raw_url = first(notice, "noticeUrl", "url", "href")
    if raw_url.startswith("/"):
        raw_url = "https://ezamowienia.gov.pl" + raw_url
    if not raw_url and tender_id:
        raw_url = "https://ezamowienia.gov.pl/mp-client/search/list/" + tender_id
    if not raw_url:
        raw_url = "https://ezamowienia.gov.pl/mo-client-board/bzp/lista-ogloszen/"
    identifier = "PL-BZP-" + (number or tender_id or str(abs(hash(json.dumps(notice, sort_keys=True)))))
    return {
        "id": identifier,
        "opportunity_type": "public_tender",
        "title": title or "Poľské oznámenie BZP",
        "buyer": buyer,
        "country": "Poľsko",
        "published": published,
        "deadline": deadline,
        "value": (amount + (" " + currency if currency else "")).strip(),
        "cpv": cpv,
        "url": raw_url,
        "source": "BZP",
        "source_notice_type": kind,
        "verification": "source_record",
        "source_reference": number,
        "summary": "Národné oznámenie z poľského Biuletyn Zamówień Publicznych. Podmienky a prílohy overte v pôvodnom oznámení.",
    }


def stable_key(row):
    def norm(value):
        value = unicodedata.normalize("NFKD", str(value or "").lower())
        return re.sub(r"[^a-z0-9]+", "", value)
    return (row.get("country"), norm(row.get("title")), norm(row.get("buyer")), row.get("published"))


def fetch_type(session, notice_type, date_from, date_to, page_number):
    params = {
        "NoticeType": notice_type,
        "PublicationDateFrom": date_from.isoformat(),
        "PublicationDateTo": date_to.isoformat(),
        "PageSize": PAGE_SIZE,
        "PageNumber": page_number,
    }
    response = session.get(API, params=params, timeout=60)
    if response.status_code == 403:
        raise RuntimeError("BZP API returned HTTP 403 (rate limit or access policy).")
    response.raise_for_status()
    payload = response.json()
    rows = records_from(payload)
    if not rows and isinstance(payload, dict) and any(k in payload for k in ("error", "message", "errors")):
        raise RuntimeError("BZP API returned an error payload: " + json.dumps(payload, ensure_ascii=False)[:500])
    return rows


def main():
    if OUT.exists():
        data = json.loads(OUT.read_text(encoding="utf-8"))
    else:
        data = {"tenders": []}
    existing = data.get("tenders", [])
    session = requests.Session()
    session.headers.update({
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
    })
    today = date.today()
    date_from = today - timedelta(days=LOOKBACK_DAYS)
    imported = []
    request_count = 0
    pages_fetched = 0
    for notice_type in NOTICE_TYPES:
        page_number = 1
        while request_count < MAX_REQUESTS_PER_RUN:
            if request_count:
                time.sleep(REQUEST_INTERVAL_SECONDS)  # stay below the official 30 requests/minute/IP limit
            notices = fetch_type(session, notice_type, date_from, today, page_number)
            request_count += 1
            pages_fetched += 1
            imported.extend(normalize(n) for n in notices if isinstance(n, dict))
            if len(notices) < PAGE_SIZE:
                break
            page_number += 1
        if request_count >= MAX_REQUESTS_PER_RUN:
            print("BZP: request safety cap reached; additional pages will be collected on the next scheduled run.")

    # Keep one copy of identical notices, preferring the record with a stable source ID.
    by_id = {row.get("id"): row for row in existing if row.get("id")}
    for row in imported:
        if row.get("id"):
            by_id[row["id"]] = row
    rows = list(by_id.values())
    deduped = {}
    for row in rows:
        key = stable_key(row)
        current = deduped.get(key)
        if current is None or (current.get("source") != "TED" and row.get("source") == "TED"):
            deduped[key] = row
    rows = sorted(deduped.values(), key=lambda row: row.get("published", ""), reverse=True)

    data["generated_at"] = datetime.now(timezone.utc).isoformat()
    data["tenders"] = rows
    data["count"] = len(rows)
    data["sources"] = ["TED", "BZP"]
    data["coverage"] = (
        "Active TED notices for buyer countries SK/CZ/PL plus Polish national BZP notices "
        "for the last 45 days. BZP importer requests ContractNotice, SmallContractNotice "
        "and AgreementIntentionNotice. Pagination uses PageNumber with PageSize=100; each run is capped at "
        f"{MAX_REQUESTS_PER_RUN} requests to respect the official rate limit."
    )
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"BZP: fetched {len(imported)} Polish notices across {pages_fetched} pages and {request_count} requests; combined feed contains {len(rows)} unique records.")


if __name__ == "__main__":
    main()
