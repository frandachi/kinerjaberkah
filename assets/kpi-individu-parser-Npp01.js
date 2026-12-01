const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
const MONTH_ALIASES = {
  jan: "Jan", januari: "Jan", january: "Jan",
  feb: "Feb", februari: "Feb", february: "Feb",
  mar: "Mar", maret: "Mar", march: "Mar",
  apr: "Apr", april: "Apr",
  mei: "Mei", may: "Mei",
  jun: "Jun", juni: "Jun", june: "Jun",
  jul: "Jul", juli: "Jul", july: "Jul",
  ags: "Ags", agu: "Ags", agt: "Ags", agus: "Ags", agust: "Ags", agustus: "Ags", aug: "Ags", august: "Ags",
  sep: "Sep", sept: "Sep", september: "Sep",
  okt: "Okt", oktober: "Okt", oct: "Okt", october: "Okt",
  nov: "Nov", november: "Nov", nop: "Nov", nopember: "Nov",
  des: "Des", desember: "Des", dec: "Des", december: "Des",
};

function text(v) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim();
}

function low(v) {
  return text(v).toLowerCase();
}

function fillMerges(ws, utils) {
  for (const m of ws["!merges"] || []) {
    const top = ws[utils.encode_cell(m.s)];
    if (!top) continue;
    for (let r = m.s.r; r <= m.e.r; r++) {
      for (let c = m.s.c; c <= m.e.c; c++) {
        const addr = utils.encode_cell({ r, c });
        if (!ws[addr] || text(ws[addr].v) === "") ws[addr] = { t: top.t, v: top.v, w: top.w };
      }
    }
  }
}

function monthOf(v) {
  const k = low(v).replace(/[.\s]/g, "");
  return MONTH_ALIASES[k] || null;
}

function detectHeader(rows) {
  const limit = Math.min(rows.length, 20);
  for (let i = 0; i < limit; i++) {
    const cells = (rows[i] || []).map(low);
    const hasKpi = cells.some((c) => c.includes("indikator"));
    const hasOther = cells.some((c) => c.includes("bobot") || c === "npp" || c.includes("jabatan") || (c.startsWith("nama") && !c.includes("jabatan")));
    if (hasKpi && hasOther) return i;
  }
  return -1;
}

function mapColumns(header, sub) {
  const col = { months: {} };
  let lastMonth = null;
  const width = Math.max(header.length, sub.length);
  for (let c = 0; c < width; c++) {
    const h = low(header[c]);
    const s = low(sub[c]);
    const month = monthOf(h) || (!h && lastMonth && (s.includes("real") || s.includes("target")) ? lastMonth : null);
    if (month) {
      lastMonth = month;
      const slot = col.months[month] || (col.months[month] = {});
      if (s.includes("real")) slot.real = c;
      else if (s.includes("target")) slot.target = c;
      else if (slot.real === undefined) slot.real = c;
      else if (slot.target === undefined) slot.target = c;
      continue;
    }
    lastMonth = null;
    if (!h) continue;
    const setOnce = (key) => { if (col[key] === undefined) col[key] = c; };
    if (h.startsWith("periode")) setOnce("periode");
    else if (h === "jabatan" || h.startsWith("jabatan") || h.includes("nama jabatan") || h.includes("kelompok jabatan")) setOnce("jabatan");
    else if (h.startsWith("nama")) setOnce("nama");
    else if (h === "npp" || h.startsWith("npp")) setOnce("npp");
    else if (h.includes("unit kerja") || h.includes("unit kantor")) setOnce("unit");
    else if (h.includes("perspe")) setOnce("perspektif");
    else if (h.includes("indikator") || h === "kpi") setOnce("name");
    else if (h.includes("ukuran") || h.includes("satuan")) setOnce("ukuran");
    else if (h.includes("bobot")) setOnce("bobot");
    else if (h.includes("polar")) setOnce("polaritas");
    else if (h.includes("target")) setOnce("targetTahunan");
  }
  return col;
}

