import { r as c, j as n } from "./ui-Bxdhc9mB.js";
import { r as readWorkbook, u as xlsxUtils, w as writeWorkbook } from "./xlsx-BBWTpfDg.js";
import { B as Button, t as toast, a as api } from "./index-CdyJlLvAQ.js";
import { C as Card, c as CardContent } from "./card-jQ2tvwnD.js";
import { parseKpiIndividuWorkbook, buildKpiIndividuTemplate } from "./kpi-individu-parser-Npp01.js";

const STATUS = {
  ready: { label: "Siap disimpan", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  saved: { label: "Tersimpan", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  unmatched: { label: "Jabatan tidak ditemukan", cls: "bg-red-50 text-red-700 border-red-200" },
  invalid: { label: "Tidak valid", cls: "bg-red-50 text-red-700 border-red-200" },
  conflict: { label: "Konflik unit+jabatan", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  skipped: { label: "Sama unit+jabatan (dilewati)", cls: "bg-slate-50 text-slate-600 border-slate-200" },
  duplicate: { label: "Duplikat", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};

const MATCH_VIA = { jabatan: "cocok via jabatan" };

// Tipe unit kerja untuk filter import (selaras orgOfUnitName di backend)
const UNIT_TYPE_OPTIONS = [
  { value: "syariah", label: "Kantor Cabang Syariah" },
  { value: "konvensional", label: "Kantor Cabang Konvensional" },
  { value: "kc", label: "Kantor Cabang (KC)" },
  { value: "kcp", label: "Kantor Cabang Pembantu (KCP)" },
  { value: "divisi", label: "Divisi" },
  { value: "departemen", label: "Departemen" },
  { value: "ukk", label: "UKK" },
  { value: "unit", label: "Unit KP" },
  { value: "project", label: "Project / Proyek" },
];

// Klasifikasi tipe unit dari nama (mirror orgOfUnitName di backend) — untuk menyaring daftar unit di dropdown
function orgOfUnitNameClient(name) {
  const u = String(name || "").trim();
  if (!u) return "";
  if (/^divisi\b/i.test(u)) return "divisi";
  if (/^departemen/i.test(u)) return "departemen";
  if (/^ukk\b/i.test(u)) return "ukk";
  if (/^unit\b/i.test(u)) return "unit";
  if (/^project\b/i.test(u) || /^proyek\b/i.test(u)) return "project";
  if (/^cabang pembantu\b/i.test(u) || /^capem\b/i.test(u)) return "kcp";
  if (/^cabang utama\b/i.test(u) || /^cabang koordinator\b/i.test(u) || /^kck\b/i.test(u)) return "kc"; // KCK digabung ke KC
  if (/^cabang\b/i.test(u)) return "kc";
  return "";
}

function unitMatchesTypes(name, types) {
  if (!types.length) return true;
  const org = orgOfUnitNameClient(name);
  const base = types.filter((t) => t !== "syariah" && t !== "konvensional");
  const hasSya = types.includes("syariah");
  const hasKon = types.includes("konvensional");
  if (base.length && !base.includes(org)) return false;
  if (hasSya || hasKon) {
    const isKantor = org === "kc" || org === "kcp"; // kck digabung ke kc
    if (!isKantor) return false;
    const sya = /syariah/i.test(String(name || ""));
    if (hasSya && !sya) return false;
    if (hasKon && sya) return false;
  }
  return true;
}

const PERSPECTIVE_LABEL = {
  financial: "Financial",
  customer: "Customer",
  internal_process: "Internal Business Process",
  learning_growth: "Learning & Growth",
};

function Stat({ label, value, tone }) {
  return n.jsxs("div", {
    className: "rounded-lg border px-3 py-2 " + (tone || "bg-white border-slate-200"),
    children: [
      n.jsx("div", { className: "text-xs text-slate-500", children: label }),
      n.jsx("div", { className: "text-lg font-semibold", children: value }),
    ],
  });
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(new Uint8Array(ev.target.result));
    reader.onerror = () => reject(new Error("Gagal membaca file"));
    reader.readAsArrayBuffer(file);
  });
}

/** Dropdown multi-pilih unit kantor dengan pencarian; daftar mengikuti filter tipe; tinggi dibatasi + scroll. */
function UnitMultiSelect({ units, selected, onToggle, onClear }) {
  const [open, setOpen] = c.useState(false);
  const [q, setQ] = c.useState("");
  const ref = c.useRef(null);
  c.useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  const qNorm = q.trim().toLowerCase();
  const filtered = units
    .filter((u) => u.toLowerCase().includes(qNorm))
    .slice(0, 200);
  return n.jsxs("div", {
    className: "relative w-full max-w-2xl",
    ref,
    children: [
      n.jsxs("div", {
        className: "flex items-center gap-2",
        children: [
          n.jsx("button", {
            type: "button",
            onClick: () => setOpen((v) => !v),
            className: "flex-1 flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-left hover:border-blue-400",
            children: [
              selected.length
                ? n.jsxs("span", { className: "truncate", children: [n.jsx("strong", { children: selected.length }), " unit kantor dipilih"] })
                : n.jsx("span", { className: "text-slate-500", children: "Semua unit kantor (tanpa filter unit)" }),
              n.jsx("span", { className: "text-slate-400", children: open ? "▲" : "▼" }),
            ],
          }),
          selected.length > 0 &&
            n.jsx(Button, { variant: "outline", onClick: onClear, children: "Kosongkan" }),
        ],
      }),
      selected.length > 0 &&
        n.jsx("div", {
          className: "flex flex-wrap gap-1.5 mt-2 max-h-24 overflow-y-auto",
          children: selected.map((u) =>
            n.jsxs("span", {
              className: "inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 px-2 py-0.5 text-xs",
              children: [
                u,
                n.jsx("button", { type: "button", className: "text-blue-400 hover:text-red-600", onClick: () => onToggle(u), children: "×" }),
              ],
            }, u)
          ),
        }),
      open &&
        n.jsxs("div", {
          className: "absolute z-30 mt-2 w-full rounded-lg border border-slate-200 bg-white shadow-lg",
          children: [
            n.jsx("div", { className: "p-2 border-b border-slate-100", children:
              n.jsx("input", {
                autoFocus: true,
                value: q,
                onChange: (e) => setQ(e.target.value),
                placeholder: "Cari unit kantor…",
                className: "w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200",
              })
            }),
            n.jsx("div", { className: "max-h-56 overflow-y-auto", children:
              filtered.length === 0
                ? n.jsx("div", { className: "px-3 py-4 text-sm text-slate-400", children: "Tidak ada unit cocok" })
                : filtered.map((u) => {
                    const on = selected.includes(u);
                    return n.jsxs("button", {
                      type: "button",
                      onClick: () => onToggle(u),
                      className: "flex w-full items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-slate-50 " + (on ? "bg-blue-50" : ""),
                      children: [
                        n.jsx("span", { className: "flex h-4 w-4 items-center justify-center rounded border " + (on ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300"), children: on ? n.jsx("svg", { viewBox: "0 0 24 24", width: 12, height: 12, fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round", className: "kb-icon-check", "aria-hidden": "true", children: n.jsx("path", { d: "M20 6 9 17l-5-5" }) }) : null }),
                        n.jsx("span", { className: "truncate", children: u }),
                      ],
                    }, u);
                  })
            }),
            n.jsxs("div", { className: "px-3 py-2 border-t border-slate-100 text-xs text-slate-500 flex justify-between", children: [
              n.jsxs("span", { children: [units.length, " unit kantor"] }),
              n.jsx("button", { type: "button", className: "text-blue-600 hover:underline", onClick: () => units.forEach((u) => { if (!selected.includes(u)) onToggle(u); }), children: "Pilih semua" }),
            ] }),
          ],
        }),
    ],
  });
}

function KpiIndividuImport() {
  const fileRef = c.useRef(null);
  const [fileName, setFileName] = c.useState("");
  const [entries, setEntries] = c.useState([]);
  const [skipped, setSkipped] = c.useState([]);
  const [result, setResult] = c.useState(null);
  const [busy, setBusy] = c.useState("");
  // Filter tipe unit kerja: kosong = semua tipe. Nilai: kck/kc/kcp/divisi/departemen/ukk/unit/project/syariah/konvensional
  const [unitTypes, setUnitTypes] = c.useState([]);
  // Filter unit kantor spesifik (multi-pilih): kosong = semua unit
  const [unitNames, setUnitNames] = c.useState([]);
  const [allUnits, setAllUnits] = c.useState([]);

  c.useEffect(() => {
    let alive = true;
    api.get("/units").then((list) => {
      if (alive && Array.isArray(list)) setAllUnits(list);
    }).catch(() => null);
    return () => { alive = false; };
  }, []);

  const toggleUnitType = (t) => {
    setUnitTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };
  const toggleUnitName = (u) => {
    setUnitNames((prev) => (prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]));
  };
  // Daftar unit di dropdown mengikuti filter tipe unit kerja yang aktif
  const unitsForDropdown = c.useMemo(
    () => allUnits.filter((u) => unitMatchesTypes(u, unitTypes)),
    [allUnits, unitTypes]
  );

  const check = async (list, types, names) => {
    setBusy("check");
    try {
      setResult(await api.post("/kpis/import-individu", {
        dryRun: true,
        entries: list,
        unitTypes: types ?? unitTypes,
        unitNames: names ?? unitNames,
      }));
    } catch (err) {
      setResult(null);
      toast.error(err.message || "Gagal memeriksa data");
    } finally {
      setBusy("");
    }
  };

  const onFile = async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = null;
    if (!file) return;
    setBusy("parse");
    setResult(null);
    try {
      const wb = readWorkbook(await readFile(file), { type: "array" });
      const parsed = parseKpiIndividuWorkbook(wb, xlsxUtils);
      setFileName(file.name);
      setEntries(parsed.entries);
      setSkipped(parsed.skipped);
      setBusy("");
      if (!parsed.entries.length) {
        toast.error("Tidak ada blok KPI pegawai yang terbaca. Pastikan memakai format template.");
        return;
      }
      await check(parsed.entries);
    } catch (err) {
      setBusy("");
      toast.error("Gagal membaca file: " + (err.message || err));
    }
  };

  const save = async () => {
    const ready = result ? result.summary.ready - result.summary.saved : 0;
    if (!ready) return;
    const scopeLabel = unitTypes.length ? unitTypes.join(", ") : "semua tipe unit";
    const ok = window.confirm(
      `Simpan KPI untuk ${ready} unit+jabatan (lingkup: ${scopeLabel})?\n\nKPI individu lama pada unit + jabatan tersebut akan diganti.`
    );
    if (!ok) return;
    setBusy("save");
    try {
      const res = await api.post("/kpis/import-individu", { dryRun: false, entries, unitTypes, unitNames });
      setResult(res);
      toast.success(`${res.summary.saved} unit+jabatan tersimpan (${res.summary.kpis} KPI)`);
    } catch (err) {
      toast.error(err.message || "Gagal menyimpan data");
    } finally {
      setBusy("");
    }
  };

  const reset = () => {
    setFileName("");
    setEntries([]);
    setSkipped([]);
    setResult(null);
  };

  const downloadTemplate = () => {
    writeWorkbook(buildKpiIndividuTemplate(xlsxUtils), "Template_Upload_KPI_Individu.xlsx");
  };

  const summary = result && result.summary;
  const pending = summary ? summary.ready - summary.saved : 0;
  const rows = result ? result.results : [];

  return n.jsxs("div", {
    className: "space-y-6",
    children: [
      n.jsx(Card, {
        className: "border-dashed border-2 bg-slate-50/50",
        children: n.jsxs(CardContent, {
          className: "flex flex-col items-center justify-center py-10 text-center",
          children: [
            n.jsx("h3", { className: "text-lg font-semibold mb-2", children: "Upload File Excel KPI Individu" }),
            n.jsx("p", {
              className: "text-sm text-slate-500 mb-4 max-w-2xl",
              children:
                "Isi Excel per jabatan saja. Tidak perlu unit kantor, NPP, atau nama. KPI disebar ke semua unit yang punya jabatan itu.",
            }),
            n.jsxs("div", {
              className: "bg-blue-50 border border-blue-100 rounded-lg p-4 mb-6 text-left max-w-2xl",
              children: [
                n.jsx("h3", { className: "font-semibold text-blue-900 mb-2 text-sm", children: "Petunjuk Upload:" }),
                n.jsxs("ul", {
                  className: "list-disc list-inside text-xs text-blue-800 space-y-1",
                  children: [
                    n.jsx("li", {
                      children:
                        "Format template: JABATAN, PERSPEKTIF, INDIKATOR KINERJA, UKURAN, BOBOT, POLARITAS, TARGET TAHUNAN, lalu Realisasi & Target per bulan (Jan–Des).",
                    }),
                    n.jsx("li", {
                      children: "Satu file boleh banyak sheet / banyak jabatan. Pisahkan blok jabatan dengan satu baris kosong.",
                    }),
                    n.jsx("li", {
                      children: "Kolom JABATAN wajib. Contoh: \"Pemimpin Cabang\" → semua unit yang punya Pemimpin Cabang Kelas 1/2/3.",
                    }),
                    n.jsx("li", {
                      children: "Tidak perlu kolom Unit Kantor / NPP / Nama — diabaikan jika ada di file.",
                    }),
                    n.jsx("li", {
                      children: "Bobot: 10 / 10% / 0,1. Ukuran: %, Juta Rupiah, Indeks, atau Angka. Polaritas: Maximize A/B/C atau Minimize A/B/C.",
                    }),
                    n.jsxs("li", {
                      children: [
                        "Satu blok jabatan di Excel → KPI masuk ke ",
                        n.jsx("strong", { children: "semua unit kantor" }),
                        " yang punya jabatan tersebut.",
                      ],
                    }),
                  ],
                }),
              ],
            }),
            n.jsx("input", { type: "file", ref: fileRef, className: "hidden", accept: ".xlsx, .xls", onChange: onFile }),
            n.jsxs("div", {
              className: "w-full max-w-2xl mb-4 text-left",
              children: [
                n.jsxs("div", { className: "text-xs font-semibold text-slate-700 mb-2", children: ["Filter Tipe Unit Kerja (kosongkan = semua tipe)"] }),
                n.jsx("div", {
                  className: "flex flex-wrap gap-2",
                  children: UNIT_TYPE_OPTIONS.map((opt) => {
                    const active = unitTypes.includes(opt.value);
                    return n.jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => toggleUnitType(opt.value),
                        className:
                          "rounded-full border px-3 py-1 text-xs font-medium transition " +
                          (active
                            ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                            : "bg-white border-slate-300 text-slate-600 hover:border-blue-400 hover:text-blue-700"),
                        children: opt.label,
                      },
                      opt.value
                    );
                  }),
                }),
                n.jsxs("div", { className: "text-xs text-slate-500 mt-1.5", children: [
                  unitTypes.length
                    ? ["KPI hanya disebar ke: ", n.jsx("strong", { key: "s", children: unitTypes.join(", ") })]
                    : "KPI disebar ke semua tipe unit yang punya jabatan cocok.",
                ] }),
                n.jsxs("div", { className: "text-xs font-semibold text-slate-700 mt-4 mb-2", children: ["Unit Kantor (bisa pilih lebih dari satu — kosongkan = semua unit)"] }),
                n.jsx(UnitMultiSelect, {
                  units: unitsForDropdown,
                  selected: unitNames,
                  onToggle: toggleUnitName,
                  onClear: () => setUnitNames([]),
                }),
                n.jsxs("div", { className: "text-xs text-slate-500 mt-1.5", children: [
                  unitNames.length
                    ? ["KPI hanya disebar ke ", n.jsx("strong", { key: "n", children: unitNames.length }), " unit terpilih di atas."]
                    : "KPI disebar ke semua unit kantor yang lolos filter tipe.",
                ] }),
              ],
            }),
            n.jsxs("div", {
              className: "flex flex-col sm:flex-row gap-4 mb-2 flex-wrap justify-center",
              children: [
                n.jsx(Button, {
                  onClick: () => fileRef.current && fileRef.current.click(),
                  className: "px-8",
                  disabled: !!busy,
                  children: busy === "parse" ? "Membaca file..." : busy === "check" ? "Mencocokkan jabatan..." : "Pilih File",
                }),
                n.jsx(Button, {
                  variant: "outline",
                  onClick: downloadTemplate,
                  className: "px-8 bg-white text-blue-700 border-blue-600 hover:bg-blue-50 hover:text-blue-800",
                  children: "Download Template KPI Individu",
                }),
              ],
            }),
          ],
        }),
      }),
      fileName &&
        n.jsx(Card, {
          className: "border border-slate-200 shadow-sm",
          children: n.jsxs(CardContent, {
            className: "p-6 space-y-4",
            children: [
              n.jsxs("div", {
                className: "flex flex-wrap items-center justify-between gap-3",
                children: [
                  n.jsxs("div", {
                    children: [
                      n.jsx("div", { className: "font-semibold text-slate-900", children: "Pratinjau Pencocokan" }),
                      n.jsxs("div", { className: "text-xs text-slate-500", children: [
                        "File: ",
                        fileName,
                        unitTypes.length > 0 &&
                          n.jsx("span", { className: "ml-2 inline-block rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.5", children: `Tipe: ${unitTypes.join(", ")}` }),
                        unitNames.length > 0 &&
                          n.jsx("span", { className: "ml-2 inline-block rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 px-2 py-0.5", children: `Unit: ${unitNames.length} terpilih` }),
                      ] }),
                    ],
                  }),
                  n.jsxs("div", {
                    className: "flex flex-wrap gap-2",
                    children: [
                      n.jsx(Button, {
                        variant: "outline",
                        onClick: () => check(entries),
                        disabled: !!busy || !entries.length,
                        children: busy === "check" ? "Memeriksa..." : "Periksa Ulang",
                      }),
                      n.jsx(Button, { variant: "outline", onClick: reset, disabled: !!busy, children: "Reset" }),                      n.jsx(Button, {
                        onClick: save,
                        disabled: !!busy || !pending,
                        children: busy === "save" ? "Menyimpan..." : `Simpan ${pending} Unit+Jabatan`,
                      }),
                    ],
                  }),
                ],
              }),
              summary &&
                n.jsxs("div", {
                  className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
                  children: [
                    n.jsx(Stat, { label: "Unit+jabatan", value: summary.total }),
                    n.jsx(Stat, {
                      label: summary.saved ? "Tersimpan" : "Siap disimpan",
                      value: summary.saved || summary.ready,
                      tone: "bg-emerald-50 border-emerald-200",
                    }),
                    n.jsx(Stat, { label: "Jabatan tidak cocok", value: summary.unmatched, tone: "bg-red-50 border-red-200" }),
                    n.jsx(Stat, { label: "Konflik / duplikat", value: summary.conflict, tone: "bg-amber-50 border-amber-200" }),
                    n.jsx(Stat, { label: "Sama unit+jabatan", value: summary.skipped || 0, tone: "bg-slate-50 border-slate-200" }),
                    n.jsx(Stat, { label: "Tidak valid", value: summary.invalid, tone: "bg-red-50 border-red-200" }),
                    n.jsx(Stat, { label: summary.saved ? "KPI disimpan" : "KPI akan disimpan", value: summary.kpis }),
                    n.jsx(Stat, {
                      label: summary.saved ? "Master KPI baru dibuat" : "Master KPI baru",
                      value: summary.masterNew || 0,
                      tone: "bg-blue-50 border-blue-200",
                    }),
                    n.jsx(Stat, { label: "Master KPI dipakai ulang", value: summary.masterReused || 0, tone: "bg-blue-50 border-blue-200" }),
                  ],
                }),
              result && result.newMasters && result.newMasters.length > 0 &&
                n.jsxs("details", {
                  className: "bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-900",
                  children: [
                    n.jsxs("summary", {
                      className: "font-semibold cursor-pointer",
                      children: [
                        summary.saved ? "Master KPI baru yang dibuat" : "Master KPI baru yang akan dibuat",
                        " (",
                        result.newMasters.length,
                        ") — nama KPI yang sama pada perspektif yang sama memakai kode yang sudah ada",
                      ],
                    }),
                    n.jsx("div", {
                      className: "mt-2 max-h-72 overflow-y-auto space-y-0.5",
                      children: result.newMasters.map((m) =>
                        n.jsxs("div", {
                          children: [
                            n.jsx("span", { className: "font-mono font-semibold", children: m.code }),
                            " — ",
                            m.name,
                            n.jsxs("span", { className: "text-slate-500", children: [" (", PERSPECTIVE_LABEL[m.perspective] || m.perspective, ")"] }),
                          ],
                        }, m.code)
                      ),
                    }),
                  ],
                }),
              skipped.length > 0 &&
                n.jsxs("div", {
                  className: "bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800",
                  children: [
                    n.jsx("div", { className: "font-semibold mb-1", children: "Sheet dilewati:" }),
                    n.jsx("ul", {
                      className: "list-disc list-inside space-y-0.5",
                      children: skipped.map((s, i) =>
                        n.jsxs("li", { children: [n.jsx("strong", { children: s.sheet }), " — ", s.reason] }, i)
                      ),
                    }),
                  ],
                }),
              rows.length > 0 &&
                n.jsx("div", {
                  className: "overflow-x-auto border border-slate-200 rounded-lg",
                  children: n.jsxs("table", {
                    className: "w-full text-xs",
                    children: [
                      n.jsx("thead", {
                        className: "bg-slate-50 text-slate-600",
                        children: n.jsxs("tr", {
                          children: [
                            n.jsx("th", { className: "px-3 py-2 text-left font-semibold", children: "#" }),
                            n.jsx("th", { className: "px-3 py-2 text-left font-semibold", children: "Sheet / Baris" }),
                            n.jsx("th", { className: "px-3 py-2 text-left font-semibold", children: "Jabatan di File" }),
                            n.jsx("th", { className: "px-3 py-2 text-left font-semibold", children: "Unit + Jabatan di Sistem" }),
                            n.jsx("th", { className: "px-3 py-2 text-right font-semibold", children: "KPI / Bobot" }),
                            n.jsx("th", { className: "px-3 py-2 text-left font-semibold", children: "Status" }),
                          ],
                        }),
                      }),
                      n.jsx("tbody", {
                        children: rows.map((r, i) => {
                          const st = STATUS[r.status] || STATUS.invalid;
                          const notes = [r.message, ...(r.warnings || [])].filter(Boolean);
                          return n.jsxs(
                            "tr",
                            {
                              className: "border-t border-slate-100 align-top",
                              children: [
                                n.jsx("td", { className: "px-3 py-2 text-slate-400", children: i + 1 }),
                                n.jsxs("td", {
                                  className: "px-3 py-2",
                                  children: [
                                    n.jsx("div", { className: "font-medium text-slate-700", children: r.sheet }),
                                    n.jsxs("div", { className: "text-slate-400", children: ["Baris ", r.rows] }),
                                  ],
                                }),
                                n.jsxs("td", {
                                  className: "px-3 py-2",
                                  children: [
                                    n.jsx("div", { className: "font-medium text-slate-800", children: r.jabatan || "(jabatan kosong)" }),
                                  ],
                                }),
                                n.jsx("td", {
                                  className: "px-3 py-2",
                                  children: r.pegawai
                                    ? n.jsxs(n.Fragment, {
                                        children: [
                                          n.jsx("div", { className: "font-medium text-slate-800", children: r.pegawai.unit_name }),
                                          n.jsx("div", { className: "text-slate-500", children: r.pegawai.jabatan }),
                                          r.matchedBy &&
                                            n.jsx("div", { className: "text-blue-600", children: MATCH_VIA[r.matchedBy] || r.matchedBy }),
                                        ],
                                      })
                                    : n.jsx("span", { className: "text-slate-400", children: "-" }),
                                }),
                                n.jsxs("td", {
                                  className: "px-3 py-2 text-right whitespace-nowrap",
                                  children: [
                                    n.jsxs("div", { className: "font-medium text-slate-800", children: [r.kpiCount, " KPI"] }),
                                    n.jsxs("div", {
                                      className: Math.abs((r.weightTotal || 0) - 100) > 0.5 ? "text-amber-600" : "text-slate-500",
                                      children: ["Bobot ", r.weightTotal],
                                    }),
                                    (r.masterNew > 0 || r.masterReused > 0) &&
                                      n.jsxs("div", {
                                        className: "text-blue-600",
                                        children: ["Master: ", r.masterReused || 0, " ada, ", r.masterNew || 0, " baru"],
                                      }),
                                  ],
                                }),
                                n.jsxs("td", {
                                  className: "px-3 py-2",
                                  children: [
                                    n.jsx("span", {
                                      className: "inline-block rounded-full border px-2 py-0.5 font-medium whitespace-nowrap " + st.cls,
                                      children: st.label,
                                    }),
                                    notes.length > 0 &&
                                      n.jsx("ul", {
                                        className: "mt-1 space-y-0.5 text-slate-500",
                                        children: notes.map((m, j) => n.jsx("li", { children: m }, j)),
                                      }),
                                  ],
                                }),
                              ],
                            },
                            r.key ?? i
                          );
                        }),
                      }),
                    ],
                  }),
                }),
            ],
          }),
        }),
    ],
  });
}

export { KpiIndividuImport };
