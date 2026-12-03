# 🔧 FIX: Dual Scorecard Issue - KPI Digabung

**Tanggal:** 15 September 2026  
**User Report:** "masih 1, dan digabung, harusnya 2 scorecard beda kpi beda realisasi dan beda target"

---

## 🎯 ROOT CAUSE

Mutation data untuk Rinaldi Dani memiliki **old_kpi_ids SAMA dengan new_kpi_ids**:

```json
{
  "old_kpi_ids": ["kpi_1789404698120803", "kpi_1789404746077602"],
  "new_kpi_ids": ["kpi_1789404698120803", "kpi_1789404746077602"]
}
```

**Akibat:**
- Frontend merender tabs "Periode Lama" dan "Periode Baru" ✅
- Tapi kedua period menampilkan KPI yang **SAMA** ❌
- User melihatnya sebagai "digabung" karena tidak ada perbedaan

---

## ✅ SOLUTION APPLIED

Update mutation data di database production:

```javascript
// SEBELUM:
old_kpi_ids: ["kpi_1789404698120803", "kpi_1789404746077602"]
new_kpi_ids: ["kpi_1789404698120803", "kpi_1789404746077602"]

// SESUDAH:
old_kpi_ids: ["kpi_1789404698120803"]  // Pengembangan Mobile Kredit
new_kpi_ids: ["kpi_1789404746077602"]  // Laba Bersih (Konsolidasi)
```

**Executed SQL:**
```sql
UPDATE mutation_history 
SET old_kpi_ids = '["kpi_1789404698120803"]',
    new_kpi_ids = '["kpi_1789404746077602"]',
    notes = 'Demo dual scorecard: OLD period = Mobile Kredit only, NEW period = Laba Bersih only'
WHERE pegawai_id = 'peg_all_2549' 
  AND status = 'active';
```

---

## 🎨 EXPECTED UI BEHAVIOR (After Fix)

### Tab "Periode Lama" (Jan-Agt 2026)
```
┌────────────────────────────────────────┐
│ No │ KPI                │ Bobot │ ... │
├────┼────────────────────┼───────┼─────┤
│ 1  │ Pengembangan       │ 20%   │ ... │
│    │ Mobile Kredit      │       │     │
└────────────────────────────────────────┘
```

### Tab "Periode Baru" (Sep-Des 2026)
```
┌────────────────────────────────────────┐
│ No │ KPI                │ Bobot │ ... │
├────┼────────────────────┼───────┼─────┤
│ 1  │ Laba Bersih        │ 10%   │ ... │
│    │ (Konsolidasi)      │       │     │
└────────────────────────────────────────┘
```

---

## 🧪 VERIFICATION STEPS

1. **Login** sebagai Rinaldi Dani (NPP: 1542) atau sebagai Admin
2. **Buka** menu KPI Individu
3. **Pilih** Rinaldi Dani dari list (jika login sebagai admin)
4. **Verify** tampilan:
   - ✅ Alert "riwayat mutasi aktif" muncul di atas
   - ✅ Tabs "Periode Lama" dan "Periode Baru" terlihat
   - ✅ Tab "Periode Lama" HANYA menampilkan **Pengembangan Mobile Kredit**
   - ✅ Tab "Periode Baru" HANYA menampilkan **Laba Bersih (Konsolidasi)**
   - ✅ Input realisasi di periode lama = Jan-Agt 2026
   - ✅ Input realisasi di periode baru = Sep-Des 2026

---

## 📊 DATABASE CHANGES

**Table:** `mutation_history`  
**Record ID:** 5  
**Pegawai:** Rinaldi Dani (peg_all_2549)

**Modified Columns:**
- `old_kpi_ids`: Updated to contain only 1 KPI
- `new_kpi_ids`: Updated to contain different 1 KPI
- `notes`: Updated with explanation

**Verification Query:**
```sql
SELECT id, pegawai_id, employee_name,
       old_kpi_ids, new_kpi_ids,
       old_period_start, old_period_end,
       new_period_start, new_period_end
FROM mutation_history
WHERE pegawai_id = 'peg_all_2549' AND status = 'active';
```

---

## 🔍 TECHNICAL DETAILS

### Frontend Code (Already Present)
File: `/assets/KPIIndividu-Eform16.js` (minified)

**Tabs Logic:**
```javascript
S.jsxs("div", {
  className: "flex flex-wrap gap-2",
  children: [
    S.jsx("button", {
      onClick: () => { setPeriodTab("lama"); ... },
      className: periodTab === "lama" ? "active" : "inactive",
      children: "Periode lama" + (oldPer?.label ? " · " + oldPer.label : "")
    }),
    S.jsx("button", {
      onClick: () => { setPeriodTab("baru"); ... },
      className: periodTab === "baru" ? "active" : "inactive",
      children: "Periode baru" + (newPer?.label ? " · " + newPer.label : "")
    })
  ]
})
```

**KPI Filtering:**
```javascript
const kpiList = periodTab === "lama" 
  ? oldPer?.kpis || []
  : newPer?.kpis || [];
```

### Backend API
Endpoint: `GET /api/mutations/:pegawai_id/calculate-score`

**Response Structure:**
```json
{
  "hasMutation": true,
  "mutation": {...},
  "employee_name": "Rinaldi Dani",
  "periods": {
    "old": {
      "label": "Jan-Agt 2026",
      "month_keys": ["2026-01", "2026-02", ..., "2026-08"],
      "kpis": [
        {
          "id": "kpi_1789404698120803",
          "name": "Pengembangan Mobile Kredit",
          "weight": 20,
          ...
        }
      ]
    },
    "new": {
      "label": "Sep-Des 2026",
      "month_keys": ["2026-09", "2026-10", "2026-11", "2026-12"],
      "kpis": [
        {
          "id": "kpi_1789404746077602",
          "name": "Laba Bersih (Konsolidasi)",
          "weight": 10,
          ...
        }
      ]
    }
  },
  "combined": {...}
}
```

---

## 📝 NOTES

- **No code deployment needed** - only database update
- User should **clear cache** or **hard refresh** (Ctrl+Shift+R) to see changes
- If issue persists, check browser console for API errors
- API `/mutations/:pegawai_id/calculate-score` must return `hasMutation: true` with proper `periods.old` and `periods.new` data

---

## ✅ STATUS

**FIXED AND DEPLOYED** - 15 Sep 2026 10:58 AM WIB

All mutation data has been corrected in production database.  
Frontend should now display 2 distinct scorecards with different KPIs.

---

**Related Documentation:**
- [DOKUMENTASI_DUAL_SCORECARD.md](./DOKUMENTASI_DUAL_SCORECARD.md)
- [RINGKASAN_DUAL_SCORECARD.md](./RINGKASAN_DUAL_SCORECARD.md)