function perspectiveOf(v) {
  const p = low(v);
  if (!p || p === "*") return "";
  if (p.includes("finan") || p.includes("keuangan")) return "financial";
  if (p.includes("custom") || p.includes("cistom") || p.includes("pelanggan") || p.includes("nasabah")) return "customer";
  if (p.includes("internal") || p.includes("proses") || p.includes("process") || p.includes("bisnis")) return "internal_process";
  if (p.includes("learning") || p.includes("growth") || p.includes("pembelajaran")) return "learning_growth";
  return "";
}

function unitOf(v) {
  const s = low(v);
  if (!s) return "percentage";
  if (/%|persen|percent/.test(s)) return "percentage";
  if (/\brp\b|rupiah|juta|miliar|milyar/.test(s)) return "currency";
  if (/indeks|index|skor|score|composit|survei|survey/.test(s)) return "score";
  if (/peringkat/.test(s)) return "number";
  return "number";
}

/** Kode polarisasi skor (Maximize/Minimize A|B|C) sesuai kolom template & master polaritas. */
function polarityOf(raw, name, ukuran, perspective) {
  const p = low(raw).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (p) {
    if (/minimi[sz]e\s*d/.test(p)) return "minimize_d";
    if (/minimi[sz]e\s*c|stabilize|stabilisasi|stabil/.test(p)) return "minimize_c";
    if (/minimi[sz]e\s*b/.test(p)) return "minimize_b";
    if (/minimi[sz]e\s*a/.test(p) || /^minimi[sz]e$/.test(p) || p === "min") return "minimize_a";
    if (/minimi[sz]e/.test(p)) return "minimize_a";
    if (/faster|waktu|sla waktu/.test(p)) return "faster";
    if (/range|rentang/.test(p)) return "range";
    if (/maximi[sz]e\s*c/.test(p)) return "maximize_c";
    if (/maximi[sz]e\s*b/.test(p)) return "maximize_b";
    if (/maximi[sz]e\s*a/.test(p) || /^maximi[sz]e$/.test(p) || p === "max") return inferMaximizeScale(ukuran, perspective);
    if (/maximi[sz]e/.test(p)) return inferMaximizeScale(ukuran, perspective);
  }
  const n = low(name);
  if (/\bnpl\b|\bnpf\b/.test(n)) return "minimize_c";
  // KPI denda / kerugian regulator (target 0) → Minimize D (Aktual − Target).
  if (/denda|kerugian/.test(n) && /regulator|ojk|\bbi\b|dps|fraud|kepatuhan|pelanggaran|operasional|syariah|laporan/.test(n)) return "minimize_d";
  if (/cost of (credit|fund)|\bbopo\b|\bdenda\b|\bckpn\b|\bloses\b|\bloss\b|\btat\b/.test(n)) return "minimize_a";
  if (/\bhari\b/.test(low(ukuran))) return "faster";
  return inferMaximizeScale(ukuran, perspective);
}

function inferMaximizeScale(ukuran, perspective) {
  const u = unitOf(ukuran);
  const ps = perspectiveOf(perspective) || low(perspective);
  if (ps === "learning_growth" || /learning|growth|pembelajaran/.test(low(perspective))) return "maximize_c";
  if (u === "score") return "maximize_b";
  return "maximize_a";
}

export function parseNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? { n: raw, pct: false } : null;
  const s = text(raw);
  if (!s) return null;
  const m = s.match(/-?\d[\d.,]*/);
  if (!m) return null;
  let tok = m[0].replace(/[.,]+$/, "");
  const hasDot = tok.includes(".");
  const hasComma = tok.includes(",");
  if (hasDot && hasComma) {
    const dec = tok.lastIndexOf(",") > tok.lastIndexOf(".") ? "," : ".";
    tok = tok.split(dec === "," ? "." : ",").join("").replace(",", ".");
  } else if (hasComma) {
    tok = /^-?\d{1,3}(,\d{3}){2,}$/.test(tok) ? tok.replace(/,/g, "") : tok.replace(",", ".");
  } else if (hasDot && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(tok)) {
    tok = tok.replace(/\./g, "");
  }
  const n = parseFloat(tok);
  return Number.isFinite(n) ? { n, pct: s.includes("%") } : null;
}

function isNplGrossName(name) {
  return /\bnpl\b/i.test(String(name || "")) && /gross/i.test(String(name || ""));
}

