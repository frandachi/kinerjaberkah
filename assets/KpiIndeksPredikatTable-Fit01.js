import{r as React,j as e}from"./ui-Bxdhc9mB.js";
import{u as useQuery}from"./query-7fhvqgVT.js";
import{C as d,c as n}from"./card-jQ2tvwnD.js";
import{c as a,a as api}from"./index-CdyJlLvAQ.js";

const A=["< 60%","≥ 60% s.d. < 100%","≥ 100% s.d. < 105%","≥ 105% s.d. ≤ 110%","> 110%"];
const B=["< 80%","≥ 80% s.d. < 100%","≥ 100% s.d. < 110%","≥ 110% s.d. ≤ 120%","> 120%"];
const C=["< 60%","≥ 60% s.d. < 100%","≥ 100% s.d. < 120%","≥ 120% s.d. ≤ 140%","> 140%"];
const predikat=[
  {indeks:1,predikat:"Kurang",badge:"bg-red-600 text-white"},
  {indeks:2,predikat:"Cukup",badge:"bg-orange-500 text-white"},
  {indeks:3,predikat:"Baik",badge:"bg-green-100 text-green-900"},
  {indeks:4,predikat:"Sangat Baik",badge:"bg-green-500 text-white"},
  {indeks:5,predikat:"Istimewa",badge:"bg-green-800 text-white"},
];
const c=predikat.map((s,i)=>({...s,pencapaian:A[i],className:s.badge,status:s.predikat,dot:"",maxA:A[i],maxB:B[i],maxC:C[i]}));

const FALLBACK_ROWS=[
  {nama:"Maximize A",skor:A,formula:"Aktual / Target × 100%",contoh:"Laba, pertumbuhan kredit, Col 1 kredit cair < 1 tahun"},
  {nama:"Maximize B",skor:B,formula:"Aktual / Target × 100%",contoh:"Kinerja supporting, tindak lanjut temuan"},
  {nama:"Maximize C",skor:C,formula:"Aktual / Target × 100%",contoh:"Indeks kepuasan pelanggan. Target 3"},
  {nama:"Minimize A",skor:["< 60%","≥ 60% s.d. < 100%","≥ 100% s.d. < 110%","≥ 110% s.d. ≤ 120%","> 120%"],formula:"IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(T))",contoh:"Cost of fund, biaya ATK, air, listrik, BBM, konsumsi, rapat"},
  {nama:"Minimize B",skor:["< 40%","≥ 40% s.d. < 60%","≥ 60% s.d. < 80%","≥ 80% s.d. ≤ 120%","> 120%"],formula:"Target / Aktual × 100%",contoh:"Peringkat TKS, GCG. Target 2"},
  {nama:"Minimize C",skor:["> 1%","> 0,25% s.d. ≤ 1%","> 0% s.d. ≤ 0,25%","= 0%","< 0%"],formula:"Aktual − Target",contoh:"Rasio NPL Gross"},
  {nama:"Minimize D",skor:["> 50","> 10 s.d. ≤ 50","> 0 s.d. ≤ 10","= 0","-"],formula:"Aktual − Target",contoh:"KPI Denda / Kerugian Regulator (Target 0)"},
  {nama:"Faster is better",skor:["< 80%","≥ 80% s.d. < 100%","≥ 100% s.d. < 110%","≥ 110% s.d. ≤ 120%","> 120%"],formula:"Target waktu / Aktual waktu × 100%",contoh:"SLA. Berlaku tahun 2027"},
];

const nilaiFallback=[
  ["4,51 – 5,00","Istimewa","Hijau Tua"],
  ["3,76 – 4,50","Sangat Baik","Hijau"],
  ["2,51 – 3,75","Baik","Hijau Muda"],
  ["1,51 – 2,50","Cukup Baik","Orange"],
  ["0,00 – 1,50","Kurang","Merah"],
];
const th="px-2 py-2 font-bold text-slate-800 leading-tight whitespace-nowrap";
const td="px-2 py-2 text-slate-700 align-top";
const nilaiWarna={Merah:{backgroundColor:"#DC2626",color:"#fff"},Orange:{backgroundColor:"#F97316",color:"#fff"},"Hijau Muda":{backgroundColor:"#90EE90",color:"#14532d"},Hijau:{backgroundColor:"#22C55E",color:"#fff"},"Hijau Tua":{backgroundColor:"#00A651",color:"#fff"}};

function kbNumId(v){
  const n=Number(String(v??"").replace(",","."));
  if(!Number.isFinite(n))return String(v??"");
  return String(Math.round(n*100)/100).replace(".",",");
}

