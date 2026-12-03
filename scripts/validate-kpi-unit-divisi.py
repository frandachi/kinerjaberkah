#!/usr/bin/env python3
"""Validasi KPI Unit Divisi vs file Excel, laporan selisih, dan payload sync."""
from __future__ import annotations

import json
import math
import re
from collections import defaultdict
from copy import deepcopy
from datetime import datetime
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

ROOT = Path(__file__).resolve().parents[1]
EXCEL = ROOT / "KPI - Validasi Nilai Unit Divisi.xlsx"
DB_JSON = ROOT / "docs" / "kpi_unit_divisi_db.json"
OUT_XLSX = ROOT / "docs" / f"Laporan_Selisih_KPI_Unit_Divisi_{datetime.now():%Y%m%d_%H%M}.xlsx"
OUT_JSON = ROOT / "docs" / "kpi_unit_divisi_sync_payload.json"
OUT_SUMMARY = ROOT / "docs" / "Laporan_Selisih_KPI_Unit_Divisi_SUMMARY.md"

MONTHS_APP = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"]
MONTH_ALIASES = {
    "jan": "Jan",
    "feb": "Feb",
    "mar": "Mar",
    "apr": "Apr",
    "mei": "Mei",
    "may": "Mei",
    "jun": "Jun",
    "jul": "Jul",
    "ags": "Ags",
    "agu": "Ags",
    "agust": "Ags",
    "aug": "Ags",
    "august": "Ags",
    "sep": "Sep",
    "sept": "Sep",
    "okt": "Okt",
    "oct": "Okt",
    "nov": "Nov",
    "des": "Des",
    "dec": "Des",
}

# Sheet Excel → unit_name + unit_type di DB
SHEET_MAP = {
    "Divisi Corp. Secretary": ("Divisi Corporate Secretary", "divisi"),
    "Divisi Audit Internal": ("Divisi Audit Internal", "divisi"),
    "Divisi Kepatuhan": ("Divisi Kepatuhan", "divisi"),
    "Divisi Manajemen Risiko": ("Divisi Manajemen Risiko", "divisi"),
    "Divisi Human Capital": ("Divisi Human Capital", "divisi"),
    "Divisi Keuangan": ("Divisi Keuangan", "divisi"),
    "Divisi Treasury": ("Divisi Treasury", "divisi"),
    "Divisi Credit Risk": ("Divisi Credit Risk", "divisi"),
    "Divisi Teknologi Informasi": ("Divisi Teknologi Informasi", "divisi"),
    "Divisi Operasional": ("Divisi Operasional", "divisi"),
    "Divisi Penyelamatan Kredit": ("Divisi Penyelamatan Kredit", "divisi"),
    "Divisi Umum": ("Divisi Umum", "divisi"),
    "Divisi Kredit Konsumer": ("Divisi Kredit Konsumer", "divisi"),
    "UUS": ("Unit Usaha Syariah", "unit"),
    "Divisi SMEC": ("Divisi SME & Commercial", "divisi"),
    "Divisi FWM": ("Divisi Funding & Wealth Management", "divisi"),
    "Divisi Digital Banking": ("Divisi Digital Banking", "divisi"),
    "Divisi Strategi Transformasi": ("Divisi Perencanaan Strategis", "divisi"),
    "Project Corporate Culture": ("Project Team Corporate Culture & Service", "project"),
    "Departemen Hukum": ("Departemen Hukum", "departemen"),
    "Departemen Marcomm": ("Departemen Marketing Communication", "departemen"),
    "UKK APUPPT": ("UKK APU PPT & PPPSPM", "ukk"),
    "Unit Anti Fraud": ("Unit Anti Fraud", "unit"),
    "UKK ICoFR": ("UKK Internal Control over Financial Report", "ukk"),
    "UKK CBC": ("UKK Comercial Business Center", "ukk"),
}

SKIP_SHEETS = {"Polarisasi", "Sheet1"}


