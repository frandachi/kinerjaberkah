(function () {
  const origRemove = Node.prototype.removeChild;
  Node.prototype.removeChild = function (child) {
    if (!child || child.parentNode !== this) return child;
    try { return origRemove.call(this, child); } catch { return child; }
  };
  const origInsert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function (node, ref) {
    if (ref && ref.parentNode !== this) return node;
    try { return origInsert.call(this, node, ref); } catch { return node; }
  };
  ["kb-eform-root", "kb-kpi-menu"].forEach((id) => {
    const el = document.getElementById(id);
    if (el && el.parentNode) {
      try { el.parentNode.removeChild(el); } catch {}
    }
  });
})();

(async function () {
  // Single AuthContext: always load canon AQ only.
  // Hanya bust cache file kritis saat VERSION berubah — jangan unduh ulang
  // puluhan MB (MonthLine 650KB, dll) di setiap deploy.
  const BASE = "/kinerjaberkah/assets/";
  const CANON = "index-CdyJlLvAQ.js";
  const VERSION = "20261231a";
  try { localStorage.removeItem("kb_periode_settings"); } catch {}
  const LS_KEY = "kb_index_cache_v";

  // Minimal set: auth canon + modul yang sering salah-cache setelah deploy satuan/target
  const SHIMS = [
    BASE + CANON,
    BASE + "index-CdyJlLvO.js",
    BASE + "Login-OMbfbvvI.js",
    BASE + "boot-20260918b.js",
    BASE + "kpi-units-Bpgxx_sX.js",
    BASE + "kpi-polarity-Zero02.js",
    BASE + "kpi-polarity-Zero01.js",
    BASE + "kpi-scoring-Zero01.js",
    BASE + "KpiManagement-Catalog07.js",
    BASE + "KpiIndeksPredikatTable-Fit01.js",
    BASE + "KPIIndividu-MonthLine03.js",
    BASE + "KPIIndividuManage-Manual05.js",
    BASE + "KPIIndividu-PerfList01.js",
    BASE + "Panduan-D7yiiD2P.js",
    BASE + "MasterKpiDrilldown-B3zr33X-.js",
    BASE + "kpi-scoring-Zero03.js",
    BASE + "kpi-summary-Zero03.js",
    BASE + "DeleteConfirmDialog-Manual14.js",
    BASE + "DeleteConfirmDialog-Manual07.js",
    BASE + "DeleteConfirmDialog-Manual08.js",
    BASE + "popover-kM9QbBAg.js",
    BASE + "select-BgJbFb_v.js",
    BASE + "KPIUnitKantor-Pemimpin01.js",
    BASE + "KPIUnit-Score01.js",
    BASE + "Scorecard-B7oCx77H.js",
    BASE + "kpi-individu-export-Core01.js",
    BASE + "LaporanAnalisis-Export04.js",
    BASE + "LaporanAnalisis-Export03.js",
    BASE + "kpi-summary-zp-GQLPf.js",
    BASE + "OKRJabatan-PerfList01.js",
    BASE + "Dashboard-Score01.js",
    BASE + "KonsolidasiUnit-Wrap01.js",
    BASE + "LogTrails-BmrWg88-.js",
    BASE + "WorkflowApproval-VUKbk4mY.js",
    BASE + "KPIIndividu-MonthLine04.js",
    BASE + "kpi-individu-import-Npp02.js",
    BASE + "PeriodeKalender-BOjB9NAe.js",
    BASE + "kpi-individu-parser-Npp01.js",
    BASE + "Dashboard-Score01.js",
    BASE + "orgLevel-DzZJ66Xo.js",
    BASE + "UploadExcel-NppMatch02.js",
    BASE + "unit-kantor-DMQ7qF6z.js",
    BASE + "DataPegawai-PermUnit01.js",
    BASE + "ui-design-system-20261230.css",
    BASE + "ui-motion-20261230.js",
  ];

  function refreshShims() {
    // Fire-and-forget, jangan block render
    SHIMS.forEach((u) => {
      try { fetch(u, { cache: "reload", credentials: "same-origin" }).catch(() => null); } catch {}
    });
  }

  let versionChanged = false;
  try {
    const prev = localStorage.getItem(LS_KEY);
    if (prev !== VERSION) {
      versionChanged = true;
      localStorage.setItem(LS_KEY, VERSION);
      // Bersihkan cache polaritas lama agar band Master terbaru (mis. Minimize B 40/60/80/120)
      // selalu di-refetch dari /parameters/polaritas, bukan dari salinan localStorage lama.
      try { localStorage.removeItem("kb_polaritas"); } catch {}
      if (prev) {
        try { await Promise.all(SHIMS.map((u) => fetch(u, { cache: "reload", credentials: "same-origin" }).catch(() => null))); } catch {}
        location.reload();
        return;
      }
      refreshShims();
    }
  } catch {}

  // Soft path: langsung mount — jangan no-cache fetch yang menunda login/app
  // Jangan pakai ?v= di import (bisa dual AuthContext / modul dobel).
  const canon = await import("./" + CANON);
  try {
    const viaO = await import("./index-CdyJlLvO.js").catch(() => null);
    if (viaO && viaO.u && canon.u && viaO.u !== canon.u) {
      const k = "kb_auth_dual_reload";
      if (sessionStorage.getItem(k) !== VERSION) {
        sessionStorage.setItem(k, VERSION);
        refreshShims();
        location.reload();
        return;
      }
    }
  } catch {}

  canon.m();
})();