function valueFor(raw, unit, kpiName = "") {
  const p = parseNumber(raw);
  if (!p) return null;
  let n = p.n;
  if (unit === "percentage" && !p.pct) {
    // NPL Gross: 0.37 = 0.37% (jangan ×100 jadi 37). Excel fraction murni ≤0.05 saja yang ×100.
    if (isNplGrossName(kpiName)) {
      if (Math.abs(n) > 0 && Math.abs(n) <= 0.05) n *= 100;
    } else if (Math.abs(n) <= 1) {
      n *= 100;
    }
  }
  return Math.round(n * 10000) / 10000;
}

function annualTarget(raw, unit, kpiName = "") {
  if (raw === "" || raw == null) return "";
  if (typeof raw === "number") {
    const v = valueFor(raw, unit, kpiName);
    return v == null ? "" : String(v);
  }
  return text(raw);
}

function parseSheet(ws, sheetName, utils, startKey) {
  fillMerges(ws, utils);
  const rows = utils.sheet_to_json(ws, { header: 1, defval: "", raw: true, blankrows: true });
  const h = detectHeader(rows);
  if (h < 0) return { entries: [], skipped: "Header (INDIKATOR KINERJA / BOBOT / JABATAN) tidak ditemukan" };

  let header = rows[h] || [];
  const next = rows[h + 1] || [];
  const next2 = rows[h + 2] || [];
  const isSub = (r) => r.some((v) => /realisasi|target/i.test(text(v)));
  let sub = [];
  let skip = 1;
  if (isSub(next)) {
    sub = next;
    skip = 2;
  } else if (next.some((v) => monthOf(v)) && isSub(next2)) {
    // Header 3 baris: TW / bulan / Realisasi-Target
    const width = Math.max(header.length, next.length, next2.length);
    header = Array.from({ length: width }, (_, c) =>
      /realisasi|target/i.test(text(next2[c])) ? (monthOf(next[c]) ? next[c] : "") : header[c]);
    sub = next2;
    skip = 3;
  }
  const col = mapColumns(header, sub);
  if (col.periode !== undefined) return { entries: [], skipped: "Format mutasi (kolom PERIODE) belum didukung di layar ini" };
  if (col.name === undefined) return { entries: [], skipped: "Kolom INDIKATOR KINERJA tidak ditemukan" };
  if (col.jabatan === undefined && col.nama === undefined && col.npp === undefined) {
    return { entries: [], skipped: "Kolom JABATAN (atau NAMA/NPP) tidak ditemukan" };
  }

  const get = (row, key) => (col[key] === undefined ? "" : row[col[key]]);
  const entries = [];
  let cur = null;
  let persp = "";

  for (let i = h + skip; i < rows.length; i++) {
    const row = rows[i] || [];
    if (row.every((v) => text(v) === "")) {
      cur = null;
      persp = "";
      continue;
    }
    const name = text(get(row, "name"));
    const perspCell = text(get(row, "perspektif"));
    if (/^kolom\b/i.test(perspCell) || name.startsWith(":")) continue;

    const nama = text(get(row, "nama"));
    const npp = text(get(row, "npp")).replace(/^npp\s*[.:\-]?\s*/i, "");
    const jabatan = text(get(row, "jabatan"));
    const unit = text(get(row, "unit"));
    const newByPerson = !!(npp || nama) && (!cur || (npp ? npp !== cur.npp : nama !== cur.nama));
    const newByJabatan = !(npp || nama) && !!jabatan && (!cur || jabatan !== cur.jabatan);
    if (newByPerson || newByJabatan || (!cur && name)) {
      cur = { key: startKey + entries.length, sheet: sheetName, nama, npp, jabatan, unit_name: unit, first: i + 1, last: i + 1, raw: [] };
      entries.push(cur);
    }
    if (!cur) continue;
    if (jabatan && !cur.jabatan) cur.jabatan = jabatan;
    if (unit && !cur.unit_name) cur.unit_name = unit;
    if (nama && !cur.nama) cur.nama = nama;

    const p = perspectiveOf(perspCell);
    if (p) persp = p;
    if (!name || /^\(key performance/i.test(name)) continue;

    const ukuran = get(row, "ukuran");
    const bobot = get(row, "bobot");
    const target = get(row, "targetTahunan");
    const monthCells = MONTHS.map((m) => {
      const slot = col.months[m] || {};
      return { m, real: slot.real === undefined ? "" : row[slot.real], target: slot.target === undefined ? "" : row[slot.target] };
    });
    const hasValue = text(ukuran) || text(bobot) || text(target) || monthCells.some((x) => text(x.real) || text(x.target));
    if (!hasValue) continue;

    cur.raw.push({ name, perspective: persp || "financial", ukuran, bobot, target, polaritas: get(row, "polaritas"), monthCells });
    cur.last = i + 1;
  }

  return {
    entries: entries.filter((e) => e.raw.length > 0).map((e) => {
      const weights = e.raw.map((r) => (parseNumber(r.bobot) || { n: 0 }).n);
      const fractional = weights.filter((w) => w > 0 && w <= 1).length;
      const fractionMode = fractional > 0 && fractional >= weights.filter((w) => w > 1).length;
      const scaleOf = (w) => (fractionMode && w <= 1 ? 100 : 1);
      let kpis = e.raw.map((r, idx) => {
        const unit = unitOf(r.ukuran);
        const monthly_data = {};
        const monthly_target = {};
        for (const x of r.monthCells) {
          const rv = valueFor(x.real, unit, r.name);
          const tv = valueFor(x.target, unit, r.name);
          if (rv != null) monthly_data[x.m] = rv;
          if (tv != null) monthly_target[x.m] = tv;
        }
        return {
          name: r.name,
          perspective: r.perspective,
          unit,
          unit_label: text(r.ukuran),
          polarity: polarityOf(r.polaritas, r.name, r.ukuran, r.perspective),
          weight: Math.round(weights[idx] * scaleOf(weights[idx]) * 100) / 100,
          target: annualTarget(r.target, unit, r.name),
          monthly_data,
          monthly_target,
        };
      });
      // Nama sama + target beda (Playstore vs Appstore) → bedakan agar tidak terhapus di scorecard
      const nameCount = {};
      kpis.forEach((k) => {
        const n = text(k.name).toLowerCase();
        nameCount[n] = (nameCount[n] || 0) + 1;
      });
      kpis = kpis.map((k) => {
        const n = text(k.name).toLowerCase();
        if ((nameCount[n] || 0) <= 1) return k;
        const tgt = text(k.target);
        const m = tgt.match(/\(([^)]+)\)/);
        const tag = m ? m[1] : tgt.slice(0, 40);
        if (!tag) return k;
        const suffix = ` (${tag})`;
        if (text(k.name).toLowerCase().endsWith(suffix.toLowerCase())) return k;
        return { ...k, name: text(k.name) + suffix };
      });
      return {
        key: e.key,
        sheet: e.sheet,
        rows: e.first === e.last ? String(e.first) : `${e.first}-${e.last}`,
        nama: e.nama,
        npp: e.npp,
        jabatan: e.jabatan,
        unit_name: e.unit_name,
        kpis,
      };
    }),
    skipped: "",
  };
}

