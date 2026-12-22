#!/usr/bin/env python3
"""Import Czech Labour Office vacancies from official MPSV open data."""
import gzip
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path

import requests

BASE = "https://data.mpsv.cz/od/soubory"
DATA_URL = f"{BASE}/volna-mista/volna-mista.json.gz"
OUT = Path(os.environ.get("OUTPUT_FILE", "jobs.json"))
TIMEOUT = 120
HEADERS = {"User-Agent": "TenderRadar/1.0 (public open-data aggregator)"}


def fetch_json(url, session):
    response = session.get(url, timeout=TIMEOUT)
    response.raise_for_status()
    content = response.content
    # The server may transparently decompress .gz resources based on
    # Accept-Encoding. Detect gzip magic bytes instead of trusting the URL.
    if content[:2] == bytes((31, 139)):
        content = gzip.decompress(content)
    return json.loads(content.decode("utf-8-sig"))


def flatten_text(value):
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, list):
        return ", ".join(filter(None, (flatten_text(v) for v in value)))
    if isinstance(value, dict):
        for key in ("cs", "nazev", "name", "label", "hodnota", "text"):
            if key in value:
                text = flatten_text(value[key])
                if text:
                    return text
        return ""
    return ""


def load_lookup(session, filename):
    url = f"{BASE}/ciselniky/{filename}.json"
    try:
        payload = fetch_json(url, session)
    except (requests.RequestException, ValueError, OSError):
        return {}
    rows = payload if isinstance(payload, list) else payload.get("polozky", payload.get("items", []))
    lookup = {}
    for row in rows if isinstance(rows, list) else []:
        if not isinstance(row, dict):
            continue
        key = str(row.get("id", row.get("kod", "")))
        label = flatten_text(row)
        if key and label:
            lookup[key] = label
    return lookup


def lookup_labels(ids, lookup):
    labels = []
    for item in ids or []:
        key = str(item.get("id", "")) if isinstance(item, dict) else str(item)
        if key in lookup:
            labels.append(lookup[key])
    return labels


def address_text(item):
    place = item.get("mistoVykonuPrace") or {}
    text = flatten_text(place.get("adresaText"))
    if text:
        return text
    workplaces = place.get("pracoviste") or []
    for workplace in workplaces:
        address = workplace.get("adresa") or {}
        parts = []
        street = (address.get("ulice") or {}).get("nazev")
        if street:
            parts.append(street)
        number = address.get("cisloDomovni")
        if number:
            parts.append(str(number))
        postcode = address.get("psc")
        if postcode:
            parts.append(str(postcode))
        # Avoid publishing personal contact fields from the source.
        if parts:
            return ", ".join(parts)
    return ""


def classify_relationship(labels, description):
    combined = " ".join(labels + [description]).lower()
    if any(term in combined for term in ("dpp", "dpč", "dohoda o provedení práce",
                                          "dohoda o pracovní činnosti", "brigád")):
        return "brigade"
    return "job"


def main():
    with requests.Session() as session:
        session.headers.update(HEADERS)
        payload = fetch_json(DATA_URL, session)
        rows = payload.get("polozky", []) if isinstance(payload, dict) else payload
        if not isinstance(rows, list):
            raise ValueError("Unexpected MPSV dataset shape: expected 'polozky' array")

        relations = load_lookup(session, "pracovnepravni-vztahy")
        wage_types = load_lookup(session, "typy-mzdy")
        municipalities = load_lookup(session, "obce")
        suitability_lookup = load_lookup(session, "vhodnosti-pro-typ-zamestnance")

        output = []
        seen = set()
        for item in rows:
            if not isinstance(item, dict):
                continue
            portal_id = item.get("portalId")
            reference = str(item.get("referencniCislo") or portal_id or "").strip()
            if not reference or reference in seen:
                continue
            seen.add(reference)

            # The official export contains only vacancies approved for publication
            # and whose publication period has not expired.
            expiry = item.get("expirace")
            if expiry:
                try:
                    if datetime.fromisoformat(expiry[:10]).date() < datetime.now(timezone.utc).date():
                        continue
                except ValueError:
                    pass

            profession = flatten_text(item.get("pozadovanaProfese"))
            if not profession:
                continue
            employer_data = item.get("zamestnavatel") or {}
            employer = flatten_text(employer_data.get("nazev") if isinstance(employer_data, dict) else employer_data)
            description = flatten_text(item.get("upresnujiciInformace"))
            relation_ids = item.get("pracovnePravniVztahy") or []
            relation_labels = lookup_labels(relation_ids, relations)
            opportunity_type = classify_relationship(relation_labels, description)
            suitable_for = lookup_labels(item.get("vhodnostiPracovnihoMista") or [], suitability_lookup)

            wage_from = item.get("mesicniMzdaOd")
            wage_to = item.get("mesicniMzdaDo")
            wage_type_id = (item.get("typMzdy") or {}).get("id")
            wage_label = wage_types.get(str(wage_type_id), "")
            wage_unit = wage_label or "Kč"
            compensation = ""
            if wage_from is not None or wage_to is not None:
                if wage_from is not None and wage_to is not None:
                    compensation = f"{wage_from}–{wage_to} {wage_unit}"
                elif wage_from is not None:
                    compensation = f"od {wage_from} {wage_unit}"
                else:
                    compensation = f"do {wage_to} {wage_unit}"

            place = item.get("mistoVykonuPrace") or {}
            municipality = ""
            municipality_ref = place.get("obec") or {}
            if isinstance(municipality_ref, dict):
                municipality = municipalities.get(str(municipality_ref.get("id", "")), "")
            location = municipality or address_text(item)
            employer_url = (item.get("urlAdresa") or "").strip()
            # MPSV schema defines urlAdresa as the employer website, not a
            # stable vacancy-detail URL. Do not fabricate a record URL.
            url = "https://up.gov.cz/volna-mista-v-cr"

            published = (item.get("datumVlozeni") or "")[:10]
            updated = (item.get("datumZmeny") or "")[:10]
            summary_parts = []
            if description:
                summary_parts.append(description[:1200])
            if relation_labels:
                summary_parts.append("Forma vzťahu: " + ", ".join(relation_labels))
            hours = item.get("pocetHodinTydne")
            if hours:
                summary_parts.append(f"Pracovný čas: {hours} hodín týždenne")
            output.append({
                "id": f"mpsv-{reference}",
                "opportunity_type": opportunity_type,
                "title": profession,
                "buyer": employer or "Zamestnávateľ neuvedený",
                "country": "Česko",
                "location": location,
                "published": published,
                "updated": updated,
                "deadline": expiry or "",
                "compensation": compensation,
                "url": url,
                "employer_url": employer_url,
                "source": "MPSV / Úřad práce ČR",
                "source_reference": reference,
                "verification": "source_record",
                "summary": " · ".join(summary_parts) or "Pracovná ponuka z oficiálnej evidencie Úřadu práce ČR.",
                "target_audience": ["Brigádnik"] if opportunity_type == "brigade" else ["Zamestnanec"],
                "suitable_for": suitable_for,
                "employment_relationships": relation_labels,
                "available_positions": item.get("pocetMist"),
                "weekly_hours": hours,
                "currency": "CZK" if compensation else "",
            })

    output.sort(key=lambda row: row.get("published", ""), reverse=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "MPSV / Úřad práce ČR open data",
        "source_url": DATA_URL,
        "count": len(output),
        "opportunities": output,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(output)} Czech job vacancies to {OUT}")


if __name__ == "__main__":
    main()