def norm_name(s: str) -> str:
    s = str(s or "").strip().lower()
    s = s.replace("\xa0", " ")
    s = s.replace("–", "-").replace("—", "-")
    s = s.replace("(playstore)", "playstore").replace("(appstore)", "appstore")
    s = s.replace("- play store", "playstore").replace("- app store", "appstore")
    s = s.replace("play store", "playstore").replace("app store", "appstore")
    # common spelling / wording variants between Excel & DB
    repl = [
        ("kepuasaan", "kepuasan"),
        ("intregitas", "integritas"),
        ("integritas pegawai", "employee integrity index"),
        ("index intregitas pegawai", "employee integrity index"),
        ("employee integrity indeks", "employee integrity index"),
        ("penyelesaiaan", "penyelesaian"),
        ("index kualitas layanan divisi ti", "indeks kualitas layanan divisi teknologi informasi"),
        ("index kualitas layanan divisi teknologi informasi", "indeks kualitas layanan divisi teknologi informasi"),
        ("tingkat penyelesaiaan ticket help desk", "tingkat penyelesaian ticket help desk"),
        ("npl/ npf", "npl/npf"),
        ("npl / npf", "npl/npf"),
        ("rasio npl/npf gross konsolidasi", "rasio npl npf gross konsolidasi"),
        ("rasio npl/ npf gross konsolidasi", "rasio npl npf gross konsolidasi"),
        ("rasio npl / npf gross", "rasio npl npf gross"),
        ("rasio npl/npf gross", "rasio npl npf gross"),
        ("positive media sentiment", "meningkatkan eksposur media positif"),
        ("sla pengujian /opini kepatuhan", "sla pengujian opini kepatuhan"),
        ("sla pengujian/opini kepatuhan", "sla pengujian opini kepatuhan"),
        ("penyelesaian tindak lanjut audit internal", "penyelesaian tindak lanjut temuan sesuai komitmen"),
        ("penyelesaian tindak lanjut sesuai komitmen", "penyelesaian tindak lanjut temuan sesuai komitmen"),
        ("outstanding kredit kol. 1 yang realisasi <= 12 bulan", "outstanding kredit kol 1 yang realisasi <=12 bulan"),
        ("outstanding kredit kol 1 yang realisasi <=12 bulan", "outstanding kredit kol 1 yang realisasi <=12 bulan"),
        ("rasio npl konvensional kelolaan dkk", "rasio npl konvensional target konvensional hasil ritel"),
        ("col. 1", "col1"),
        ("col.1", "col1"),
        ("kol. 1", "kol1"),
        ("kol.1", "kol1"),
        ("<= 12", "<=12"),
        ("< 1", "<1"),
        ("<1 tahun", "<1 tahun"),
    ]
    for a, b in repl:
        s = s.replace(a, b)
    s = re.sub(r"[\"'`]", "", s)
    s = re.sub(r"[^a-z0-9%.<>=/\-\s]", " ", s)
    s = re.sub(r"[./]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def parse_num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
            return None
        return float(v)
    s = str(v).strip().replace("\xa0", " ").replace("%", "").replace(" ", "")
    if not s or s in {"-", "–", "—", "n/a", "NA", "None"}:
        return None
    s = s.replace(",", ".") if s.count(",") == 1 and s.count(".") == 0 else s.replace(",", "")
    # keep only leading number
    m = re.match(r"^[+-]?\d+(?:\.\d+)?", s)
    if not m:
        return None
    try:
        return float(m.group(0))
    except ValueError:
        return None


def weight_to_pct(w):
    n = parse_num(w)
    if n is None:
        return None
    if abs(n) <= 1.0001:
        return round(n * 100, 6)
    return round(n, 6)


def nearly_eq(a, b, rel=1e-4, abs_tol=0.05):
    if a is None and b is None:
        return True
    if a is None or b is None:
        return False
    try:
        a = float(a)
        b = float(b)
    except (TypeError, ValueError):
        return str(a).strip() == str(b).strip()
    if abs(a - b) <= abs_tol:
        return True
    den = max(abs(a), abs(b), 1e-12)
    return abs(a - b) / den <= rel


def scale_relation(excel_v, db_v):
    """Return 'x100' if excel looks like ratio of db percent, 'x0.01' reverse, else None."""
    if excel_v is None or db_v is None:
        return None
    if nearly_eq(excel_v, db_v):
        return None
    if abs(excel_v) < 1e-12 or abs(db_v) < 1e-12:
        return None
    if nearly_eq(excel_v * 100, db_v, rel=1e-3, abs_tol=0.15):
        return "excel_ratio_db_pct"
    if nearly_eq(excel_v, db_v * 100, rel=1e-3, abs_tol=0.15):
        return "excel_pct_db_ratio"
    return None


def detect_header(ws):
    """Find header row with Realisasi/Target under months. Returns (header_row, month_cols)."""
    best = None
    for r in range(1, min(8, ws.max_row + 1)):
        labels = [ws.cell(r, c).value for c in range(1, min(50, ws.max_column + 1))]
        # row with month names
        month_starts = {}
        for c, lab in enumerate(labels, 1):
            if lab is None:
                continue
            key = str(lab).strip().lower().replace(".", "")
            key = re.sub(r"\s+", "", key)
            if key in MONTH_ALIASES:
                month_starts[MONTH_ALIASES[key]] = c
        if len(month_starts) >= 6:
            # next row often has Realisasi/Target/Pencapaian
            sub = r + 1
            sub_labs = [str(ws.cell(sub, c).value or "").strip().lower() for c in range(1, ws.max_column + 1)]
            has_rt = any("realisasi" in x for x in sub_labs) and any("target" in x for x in sub_labs)
            month_cols = {}
            for m, start in month_starts.items():
                if has_rt:
                    # assume R,T,P consecutive
                    month_cols[m] = {"R": start, "T": start + 1, "P": start + 2}
                else:
                    # single value? skip
                    month_cols[m] = {"R": start, "T": start + 1, "P": None}
            best = (r, sub if has_rt else r, month_cols)
            break
    return best


def parse_sheet(ws, sheet_name):
    header = detect_header(ws)
    if not header:
        return [], {"error": "header_not_found"}
    header_row, sub_row, month_cols = header
    data_start = sub_row + 1

    # column indexes
    # No, Perspektif, KPI, Bobot, Target Tahun typically A-E
    kpis = []
    seen_names = set()
    perspective = None
    for r in range(data_start, ws.max_row + 1):
        no = ws.cell(r, 1).value
        persp = ws.cell(r, 2).value
        name = ws.cell(r, 3).value
        bobot = ws.cell(r, 4).value
        target = ws.cell(r, 5).value

        if persp and str(persp).strip() and str(persp).strip().lower() not in {"perspektif"}:
            perspective = str(persp).strip()

        if name is None or str(name).strip() == "":
            continue
        name_s = str(name).strip()
        if name_s.upper() in {"TOTAL", "KPI", "INDIKATOR KINERJA UTAMA"}:
            continue
        if str(bobot).strip().lower() in {"bobot (%)", "bobot"}:
            continue  # second header block
        # skip duplicate block (same name already seen in this sheet parse once fully)
        key = norm_name(name_s)
        if key in seen_names:
            # only keep first complete block with monthly data
            continue
        w = weight_to_pct(bobot)
        if w is None:
            continue

        monthly_r = {}
        monthly_t = {}
        for m, cols in month_cols.items():
            rv = parse_num(ws.cell(r, cols["R"]).value) if cols.get("R") else None
            tv = parse_num(ws.cell(r, cols["T"]).value) if cols.get("T") else None
            if rv is not None:
                monthly_r[m] = rv
            if tv is not None:
                monthly_t[m] = tv

        # skip empty duplicate summary rows without any monthly
        if not monthly_r and not monthly_t and parse_num(target) is None and not isinstance(target, str):
            continue

        seen_names.add(key)
        kpis.append(
            {
                "sheet": sheet_name,
                "row": r,
                "no": no,
                "perspective": perspective,
                "name": name_s,
                "name_key": key,
                "weight": w,
                "target_raw": target,
                "target_num": parse_num(target),
                "monthly_data": monthly_r,
                "monthly_target": monthly_t,
            }
        )
    return kpis, {"header_row": header_row, "month_cols": {m: month_cols[m] for m in MONTHS_APP if m in month_cols}}


def prefer_excel_to_db_value(excel_v, db_v, unit_hint=""):
    """Convert Excel value to DB storage scale when Excel uses 0-1 ratio for %."""
    if excel_v is None:
        return None
    rel = scale_relation(excel_v, db_v)
    unit = (unit_hint or "").lower()
    if rel == "excel_ratio_db_pct":
        return round(excel_v * 100, 8)
    if rel == "excel_pct_db_ratio":
        return round(excel_v, 8)
    # Heuristic: percentage unit + excel in (0,1.5] and no db → store *100 if looks like ratio
    if db_v is None and unit in {"percentage", "%", "persen"} and 0 < abs(excel_v) <= 1.5:
        return round(excel_v * 100, 8)
    return excel_v


def main():
    db_rows = json.loads(DB_JSON.read_text())
    db_by_unit = defaultdict(list)
    for r in db_rows:
        db_by_unit[(r["unit_name"], r["unit_type"])].append(r)

    wb = load_workbook(EXCEL, data_only=True)
    excel_by_unit = {}
    parse_meta = {}
    all_excel = []

    for sheet in wb.sheetnames:
        if sheet in SKIP_SHEETS:
            continue
        if sheet not in SHEET_MAP:
            parse_meta[sheet] = {"error": "unmapped_sheet"}
            continue
        unit_name, unit_type = SHEET_MAP[sheet]
        kpis, meta = parse_sheet(wb[sheet], sheet)
        parse_meta[sheet] = {**meta, "count": len(kpis), "unit_name": unit_name, "unit_type": unit_type}
        excel_by_unit[(unit_name, unit_type)] = kpis
        for k in kpis:
            k["unit_name"] = unit_name
            k["unit_type"] = unit_type
            all_excel.append(k)

    diffs = []
    sync_updates = []
    unit_summary = []

    for sheet, (unit_name, unit_type) in SHEET_MAP.items():
        excel_kpis = excel_by_unit.get((unit_name, unit_type), [])
        db_kpis = db_by_unit.get((unit_name, unit_type), [])
        db_map = {norm_name(r["name"]): r for r in db_kpis}
        excel_map = {k["name_key"]: k for k in excel_kpis}

        # Guard: sheet UUS di file validasi ternyata berisi KPI Kredit Konsumer
        if sheet == "UUS":
            names = " ".join(k["name_key"] for k in excel_kpis)
            if "kredit konsumer" in names or "outstanding kredit sandi" in names:
                diffs.append(
                    {
                        "severity": "EXCEL_SHEET_WRONG",
                        "unit_name": unit_name,
                        "unit_type": unit_type,
                        "sheet": sheet,
                        "kpi": "(SHEET)",
                        "field": "sheet_content",
                        "excel": "KPI Kredit Konsumer",
                        "db": "KPI UUS",
                        "note": "Sheet UUS di Excel berisi data Divisi Kredit Konsumer — dilewati sync",
                    }
                )
                unit_summary.append(
                    {
                        "sheet": sheet,
                        "unit_name": unit_name,
                        "unit_type": unit_type,
                        "excel_count": len(excel_kpis),
                        "db_count": len(db_kpis),
                        "matched": 0,
                        "missing_in_db": 0,
                        "extra_in_db": 0,
                        "value_diffs": 0,
                        "format_diffs": 0,
                        "bobot_excel": round(sum(k["weight"] or 0 for k in excel_kpis), 4),
                        "bobot_db": round(sum(float(r.get("weight") or 0) for r in db_kpis), 4),
                        "db_exists": bool(db_kpis),
                    }
                )
                continue

        bobot_excel = sum(k["weight"] or 0 for k in excel_kpis)
        bobot_db = sum(float(r.get("weight") or 0) for r in db_kpis)

        def best_db_match(excel_key: str):
            if excel_key in db_map:
                return db_map[excel_key], "exact"
            contains = [r for nk, r in db_map.items() if excel_key in nk or nk in excel_key]
            if len(contains) == 1:
                return contains[0], "contains"
            # token overlap
            et = set(excel_key.split())
            scored = []
            for nk, r in db_map.items():
                dt = set(nk.split())
                if not et or not dt:
                    continue
                score = len(et & dt) / len(et | dt)
                if score >= 0.72:
                    scored.append((score, r))
            scored.sort(key=lambda x: -x[0])
            if scored and (len(scored) == 1 or scored[0][0] - scored[1][0] >= 0.08):
                return scored[0][1], f"token:{scored[0][0]:.2f}"
            return None, None

        matched = 0
        missing_db = 0
        extra_db = 0
        value_diffs = 0
        format_diffs = 0
        used_db_ids = set()

        if not db_kpis:
            diffs.append(
                {
                    "severity": "UNIT_MISSING_IN_DB",
                    "unit_name": unit_name,
                    "unit_type": unit_type,
                    "sheet": sheet,
                    "kpi": "-",
                    "field": "unit",
                    "excel": f"{len(excel_kpis)} KPI",
                    "db": "TIDAK ADA",
                    "note": "Unit belum ada di KPI Unit DB",
                }
            )

        for key, ek in excel_map.items():
            dbk, how = best_db_match(key)
            if dbk and dbk["id"] in used_db_ids:
                dbk, how = None, None
            if not dbk:
                missing_db += 1
                diffs.append(
                    {
                        "severity": "MISSING_IN_DB",
                        "unit_name": unit_name,
                        "unit_type": unit_type,
                        "sheet": sheet,
                        "kpi": ek["name"],
                        "field": "kpi",
                        "excel": ek["name"],
                        "db": "",
                        "note": f"Bobot Excel {ek['weight']}%",
                    }
                )
                # insert payload (create from Excel)
                md = {m: prefer_excel_to_db_value(ek["monthly_data"].get(m), None, "percentage") for m in MONTHS_APP if m in ek["monthly_data"]}
                mt = {m: prefer_excel_to_db_value(ek["monthly_target"].get(m), None, "percentage") for m in MONTHS_APP if m in ek["monthly_target"]}
                # keep absolute numbers as-is when large
                md = {m: (ek["monthly_data"][m] if abs(ek["monthly_data"][m]) > 1.5 else md[m]) for m in md}
                mt = {m: (ek["monthly_target"][m] if abs(ek["monthly_target"][m]) > 1.5 else mt[m]) for m in mt}
                sync_updates.append(
                    {
                        "action": "insert",
                        "unit_name": unit_name,
                        "unit_type": unit_type,
                        "excel_name": ek["name"],
                        "name": ek["name"],
                        "perspective": ek.get("perspective"),
                        "weight": ek["weight"],
                        "target": ek.get("target_raw"),
                        "monthly_data": {m: ek["monthly_data"][m] for m in MONTHS_APP if m in ek["monthly_data"]},
                        "monthly_target": {m: ek["monthly_target"][m] for m in MONTHS_APP if m in ek["monthly_target"]},
                        "changes": ["insert"],
                    }
                )
                continue

            used_db_ids.add(dbk["id"])
            if how and how != "exact":
                diffs.append(
                    {
                        "severity": "NAME_FUZZY",
                        "unit_name": unit_name,
                        "unit_type": unit_type,
                        "sheet": sheet,
                        "kpi": ek["name"],
                        "field": "name",
                        "excel": ek["name"],
                        "db": dbk["name"],
                        "note": f"dipasangkan ({how})",
                    }
                )

            matched += 1
            payload = {
                "action": "update",
                "id": dbk["id"],
                "unit_name": unit_name,
                "unit_type": unit_type,
                "name": dbk["name"],
                "excel_name": ek["name"],
                "rename_to": ek["name"] if norm_name(dbk["name"]) != key else None,
                "weight": ek["weight"],
                "monthly_data": deepcopy(dbk.get("monthly_data") or {}),
                "monthly_target": deepcopy(dbk.get("monthly_target") or {}),
                "changes": [],
            }
            if payload["rename_to"]:
                payload["changes"].append("rename")

            # weight
            db_w = parse_num(dbk.get("weight"))
            if not nearly_eq(ek["weight"], db_w, abs_tol=0.05):
                value_diffs += 1
                diffs.append(
                    {
                        "severity": "BOBOT_DIFF",
                        "unit_name": unit_name,
                        "unit_type": unit_type,
                        "sheet": sheet,
                        "kpi": ek["name"],
                        "field": "weight",
                        "excel": ek["weight"],
                        "db": db_w,
                        "note": f"selisih {(ek['weight'] or 0) - (db_w or 0):+.4f}",
                    }
                )
                payload["changes"].append("weight")

            # annual target numeric only
            if ek["target_num"] is not None:
                db_t = parse_num(dbk.get("target"))
                rel = scale_relation(ek["target_num"], db_t)
                if rel:
                    format_diffs += 1
                    diffs.append(
                        {
                            "severity": "FORMAT_OK_SCALE",
                            "unit_name": unit_name,
                            "unit_type": unit_type,
                            "sheet": sheet,
                            "kpi": ek["name"],
                            "field": "target_tahun",
                            "excel": ek["target_num"],
                            "db": db_t,
                            "note": f"setara ({rel})",
                        }
                    )
                elif db_t is not None and not nearly_eq(ek["target_num"], db_t, abs_tol=0.05):
                    # only flag if both numeric and not scale — textual targets in DB often differ
                    if abs(ek["target_num"]) > 1.5 or abs(db_t or 0) > 1.5 or nearly_eq(ek["target_num"], db_t, abs_tol=0.01):
                        if not nearly_eq(ek["target_num"], db_t, abs_tol=max(0.05, abs(ek["target_num"]) * 0.001)):
                            value_diffs += 1
                            diffs.append(
                                {
                                    "severity": "TARGET_TAHUN_DIFF",
                                    "unit_name": unit_name,
                                    "unit_type": unit_type,
                                    "sheet": sheet,
                                    "kpi": ek["name"],
                                    "field": "target_tahun",
                                    "excel": ek["target_raw"],
                                    "db": dbk.get("target"),
                                    "note": "angka berbeda",
                                }
                            )

            unit_hint = dbk.get("unit") or ""
            for m in MONTHS_APP:
                er = ek["monthly_data"].get(m)
                et = ek["monthly_target"].get(m)
                dr = parse_num((dbk.get("monthly_data") or {}).get(m))
                dt = parse_num((dbk.get("monthly_target") or {}).get(m))

                if er is not None:
                    rel = scale_relation(er, dr)
                    if rel:
                        format_diffs += 1
                        # Nilai setara beda skala (Excel rasio 0.95 vs DB 95) — bukan salah angka
                        diffs.append(
                            {
                                "severity": "FORMAT_OK_SCALE",
                                "unit_name": unit_name,
                                "unit_type": unit_type,
                                "sheet": sheet,
                                "kpi": ek["name"],
                                "field": f"{m}.Realisasi",
                                "excel": er,
                                "db": dr,
                                "note": f"setara ({rel})",
                            }
                        )
                        new_v = prefer_excel_to_db_value(er, dr, unit_hint)
                        if dr is None or not nearly_eq(new_v, dr, abs_tol=0.05):
                            payload["monthly_data"][m] = new_v
                            payload["changes"].append(f"{m}.R")
                    elif dr is None or not nearly_eq(er, dr, abs_tol=0.05):
                        value_diffs += 1
                        diffs.append(
                            {
                                "severity": "REALISASI_DIFF",
                                "unit_name": unit_name,
                                "unit_type": unit_type,
                                "sheet": sheet,
                                "kpi": ek["name"],
                                "field": f"{m}.Realisasi",
                                "excel": er,
                                "db": dr,
                                "note": "nilai beda" if dr is not None else "DB kosong",
                            }
                        )
                        payload["monthly_data"][m] = prefer_excel_to_db_value(er, dr, unit_hint)
                        payload["changes"].append(f"{m}.R")

                if et is not None:
                    rel = scale_relation(et, dt)
                    if rel:
                        format_diffs += 1
                        diffs.append(
                            {
                                "severity": "FORMAT_OK_SCALE",
                                "unit_name": unit_name,
                                "unit_type": unit_type,
                                "sheet": sheet,
                                "kpi": ek["name"],
                                "field": f"{m}.Target",
                                "excel": et,
                                "db": dt,
                                "note": f"setara ({rel})",
                            }
                        )
                        new_v = prefer_excel_to_db_value(et, dt, unit_hint)
                        if dt is None or not nearly_eq(new_v, dt, abs_tol=0.05):
                            payload["monthly_target"][m] = new_v
                            payload["changes"].append(f"{m}.T")
                    elif dt is None or not nearly_eq(et, dt, abs_tol=0.05):
                        value_diffs += 1
                        diffs.append(
                            {
                                "severity": "TARGET_BULAN_DIFF",
                                "unit_name": unit_name,
                                "unit_type": unit_type,
                                "sheet": sheet,
                                "kpi": ek["name"],
                                "field": f"{m}.Target",
                                "excel": et,
                                "db": dt,
                                "note": "nilai beda" if dt is not None else "DB kosong",
                            }
                        )
                        payload["monthly_target"][m] = prefer_excel_to_db_value(et, dt, unit_hint)
                        payload["changes"].append(f"{m}.T")

            if payload["changes"]:
                sync_updates.append(payload)

        for nk, dbk in db_map.items():
            if dbk["id"] in used_db_ids:
                continue
            extra_db += 1
            diffs.append(
                {
                    "severity": "EXTRA_IN_DB",
                    "unit_name": unit_name,
                    "unit_type": unit_type,
                    "sheet": sheet,
                    "kpi": dbk["name"],
                    "field": "kpi",
                    "excel": "",
                    "db": dbk["name"],
                    "note": f"Bobot DB {dbk.get('weight')}",
                }
            )

        bobot_ok = nearly_eq(bobot_excel, 100, abs_tol=0.15)
        if excel_kpis and not bobot_ok:
            diffs.append(
                {
                    "severity": "BOBOT_TOTAL_EXCEL",
                    "unit_name": unit_name,
                    "unit_type": unit_type,
                    "sheet": sheet,
                    "kpi": "(TOTAL)",
                    "field": "weight_sum",
                    "excel": round(bobot_excel, 4),
                    "db": round(bobot_db, 4),
                    "note": "Total bobot Excel ≠ 100%",
                }
            )

        unit_summary.append(
            {
                "sheet": sheet,
                "unit_name": unit_name,
                "unit_type": unit_type,
                "excel_count": len(excel_kpis),
                "db_count": len(db_kpis),
                "matched": matched,
                "missing_in_db": missing_db,
                "extra_in_db": extra_db,
                "value_diffs": value_diffs,
                "format_diffs": format_diffs,
                "bobot_excel": round(bobot_excel, 4),
                "bobot_db": round(bobot_db, 4),
                "db_exists": bool(db_kpis),
            }
        )

    # Write Excel report
    out = Workbook()
    # Summary
    ws = out.active
    ws.title = "Ringkasan"
    headers = [
        "Sheet",
        "Unit DB",
        "Tipe",
        "Ada di DB",
        "#Excel",
        "#DB",
        "Match",
        "Missing DB",
        "Extra DB",
        "Selisih Nilai",
        "Selisih Format",
        "Bobot Excel",
        "Bobot DB",
    ]
    ws.append(headers)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="1F4E79")
    red = PatternFill("solid", fgColor="F8D7DA")
    yellow = PatternFill("solid", fgColor="FFF3CD")
    green = PatternFill("solid", fgColor="D4EDDA")
    for u in unit_summary:
        row = [
            u["sheet"],
            u["unit_name"],
            u["unit_type"],
            "YA" if u["db_exists"] else "TIDAK",
            u["excel_count"],
            u["db_count"],
            u["matched"],
            u["missing_in_db"],
            u["extra_in_db"],
            u["value_diffs"],
            u["format_diffs"],
            u["bobot_excel"],
            u["bobot_db"],
        ]
        ws.append(row)
        fill = green
        if not u["db_exists"] or u["missing_in_db"] or u["value_diffs"]:
            fill = red if (not u["db_exists"] or u["missing_in_db"] or u["value_diffs"] > 20) else yellow
        for cell in ws[ws.max_row]:
            cell.fill = fill

    # Detail
    wd = out.create_sheet("Detail Selisih")
    dh = ["Severity", "Unit", "Tipe", "Sheet", "KPI", "Field", "Excel", "DB", "Catatan"]
    wd.append(dh)
    for c in wd[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="C00000")
    sev_order = {
        "UNIT_MISSING_IN_DB": 0,
        "EXCEL_SHEET_WRONG": 1,
        "MISSING_IN_DB": 2,
        "BOBOT_TOTAL_EXCEL": 3,
        "BOBOT_DIFF": 4,
        "REALISASI_DIFF": 5,
        "TARGET_BULAN_DIFF": 6,
        "TARGET_TAHUN_DIFF": 7,
        "EXTRA_IN_DB": 8,
        "NAME_FUZZY": 9,
        "FORMAT_OK_SCALE": 10,
    }
    diffs_sorted = sorted(diffs, key=lambda d: (sev_order.get(d["severity"], 50), d["unit_name"], d["kpi"], d["field"]))
    for d in diffs_sorted:
        wd.append(
            [
                d["severity"],
                d["unit_name"],
                d["unit_type"],
                d["sheet"],
                d["kpi"],
                d["field"],
                d["excel"],
                d["db"],
                d["note"],
            ]
        )

    # Counts by severity
    wc = out.create_sheet("Rekap Jenis")
    wc.append(["Jenis Temuan", "Jumlah"])
    counts = defaultdict(int)
    for d in diffs:
        counts[d["severity"]] += 1
    for k, v in sorted(counts.items(), key=lambda x: -x[1]):
        wc.append([k, v])
    wc.append(["TOTAL", len(diffs)])
    wc.append([])
    wc.append(["KPI Excel total", len(all_excel)])
    wc.append(["Unit di Excel", len(SHEET_MAP)])
    wc.append(["Update kandidat sync", len(sync_updates)])

    # Mapping
    wm = out.create_sheet("Mapping Sheet")
    wm.append(["Sheet Excel", "Unit DB", "Tipe", "#Excel KPI", "Parse OK"])
    for sheet, (unit_name, unit_type) in SHEET_MAP.items():
        meta = parse_meta.get(sheet, {})
        wm.append([sheet, unit_name, unit_type, meta.get("count", 0), "error" not in meta])

    for sheet in wb.sheetnames:
        if sheet not in SHEET_MAP and sheet not in SKIP_SHEETS:
            wm.append([sheet, "?", "?", 0, "UNMAPPED"])

    out.save(OUT_XLSX)

    payload = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "source_excel": str(EXCEL.name),
        "summary": {
            "excel_kpi": len(all_excel),
            "diff_rows": len(diffs),
            "by_severity": dict(counts),
            "units": unit_summary,
            "sync_candidates": len(sync_updates),
        },
        "updates": sync_updates,
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2))

    # Markdown summary
    lines = [
        f"# Laporan Selisih KPI Unit Divisi",
        f"",
        f"Sumber: `{EXCEL.name}`  ",
        f"Dibandingkan dengan DB produksi (divisi/departemen/ukk/unit/project).  ",
        f"Waktu: {payload['generated_at']}",
        f"",
        f"## Ringkasan",
        f"",
        f"- KPI di Excel (setelah dedupe): **{len(all_excel)}**",
        f"- Baris temuan (semua): **{len(diffs)}**",
        f"- Temuan salah/selisih nyata: **{sum(v for k,v in counts.items() if k not in {'FORMAT_OK_SCALE','NAME_FUZZY'})}**",
        f"- Setara beda skala tulis (bukan error): **{counts.get('FORMAT_OK_SCALE', 0)}**",
        f"- Kandidat update sync: **{len(sync_updates)}**",
        f"",
        f"| Jenis | Jumlah | Arti |",
        f"|---|---:|---|",
    ]
    meaning = {
        "FORMAT_OK_SCALE": "Excel rasio vs DB % — nilai setara",
        "REALISASI_DIFF": "Realisasi bulanan beda angka",
        "TARGET_BULAN_DIFF": "Target bulanan beda angka",
        "TARGET_TAHUN_DIFF": "Target tahun beda (sering label teks vs angka)",
        "MISSING_IN_DB": "Ada di Excel, belum di DB",
        "EXTRA_IN_DB": "Ada di DB, tidak di Excel",
        "UNIT_MISSING_IN_DB": "Unit belum ada di DB",
        "EXCEL_SHEET_WRONG": "Isi sheet Excel tidak sesuai unit",
        "BOBOT_DIFF": "Bobot beda",
        "BOBOT_TOTAL_EXCEL": "Total bobot Excel ≠ 100",
        "NAME_FUZZY": "Nama dipasangkan fuzzy",
    }
    for k, v in sorted(counts.items(), key=lambda x: -x[1]):
        lines.append(f"| {k} | {v} | {meaning.get(k, '')} |")
    lines += [
        f"",
        f"## Unit bermasalah (prioritas — selain beda skala)",
        f"",
        f"| Unit | DB? | Missing | Extra | Selisih nilai | Bobot Excel |",
        f"|---|---|---:|---:|---:|---:|",
    ]
    for u in sorted(unit_summary, key=lambda x: (x["db_exists"], -x["missing_in_db"], -x["value_diffs"])):
        if u["db_exists"] and u["missing_in_db"] == 0 and u["value_diffs"] == 0 and u["extra_in_db"] == 0:
            continue
        lines.append(
            f"| {u['unit_name']} | {'YA' if u['db_exists'] else 'TIDAK'} | {u['missing_in_db']} | {u['extra_in_db']} | {u['value_diffs']} | {u['bobot_excel']} |"
        )
    lines += [
        f"",
        f"File lengkap: `{OUT_XLSX.name}`",
        f"",
        f"### Catatan",
        f"- Bobot Excel pecahan (0.15) disimpan sistem sebagai % (15).",
        f"- Realisasi/target % Excel sering rasio (0.95) vs DB persen (95) → `FORMAT_OK_SCALE` (setara).",
        f"- Sheet **UUS** di file validasi berisi KPI Kredit Konsumer (salah sheet) — tidak di-sync.",
        f"- Divisi Operasional & Unit Anti Fraud sudah di-seed dari Individu pemimpin lalu diselaraskan Excel.",
    ]
    OUT_SUMMARY.write_text("\n".join(lines))

    print("EXCEL_KPI", len(all_excel))
    print("DIFFS", len(diffs))
    print("SYNC", len(sync_updates))
    print("OUT_XLSX", OUT_XLSX)
    print("OUT_JSON", OUT_JSON)
    print("OUT_SUMMARY", OUT_SUMMARY)
    print("BY", dict(counts))
    print("UNITS_MISSING", [u["unit_name"] for u in unit_summary if not u["db_exists"]])


if __name__ == "__main__":
    main()