function kbPolFormula(rumus,kode){
  const r=String(rumus||"").toLowerCase();
  const k=String(kode||"").toLowerCase();
  if(k==="minimize_a")return"IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(T))";
  if(r==="maximize")return"Aktual / Target × 100%";
  if(r==="minimize")return"Target / Aktual × 100%";
  if(r==="faster")return"Target waktu / Aktual waktu × 100%";
  if(r==="stabilize")return"Aktual − Target";
  if(r==="range")return"90%–110% dihitung 100%";
  return r||"—";
}

function kbPolBands(row){
  const kode=String(row.kode||"").toLowerCase();
  const rumus=String(row.rumus||"").toLowerCase();
  if(rumus==="stabilize"){
    const mid=kbNumId(row.batas2);
    const high=kbNumId(row.batas3);
    // Minimize D (Target 0): tampilkan tanpa % agar selaras Master
    if(kode==="minimize_d"){
      return[`> ${high}`,`> ${mid} s.d. ≤ ${high}`,`> 0 s.d. ≤ ${mid}`,"= 0","-"];
    }
    return[`> ${high}%`,`> ${mid}% s.d. ≤ ${high}%`,`> 0% s.d. ≤ ${mid}%`,"= 0%","< 0%"];
  }
  const b=[row.batas2,row.batas3,row.batas4,row.batas5].map(kbNumId);
  return[`< ${b[0]}%`,`≥ ${b[0]}% s.d. < ${b[1]}%`,`≥ ${b[1]}% s.d. < ${b[2]}%`,`≥ ${b[2]}% s.d. ≤ ${b[3]}%`,`> ${b[3]}%`];
}

/** Urutan tampilan matriks: Max A/B/C → Min A/B/C/D → Faster (Minimize D jangan di bawah Faster). */
const POL_ORDER=["maximize_a","maximize_b","maximize_c","minimize_a","minimize_b","minimize_c","minimize_d","faster"];
function polSortKey(row){
  const kode=String(row.kode||"").trim().toLowerCase();
  const idx=POL_ORDER.indexOf(kode);
  if(idx>=0)return idx;
  return 100+(Number(row.urutan)||0);
}

function rowsFromPolaritas(list){
  if(!Array.isArray(list)||!list.length)return FALLBACK_ROWS;
  // Pastikan kode inti (termasuk minimize_d) selalu ada meski hilang di API
  const byKode=new Map();
  for(const row of list){
    const kode=String(row.kode||"").trim().toLowerCase();
    if(kode)byKode.set(kode,row);
  }
  const fallbackByName={
    "maximize a":{kode:"maximize_a",nama:"Maximize A",rumus:"maximize",batas2:60,batas3:100,batas4:105,batas5:110,keterangan:FALLBACK_ROWS[0].contoh,urutan:1},
    "maximize b":{kode:"maximize_b",nama:"Maximize B",rumus:"maximize",batas2:80,batas3:100,batas4:110,batas5:120,keterangan:FALLBACK_ROWS[1].contoh,urutan:2},
    "maximize c":{kode:"maximize_c",nama:"Maximize C",rumus:"maximize",batas2:60,batas3:100,batas4:120,batas5:140,keterangan:FALLBACK_ROWS[2].contoh,urutan:3},
    "minimize a":{kode:"minimize_a",nama:"Minimize A",rumus:"minimize",batas2:60,batas3:100,batas4:110,batas5:120,keterangan:FALLBACK_ROWS[3].contoh,urutan:4},
    "minimize b":{kode:"minimize_b",nama:"Minimize B",rumus:"minimize",batas2:40,batas3:60,batas4:80,batas5:120,keterangan:FALLBACK_ROWS[4].contoh,urutan:5},
    "minimize c":{kode:"minimize_c",nama:"Minimize C",rumus:"stabilize",batas2:0.25,batas3:1,batas4:2,batas5:3,keterangan:FALLBACK_ROWS[5].contoh,urutan:6},
    "minimize d":{kode:"minimize_d",nama:"Minimize D",rumus:"stabilize",batas2:10,batas3:50,batas4:999,batas5:999,keterangan:FALLBACK_ROWS[6].contoh,urutan:7},
    "faster is better":{kode:"faster",nama:"Faster is better",rumus:"faster",batas2:80,batas3:100,batas4:110,batas5:120,keterangan:FALLBACK_ROWS[7].contoh,urutan:8},
  };
  if(!byKode.has("minimize_d")){
    byKode.set("minimize_d",fallbackByName["minimize d"]);
  }
  for(const [kode,fb] of Object.entries({
    maximize_a:fallbackByName["maximize a"],
    maximize_b:fallbackByName["maximize b"],
    maximize_c:fallbackByName["maximize c"],
    minimize_a:fallbackByName["minimize a"],
    minimize_b:fallbackByName["minimize b"],
    minimize_c:fallbackByName["minimize c"],
    faster:fallbackByName["faster is better"],
  })){
    if(!byKode.has(kode))byKode.set(kode,fb);
  }
  return [...byKode.values()]
    .sort((x,y)=>polSortKey(x)-polSortKey(y)||String(x.nama||"").localeCompare(String(y.nama||""),"id"))
    .map((row)=>({
      nama:row.nama||row.kode||"—",
      skor:kbPolBands(row),
      formula:kbPolFormula(row.rumus,row.kode),
      contoh:row.keterangan||"—",
      kode:row.kode,
    }));
}

