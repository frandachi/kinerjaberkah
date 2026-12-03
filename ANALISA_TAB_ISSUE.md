# ANALISA MASALAH: Dual Scorecard Tidak Muncul

**Tanggal**: 15 September 2026  
**User Report**: Rinaldi Dani - hanya muncul 1 scorecard, bukan 2  
**Status**: 🔍 INVESTIGATING

---

## 🐛 Masalah yang Dilaporkan

### Screenshot Evidence:
User "Rinaldi Dani · riwayat mutasi aktif" menunjukkan:
- ✅ Ada indikator mutasi aktif
- ✅ Ada badge "Periode lama: Jan-Ags" dan "Periode baru: Sep"
- ❌ **TIDAK ada 2 tab terpisah** untuk scorecard
- ❌ Semua KPI ditampilkan dalam **1 tabel gabungan** saja

### Expected Behavior:
```
┌──────────────────────────────────────┐
│ [📊 Scorecard Lama] [📊 Scorecard Baru] │  ← TAB SWITCHER
│   Jan-Ags            Sep               │
└──────────────────────────────────────┘

Klik tab → Show KPI yang berbeda
```

### Actual Behavior:
```
┌──────────────────────────────────────┐
│ Periode lama: Jan-Ags [Periode baru: Sep] │  ← BADGE saja
└──────────────────────────────────────┘

Semua KPI dalam 1 tabel (no separation)
```

---

## 🔍 Possible Root Causes

### 1. **Frontend Issue: Tab Component Tidak Dirender**
**Probability**: 🔴 HIGH

**Evidence**:
- Code di `KPIIndividu-Eform16.js` menunjukkan ada variable `periodTab`, `oldPer`, `newPer`
- Tapi UI component mungkin tidak render tab visual
- Mungkin hanya render badge/label tanpa interactive tab

**Verification Needed**:
```bash
# Check if calculate-score API returns proper data
curl -X GET 'http://berkah.proxy/api/mutations/PEGAWAI_ID/calculate-score' \
  -H 'Authorization: Bearer TOKEN'

# Expected response should have:
# - hasMutation: true
# - periods.old.kpis: [...]
# - periods.new.kpis: [...]
```

---

### 2. **Data Issue: Mutation Tidak Properly Configured**
**Probability**: 🟡 MEDIUM

**Possible Issues**:
- `old_kpi_ids` atau `new_kpi_ids` = null/empty
- Status bukan 'active'
- Period dates salah/overlap

**Verification**:
```sql
SELECT 
  pegawai_id,
  employee_name,
  status,
  JSON_LENGTH(old_kpi_ids) AS old_count,
  JSON_LENGTH(new_kpi_ids) AS new_count,
  old_period_start,
  old_period_end,
  new_period_start,
  new_period_end
FROM mutation_history 
WHERE employee_name LIKE '%Rinaldi%';
```

**Expected**:
- status = 'active' ✅
- old_count > 0 ✅
- new_count > 0 ✅
- Periods tidak overlap ✅

---

### 3. **Cache Issue: UI Assets Lama Masih Loaded**
**Probability**: 🟡 MEDIUM

**Symptoms**:
- User sudah refresh tapi UI tidak berubah
- Browser masih load assets lama dari cache
- Service worker intercept requests

**Solutions**:
A. **Update `index.html` dengan cache busting**:
```html
<!-- Current -->
<script src="/kinerjaberkah/assets/boot-20260914w.js?v=fixsave1"></script>
<link href="/kinerjaberkah/assets/index-CdyJlLvAQ.js">

<!-- Should be -->
<script src="/kinerjaberkah/assets/boot-20260914w.js?v=dual-tab-fix"></script>
<link href="/kinerjaberkah/assets/index-CdyJlLvAQ.js?v=dual-tab-fix">
```

