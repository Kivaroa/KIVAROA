#!/usr/bin/env python3
"""Diagnostic probe for the official Slovak Open Data SPARQL catalogue.

This deliberately inspects one current Vestnik JSON distribution before a
production importer is written. It does not publish or overwrite any feed.
"""
import json
import re
import sys
from urllib.parse import urlparse

import requests

ENDPOINT = "https://data.slovensko.sk/api/sparql"
QUERY = """
PREFIX dct: <http://purl.org/dc/terms/>
PREFIX dcat: <http://www.w3.org/ns/dcat#>
PREFIX dcterms: <http://purl.org/dc/terms/>
SELECT DISTINCT ?dataset ?title ?issued ?modified ?distribution ?downloadURL ?license
WHERE {
  ?dataset a dcat:Dataset ;
           dct:title ?title ;
           dcat:distribution ?distribution .
  OPTIONAL { ?dataset dct:issued ?issued . }
  OPTIONAL { ?dataset dct:modified ?modified . }
  OPTIONAL { ?distribution dcat:downloadURL ?downloadURL . }
  OPTIONAL { ?distribution dct:license ?license . }
  FILTER(CONTAINS(LCASE(STR(?title)), "vestník"))
}
ORDER BY DESC(?issued)
LIMIT 30
"""
HEADERS = {
    "Accept": "application/sparql-results+json, application/json;q=0.9",
    "User-Agent": "TenderRadar/1.0 (open-data integration validation)",
}


def main():
    response = requests.get(ENDPOINT, params={"query": QUERY}, headers=HEADERS, timeout=90)
    response.raise_for_status()
    payload = response.json()
    bindings = payload.get("results", {}).get("bindings", [])
    if not bindings:
        raise RuntimeError("SPARQL returned zero Vestnik distributions; inspect endpoint/schema.")

    rows = []
    for item in bindings:
        row = {key: value.get("value", "") for key, value in item.items()}
        rows.append(row)
    print("SPARQL_ROWS=" + str(len(rows)))
    for row in rows[:12]:
        print("CATALOG_ROW=" + json.dumps(row, ensure_ascii=False))

    candidate = next((r for r in rows if r.get("downloadURL", "").startswith("http")), None)
    if not candidate:
        raise RuntimeError("No direct downloadURL found in Vestnik distributions.")
    url = candidate["downloadURL"]
    parsed = urlparse(url)
    if parsed.scheme != "https":
        raise RuntimeError("Refusing non-HTTPS download URL: " + url)

    print("SAMPLE_DOWNLOAD_URL=" + url)
    sample = requests.get(url, headers={"User-Agent": HEADERS["User-Agent"]}, timeout=(30, 180))
    sample.raise_for_status()
    content_type = sample.headers.get("Content-Type", "")
    print("SAMPLE_HTTP_STATUS=" + str(sample.status_code))
    print("SAMPLE_CONTENT_TYPE=" + content_type)
    print("SAMPLE_BYTES=" + str(len(sample.content)))
    try:
        data = sample.json()
    except ValueError:
        print("SAMPLE_PREFIX=" + sample.text[:2000].replace("\n", " "))
        raise RuntimeError("Vestnik distribution did not return JSON despite catalogue metadata.")

    if isinstance(data, dict):
        print("JSON_ROOT_KEYS=" + json.dumps(list(data.keys())[:100], ensure_ascii=False))
        for key, value in data.items():
            if isinstance(value, list) and value:
                print("JSON_ARRAY=" + key + " length=" + str(len(value)))
                for index, item in enumerate(value[:3]):
                    raw = item.get("itemData") if isinstance(item, dict) else None
                    if isinstance(raw, str):
                        try:
                            parsed = json.loads(raw)
                        except ValueError:
                            parsed = {}
                    else:
                        parsed = raw if isinstance(raw, dict) else {}
                    leaves = []
                    def walk(node):
                        if isinstance(node, dict):
                            node_key = node.get("key")
                            node_value = node.get("value")
                            if node_key and node_value not in (None, "", [], {}):
                                leaves.append((str(node_key), str(node_value)[:240]))
                            for child in node.get("components", []) or []:
                                walk(child)
                        elif isinstance(node, list):
                            for child in node:
                                walk(child)
                    walk(parsed)
                    print("NOTICE_SAMPLE_" + str(index + 1) + "_ID=" + str(parsed.get("id", "")))
                    print("NOTICE_SAMPLE_" + str(index + 1) + "_FIELDS=" + json.dumps(
                        [(k, v) for k, v in leaves if any(term in k.lower() for term in
                         ("bt-00", "bt-01", "bt-02", "bt-03", "bt-05", "bt-13", "bt-14",
                          "bt-16", "bt-17", "bt-18", "bt-21", "bt-23", "bt-24",
                          "bt-25", "bt-27", "bt-29", "bt-31", "bt-32", "bt-33",
                          "bt-34", "bt-36", "bt-37", "bt-38", "bt-501", "bt-513",
                          "opt-"))][:100], ensure_ascii=False))
                break
        else:
            print("JSON_SAMPLE=" + json.dumps(data, ensure_ascii=False)[:10000])
    elif isinstance(data, list):
        print("JSON_ROOT_ARRAY_LENGTH=" + str(len(data)))
        if data:
            print("JSON_FIRST_ITEM=" + json.dumps(data[0], ensure_ascii=False)[:10000])
    else:
        print("JSON_ROOT_TYPE=" + type(data).__name__)
        print("JSON_SAMPLE=" + json.dumps(data, ensure_ascii=False)[:10000])


if __name__ == "__main__":
    main()