export function parseKpiIndividuWorkbook(wb, utils) {
  const entries = [];
  const skipped = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws || !ws["!ref"]) continue;
    const res = parseSheet(ws, name, utils, entries.length);
    if (res.skipped) skipped.push({ sheet: name, reason: res.skipped });
    entries.push(...res.entries);
  }
  entries.forEach((e, i) => { e.key = i; });
  return { entries, skipped };
}

export function buildKpiIndividuTemplate(utils) {
  const monthLabels = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
  const head = ["JABATAN", "PERSPEKTIF", "INDIKATOR KINERJA", "UKURAN", "BOBOT", "POLARITAS", "TARGET TAHUNAN"];
  const row3 = [...head];
  const row4 = ["", "", "(Key Performance Indicators)", "", "", "", ""];
  monthLabels.forEach((m) => { row3.push(m, ""); row4.push("Realisasi", "Target"); });
  const blankMonths = () => monthLabels.flatMap(() => ["", ""]);
  const sample = [
    ["Pemimpin Divisi Audit Internal", "Financial", "Potensi Kerugian yang Teridentifikasi dari Audit", "Juta Rupiah", 10, "Maximize A", "2,5% Laba Tahun 2026", 7500, 2753, 7500, 5824.25, ...blankMonths().slice(4)],
    ["", "", "Recovery Kerugian akibat Audit", "% (persentase)", 10, "Maximize A", "25%", "0,09%", 0.25, "0,09%", 0.25, ...blankMonths().slice(4)],
    ["", "Customer", "Perbaikan Indeks Penerapan Fungsi Audit Intern", "Indeks (skor)", 10, "Maximize C", "≥ 90", 100, "≥ 90", 100, "≥ 90", ...blankMonths().slice(4)],
    ["", "Internal Bisnis Proses", "Penyelesaian Tindak Lanjut Sesuai Komitmen", "% (persentase)", 10, "Maximize B", 1, "11,25%", 1, "19,63%", 1, ...blankMonths().slice(4)],
    ["", "", "Rasio NPL Gross", "% (persentase)", 5, "Minimize C", 2, ...blankMonths()],
    ["", "Learning & Growth", "Culture Implementation Index", "Indeks (skor)", 5, "Maximize C", 4, ...blankMonths()],
    [],
    ["Teller", "Financial", "Ketepatan Transaksi Kas", "% (persentase)", 40, "Maximize A", 100, ...blankMonths()],
    ["", "Customer", "Kepuasan Layanan Nasabah", "Indeks (skor)", 30, "Maximize C", 4, ...blankMonths()],
    ["", "Learning & Growth", "Employee Integrity Index", "Indeks (skor)", 30, "Maximize C", 3, ...blankMonths()],
  ];
  const aoa = [["Template Pengisian KPI Individu Tahun " + new Date().getFullYear()], [], row3, row4, ...sample];
  const ws = utils.aoa_to_sheet(aoa);
  const merges = [];
  for (let c = 0; c < head.length; c++) if (c !== 2) merges.push({ s: { r: 2, c }, e: { r: 3, c } });
  monthLabels.forEach((_, i) => merges.push({ s: { r: 2, c: head.length + i * 2 }, e: { r: 2, c: head.length + 1 + i * 2 } }));
  merges.push({ s: { r: 4, c: 0 }, e: { r: 9, c: 0 } });
  merges.push({ s: { r: 4, c: 1 }, e: { r: 5, c: 1 } });
  merges.push({ s: { r: 11, c: 0 }, e: { r: 13, c: 0 } });
  ws["!merges"] = merges;
  ws["!cols"] = [
    { wch: 34 }, { wch: 20 }, { wch: 48 }, { wch: 16 }, { wch: 8 }, { wch: 14 }, { wch: 22 },
    ...monthLabels.flatMap(() => [{ wch: 10 }, { wch: 10 }]),
  ];
  const noteRows = [
    ["Kolom", "Keterangan"],
    ["JABATAN", "Wajib. Satu blok = satu jabatan. Baris berikutnya boleh kosong di kolom jabatan. Pisahkan blok dengan baris kosong."],
    ["PERSPEKTIF", "Financial | Customer | Internal Bisnis Proses | Learning & Growth"],
    ["INDIKATOR KINERJA", "Nama KPI — dicocokkan / ditambahkan ke Master KPI."],
    ["UKURAN", "% (persentase) | Juta Rupiah | Indeks (skor) | Angka"],
    ["BOBOT", "Persen (10) atau desimal (0,1); total per jabatan = 100."],
    ["POLARITAS", "Maximize A/B/C | Minimize A/B/C | Faster is better"],
    ["TARGET TAHUNAN", "Target setahun (angka atau teks, mis. ≥ 90%)."],
    ["Jan–Des", "Tiap bulan punya Realisasi dan Target. Kosongkan bulan yang belum berjalan."],
    ["Upload ulang", "KPI lama pada unit + jabatan yang sama diganti."],
    ["Unit Kantor", "Tidak perlu diisi. Satu jabatan di Excel disebar ke SEMUA unit kantor yang punya jabatan itu."],
    ["Kompatibilitas", "Kolom NAMA/NPP/UNIT KERJA di template lama diabaikan saat pencocokan."],
  ];
  const wsNote = utils.aoa_to_sheet(noteRows);
  wsNote["!cols"] = [{ wch: 22 }, { wch: 90 }];
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, "KPI Individu");
  utils.book_append_sheet(wb, wsNote, "Petunjuk");
  return wb;
}
