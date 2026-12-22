#!/usr/bin/env python3
"""Stream current-month Czech NIPEZ open data and retain active procurements.

The source is a large public JSON export. Parse it incrementally so the
workflow does not need to load the full dataset into memory.
"""
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path

import ijson
import requests

OUT = Path(os.environ.get("OUTPUT_FILE", "nipez.json"))
YEAR = int(os.environ.get("NIPEZ_YEAR", datetime.now(timezone.utc).year))
MONTH = int(os.environ.get("NIPEZ_MONTH", datetime.now(timezone.utc).month))
DATA_URL = (
    "https://isvz.nipez.cz/sites/default/files/content/opendata-rvz/"
    f"VZ-{YEAR}-{MONTH:02d}.json"
)
TIMEOUT = (30, 180)
HEADERS = {"User-Agent": "TenderRadar/1.0 (public open-data index)"}


def text(value):
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, list):
        return ", ".join(filter(None, (text(x) for x in value)))
    if isinstance(value, dict):
        for key in ("cs", "nazev", "name", "label", "text", "hodnota"):
            if key in value:
                found = text(value[key])
                if found:
                    return found
    return ""


def find_value(obj, keys):
    if isinstance(obj, dict):
        for key in keys:
            value = obj.get(key)
            if value not in (None, "", [], {}):
                found = text(value)
                if found:
                    return found
        for value in obj.values():
            found = find_value(value, keys)
            if found:
                return found
    elif isinstance(obj, list):
        for value in obj:
            found = find_value(value, keys)
            if found:
                return found
    return ""


def parse_datetime(value):
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except (TypeError, ValueError):
        return None


def active_deadlines(proc, now):
    if not isinstance(proc, dict):
        return []
    if proc.get("datum_ukonceni_zadavaciho_postupu"):
        return []
    result = proc.get("vysledek") or {}
    if isinstance(result, dict) and result.get("vysledek_ukonceni_zadavaciho_postupu"):
        return []
    if text(proc.get("stav")).lower() in {
        "dokončen/zadán", "ukončeno plnění smlouvy", "zrušen", "neúspěšný"
    }:
        return []
    deadlines = []
    for item in proc.get("lhuty") or []:
        kind = text(item.get("druh_lhuty")).lower()
        if "podání nabíd" not in kind and "podání žádosti o účast" not in kind:
            continue
        dt = parse_datetime(item.get("datum_a_cas_konce_lhuty"))
        if dt and dt > now:
            deadlines.append(dt)
    return deadlines


def extract_record(row, now):
    vz = row.get("verejna_zakazka") if isinstance(row, dict) else None
    if not isinstance(vz, dict):
        return None
    lots = vz.get("casti_verejne_zakazky") or []
    deadlines = []
    cpv = []
    locations = []
    for lot in lots:
        if not isinstance(lot, dict):
            continue
        proc = lot.get("zadavaci_postup_pro_cast") or {}
        deadlines.extend(active_deadlines(proc, now))
        predmet = lot.get("predmet") or {}
        code = text(predmet.get("hlavni_kod_CPV"))
        if code:
            cpv.append(code)
        for loc in predmet.get("mista_plneni") or []:
            if isinstance(loc, dict):
                place = text(loc.get("misto_plneni_jine")) or text(loc.get("nuts"))
                if place:
                    locations.append(place)
    if not deadlines:
        return None

    identifier = text(vz.get("identifikator_NIPEZ"))
    if not identifier:
        identifier = find_value(row, ("identifikator_NIPEZ",))
    title = text(vz.get("nazev_verejne_zakazky"))
    if not identifier or not title:
        return None

    value = vz.get("predpokladana_hodnota_bez_DPH_v_CZK")
    if value in (None, ""):
        value = find_value(vz, ("predpokladana_hodnota_casti_bez_DPH",))
    currency = "CZK" if value not in (None, "") else ""
    if value not in (None, ""):
        try:
            value = f"{float(value):,.0f} {currency}".replace(",", " ")
        except (TypeError, ValueError):
            value = f"{text(value)} {currency}".strip()
    else:
        value = ""

    buyer = ""
    for procedure in vz.get("zadavaci_postupy") or []:
        zadavatel = (procedure.get("zadavatel_zadavaciho_postupu") or {})
        for party in zadavatel.get("zadavatele") or []:
            subject = party.get("subjekt") or {}
            buyer = text(subject.get("nazev_subjektu"))
            if buyer:
                break
        if buyer:
            break
    if not buyer:
        buyer = "Zadavatel neuveden"
    kind = text(vz.get("druh_verejne_zakazky"))
    regime = text(vz.get("rezim_verejne_zakazky"))
    procedure = find_value(vz, ("druh_zadavaciho_postupu",))
    source_url = "https://isvz.nipez.cz/opendata/nova"
    profile = find_value(vz, ("odkaz_na_profil",))
    docs = find_value(vz, ("zadavaci_dokumentace_je_dostupna_na",))
    url = profile or docs or source_url
    if url and not re.match(r"^https?://", url, re.I):
        url = source_url

    return {
        "id": f"nipez-{identifier}",
        "opportunity_type": "public_tender",
        "target_audience": ["Firma / dodávateľ"],
        "title": title,
        "buyer": buyer,
        "country": "Česko",
        "published": (find_value(vz, ("datum_a_cas_uverejneni_ve_VVZ", "datum_a_cas_odeslani_k_uverejneni")) or text(vz.get("casova_znacka")))[:10],
        "deadline": min(deadlines).isoformat(),
        "value": value,
        "cpv": ", ".join(sorted(set(cpv))),
        "location": ", ".join(sorted(set(locations))),
        "url": url,
        "source": "NIPEZ Open Data",
        "source_reference": identifier,
        "verification": "source_record",
        "summary": " · ".join(filter(None, [
            kind, regime, procedure,
            "Aktívna lehota na podanie ponuky potvrdená v otvorených dátach NIPEZ."
        ])),
    }


def main():
    now = datetime.now(timezone.utc)
    print(f"Downloading monthly NIPEZ open data: {DATA_URL}", flush=True)
    response = requests.get(DATA_URL, headers=HEADERS, stream=True, timeout=TIMEOUT)
    response.raise_for_status()
    response.raw.decode_content = True

    records = {}
    scanned = 0
    for row in ijson.items(response.raw, "data.item"):
        scanned += 1
        record = extract_record(row, now)
        if record:
            records[record["id"]] = record
        if scanned % 10000 == 0:
            print(f"Scanned {scanned:,} records; active procurements: {len(records):,}", flush=True)
    response.close()

    output = sorted(records.values(), key=lambda x: x.get("published", ""), reverse=True)
    if scanned == 0:
        raise RuntimeError("NIPEZ export contained no records; refusing to overwrite the feed.")
    OUT.write_text(json.dumps({
        "generated_at": now.isoformat(),
        "source": "NIPEZ Open Data",
        "source_url": DATA_URL,
        "period": f"{YEAR}-{MONTH:02d}",
        "scanned": scanned,
        "count": len(output),
        "opportunities": output,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(output):,} active NIPEZ procurements from {scanned:,} source records.", flush=True)


if __name__ == "__main__":
    main()
