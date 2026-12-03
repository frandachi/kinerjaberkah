# Patch: Tambahkan UI Tabs untuk Dual Scorecard

## Masalah
File `KPIIndividu-Eform16.js` sudah punya:
- State `periodTab` untuk switch antara "lama" dan "baru"
- Data `oldPer` dan `newPer` dari API
- Logic untuk filter KPI berdasarkan periode

**TAPI tidak ada UI Tabs** untuk user bisa switch between periode!

## Solusi
Tambahkan Tabs UI component setelah mutation alert box, sebelum metric cards.

## Lokasi Patch
**File**: `/Users/pengawasan/Divisi TI/KPI Kinerja/kinerjaberkah/assets/KPIIndividu-Eform16.js`

**Line 192**, setelah block:
```javascript
...},oldPer&&newPer)&&S.jsx("div",{className:"overflow-x-auto rounded-md border border-blue-100 bg-white",...
```

**SEBELUM**:
```javascript
y&&P&&S.jsxs("div",{className:"rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 space-y-3",children:[...mutation alert...]}),K.length>0&&S.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3",children:YA.map(...)})
```

**SESUDAH** (tambahkan Tabs setelah mutation alert):
```javascript
y&&P&&S.jsxs("div",{className:"rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 space-y-3",children:[...mutation alert...]}),

// TAMBAHAN: Tabs untuk switch periode
y&&(oldPer||newPer)&&S.jsxs("div",{className:"flex items-center justify-center gap-2 py-3",children:[
  S.jsx("span",{className:"text-xs font-medium text-slate-600",children:"Tampilkan scorecard:"}),
  S.jsxs("div",{className:"inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1",role:"tablist",children:[
    oldPer&&S.jsx("button",{type:"button",role:"tab","aria-selected":periodTab==="lama",onClick:()=>setPeriodTab("lama"),className:Fe("px-4 py-1.5 text-sm font-medium rounded-md transition-all",periodTab==="lama"?"bg-white text-slate-900 shadow":"text-slate-600 hover:text-slate-900"),children:oldPer.label||"Periode Lama"}),
    newPer&&S.jsx("button",{type:"button",role:"tab","aria-selected":periodTab==="baru",onClick:()=>setPeriodTab("baru"),className:Fe("px-4 py-1.5 text-sm font-medium rounded-md transition-all",periodTab==="baru"?"bg-white text-slate-900 shadow":"text-slate-600 hover:text-slate-900"),children:newPer.label||"Periode Baru"})
  ]}),
  S.jsxs("span",{className:"text-xs text-slate-500",children:["(",periodTab==="lama"?(oldPer&&oldPer.unit_name)||"—":(newPer&&newPer.unit_name)||"—",")"]})
]}),

K.length>0&&S.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3",children:YA.map(...)})
```

## Komponen yang Perlu Ada
Pastikan import `Fe` (classnames utility, alias `cn`) sudah tersedia. Ini biasanya sudah ada di code.

## Testing
1. Login sebagai user dengan mutasi (contoh: Rinaldi Dani)
2. Buka halaman KPI Individu
3. Harus muncul **2 tombol tabs**: "Periode Lama" dan "Periode Baru"
4. Klik tabs untuk switch, metric cards dan tabel KPI harus berubah sesuai periode

## Alternative: Jika Tidak Bisa Patch Minified File
Gunakan JavaScript injection di `index.html`:

```html
<script>
// Inject tabs UI setelah DOM loaded
window.addEventListener('DOMContentLoaded', () => {
  const checkAndInject = () => {
    const mutationAlert = document.querySelector('[class*="border-blue-200"][class*="bg-blue-50"]');
    if (mutationAlert && !document.getElementById('period-tabs-injected')) {
      const tabsHTML = `
        <div id="period-tabs-injected" class="flex items-center justify-center gap-2 py-3">
          <span class="text-xs font-medium text-slate-600">Tampilkan scorecard:</span>
          <div class="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button id="tab-lama" class="px-4 py-1.5 text-sm font-medium rounded-md bg-white text-slate-900 shadow">
              Periode Lama
            </button>
            <button id="tab-baru" class="px-4 py-1.5 text-sm font-medium rounded-md text-slate-600 hover:text-slate-900">
              Periode Baru
            </button>
          </div>
        </div>
      `;
      mutationAlert.insertAdjacentHTML('afterend', tabsHTML);
      
      // Attach click handlers
      document.getElementById('tab-lama')?.addEventListener('click', () => {
        window.__setPeriodTab?.('lama');
        updateTabStyles('lama');
      });
      document.getElementById('tab-baru')?.addEventListener('click', () => {
        window.__setPeriodTab?.('baru');
        updateTabStyles('baru');
      });
    }
  };
  
  function updateTabStyles(active) {
    ['lama', 'baru'].forEach(tab => {
      const btn = document.getElementById(`tab-${tab}`);
      if (btn) {
        if (tab === active) {
          btn.className = 'px-4 py-1.5 text-sm font-medium rounded-md bg-white text-slate-900 shadow';
        } else {
          btn.className = 'px-4 py-1.5 text-sm font-medium rounded-md text-slate-600 hover:text-slate-900';
        }
      }
    });
  }
  
  // Check periodically for dynamic content
  setInterval(checkAndInject, 500);
});
</script>
```