B. **Hard refresh instructions**:
- Chrome/Edge: `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)
- Firefox: `Ctrl+F5`
- Clear cache: DevTools → Application → Clear Storage

C. **Server-side cache headers**:
```javascript
// In server/index.js for /kinerjaberkah/assets/*
res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
res.setHeader('Pragma', 'no-cache');
res.setHeader('Expires', '0');
```

---

### 4. **Source Code Issue: Feature Incomplete**
**Probability**: 🔴 HIGH

**Finding**:
- Source code (`.tsx`/`.jsx`) TIDAK ada di repository
- Hanya compiled/minified code di `assets/`
- Tidak bisa edit/rebuild UI

**Implications**:
- Tab switcher mungkin belum di-implement di source
- Yang ada hanya logic untuk detect mutation + badge
- Perlu source code asli untuk add tab component

**Where is Source Code?**
Kemungkinan lokasi:
1. ❓ Development machine terpisah
2. ❓ Git branch lain
3. ❓ Private repository lain

---

## 🔧 Troubleshooting Steps

### Step 1: Verify Mutation Data
```bash
cd "/Users/pengawasan/Divisi TI/KPI Kinerja/kinerjaberkah"
./debug-rinaldi-mutation.sh
```

**Check**:
- ✅ Mutation exists dan status='active'
- ✅ old_kpi_ids dan new_kpi_ids populated
- ✅ KPI count > 0 untuk both periods

---

### Step 2: Test API Endpoint
```bash
# Get pegawai_id from Step 1 output
PEGAWAI_ID="peg_xxx"

# Test calculate-score
curl -X GET \
  "http://berkah.proxy/api/mutations/${PEGAWAI_ID}/calculate-score" \
  -H "Authorization: Bearer TOKEN" \
  | jq '.'
```

**Expected Response**:
```json
{
  "hasMutation": true,
  "periods": {
    "old": {
      "kpis": [
        { "id": "kpi_111", "name": "KPI Lama 1" },
        { "id": "kpi_222", "name": "KPI Lama 2" }
      ],
      "month_keys": ["202601", "202602", ...],
      "label": "Jan - Ags 2026"
    },
    "new": {
      "kpis": [
        { "id": "kpi_444", "name": "KPI Baru 1" },
        { "id": "kpi_555", "name": "KPI Baru 2" }
      ],
      "month_keys": ["202609"],
      "label": "Sep 2026"
    }
  }
}
```

---

### Step 3: Check Browser Console
```
1. Open browser DevTools (F12)
2. Go to Console tab
3. Look for errors:
   - React rendering errors
   - API fetch errors
   - Missing components
4. Go to Network tab
5. Filter: XHR/Fetch
6. Find request to: /api/mutations/.../calculate-score
7. Check response data
```

---

### Step 4: Clear Cache Completely
```bash
# Method 1: Hard Refresh
Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)

# Method 2: DevTools
F12 → Application → Clear Storage → Clear site data

# Method 3: Incognito Mode
Open in incognito/private window to bypass all cache
```

---

## 🎯 Solusi Berdasarkan Root Cause

### Jika Masalah = **Cache** ✅ EASY FIX
```bash
# 1. Update index.html dengan new version
# 2. Deploy ke production
# 3. User hard refresh (Ctrl+Shift+R)
```

### Jika Masalah = **Data** ✅ MEDIUM FIX
```bash
# 1. Check mutation_history table
# 2. Fix data if needed (update old_kpi_ids, new_kpi_ids)
# 3. User refresh page
```

### Jika Masalah = **UI Not Implemented** ❌ HARD FIX
```
NEED:
1. Source code (.tsx/.jsx files)
2. Implement tab switcher component
3. Rebuild with Vite
4. Deploy new assets

CANNOT FIX without source code!
```

---

## 📋 Immediate Actions

### Action 1: Run Debug Script
```bash
./debug-rinaldi-mutation.sh
```
**Purpose**: Verify mutation data is correct

### Action 2: Check API Response
```bash
# Use browser DevTools → Network tab
# Or use curl with actual token
```
**Purpose**: Verify backend returns proper dual scorecard data

### Action 3: Cache Busting Test
```bash
# Update index.html version query string
# Force browser to reload fresh assets
```
**Purpose**: Rule out cache as the issue

---

## 🚨 CRITICAL QUESTION

**WHERE IS THE SOURCE CODE?**

Without source `.tsx`/`.jsx` files, we CANNOT:
- ❌ Add tab switcher component
- ❌ Fix UI rendering logic
- ❌ Rebuild and deploy

**NEED TO FIND**:
- Development repository
- Build machine/environment
- Original React/Vue source files

---

**Next Steps**:
1. ✅ Run `debug-rinaldi-mutation.sh`
2. ✅ Check API response
3. ✅ Try cache busting
4. ❓ **LOCATE SOURCE CODE** (critical!)

---

**Prepared by**: AI Assistant  
**Date**: 15 September 2026  
**Status**: 🔍 INVESTIGATION IN PROGRESS