function nilaiRows(){
  try{
    const cached=JSON.parse(localStorage.getItem("kb_nilai_akhir")||"null");
    if(Array.isArray(cached)&&cached.length){
      return cached
        .slice()
        .sort((a,b)=>Number(b.nilai_min)-Number(a.nilai_min))
        .map((r)=>{
          const min=kbNumId(r.nilai_min);
          const max=kbNumId(r.nilai_max);
          return[`${min} – ${max}`,r.kategori||"—",r.warna||""];
        });
    }
  }catch(_){}
  return nilaiFallback;
}

function rememberPolaritas(rows){
  try{
    localStorage.setItem("kb_polaritas",JSON.stringify((rows||[]).map((a)=>({
      kode:a.kode,nama:a.nama,rumus:a.rumus,skala:a.skala,
      batas2:a.batas2,batas3:a.batas3,batas4:a.batas4,batas5:a.batas5,
    }))));
  }catch(_){}
}

function o({className:s,headerClassName:l="bg-slate-800",showContoh:show=true}){
  const {data:polList}=useQuery({
    queryKey:["polaritas"],
    queryFn:async()=>{
      const rows=await (typeof api.getPolaritas==="function"?api.getPolaritas():api.get("/parameters/polaritas")).catch(()=>[]);
      const list=Array.isArray(rows)?rows:[];
      rememberPolaritas(list);
      return list;
    },
    staleTime:60_000,
  });
  const rows=React.useMemo(()=>rowsFromPolaritas(polList),[polList]);
  const nilai=React.useMemo(()=>nilaiRows(),[polList]);

  return e.jsxs(d,{className:a("border border-slate-200 shadow-sm overflow-hidden h-full",s),children:[
    e.jsx("div",{className:a(l,"text-white px-3 py-2.5 text-center font-semibold text-xs tracking-wide uppercase leading-snug"),children:"Matriks Skor & Polarisasi KPI"}),
    e.jsxs(n,{className:"p-0 space-y-0",children:[
      e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:a("w-full text-[11px]",show?"min-w-[880px]":""),children:[
        e.jsx("thead",{children:e.jsxs("tr",{className:"border-b border-slate-200 bg-slate-50",children:[
          e.jsx("th",{className:a(th,"text-left"),children:"Polarisasi"}),
          [1,2,3,4,5].map((k)=>e.jsxs("th",{className:a(th,"text-left"),children:["Skor ",k]},k)),
          e.jsx("th",{className:a(th,"text-left"),children:"Formula"}),
          show&&e.jsx("th",{className:a(th,"text-left"),children:"Contoh KPI"}),
        ]})}),
        e.jsx("tbody",{children:rows.map((t)=>e.jsxs("tr",{className:"border-b border-slate-100",children:[
          e.jsx("td",{className:a(td,"font-semibold text-slate-800 whitespace-nowrap"),children:t.nama}),
          t.skor.map((cell,idx)=>e.jsx("td",{className:a(td,"whitespace-nowrap tabular-nums"),children:cell},idx)),
          e.jsx("td",{className:a(td,"whitespace-nowrap"),children:t.formula}),
          show&&e.jsx("td",{className:td,children:t.contoh}),
        ]},t.kode||t.nama))}),
      ]})}),
      e.jsxs("div",{className:"border-t px-3 py-3",children:[
        e.jsx("p",{className:"text-[11px] font-semibold text-slate-700 mb-2",children:"Kriteria nilai akhir"}),
        e.jsx("table",{className:"w-full text-[11px] max-w-md",children:e.jsxs("tbody",{children:nilai.map((v)=>e.jsxs("tr",{className:"border-b border-slate-100 last:border-0",children:[
          e.jsx("td",{className:"py-1 pr-3 tabular-nums text-slate-700",children:v[0]}),
          e.jsx("td",{className:"py-1 pr-3",children:e.jsx("span",{className:"inline-block rounded px-2 py-0.5 font-bold",style:nilaiWarna[v[2]]||{backgroundColor:"#e2e8f0",color:"#334155"},children:v[1]})}),
          e.jsx("td",{className:"py-1 text-slate-500",children:v[2]}),
        ]},v[0]+v[1]))})}),
      ]}),
      e.jsx("p",{className:"px-3 pb-3 text-[10px] text-slate-500 leading-snug",children:"Rentang skor mengikuti Master KPI → Polaritas. Skor 5 Minimize B = pencapaian di atas 120%. Skor 1 Faster is better = di bawah 80%."}),
    ]}),
  ]});
}

export{c as I,o as K};
