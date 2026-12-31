import{r as g,j as a,d as kbDom}from"./ui-Bxdhc9mB.js";import{I as c,B as T,a as j}from"./index-CdyJlLvAQ.js";import{u as y}from"./query-7fhvqgVT.js";import{g as H,C as L,D as O,i as R,U as UNIT_MAP}from"./unit-kantor-DMQ7qF6z.js";import{D as $,a as G,b as J,c as Q,d as z}from"./dialog-C7q5Ayci.js";import{L as d}from"./label-BZL7aJ1G.js";import{S as m,a as x,b as v,c as b,d as o}from"./select-BgJbFb_v.js";import{A as W,a as X,b as Y,c as Z,d as ee,e as ae,f as te,g as ie}from"./alert-dialog-wjszyc00.js";import{P as Pop,a as PopTrig,b as PopCont,C as Cmd,c as CmdInput,d as CmdList,e as CmdEmpty,f as CmdGroup,g as CmdItem}from"./popover-kM9QbBAg.js";import{c as computeAch,i as kbIndeks}from"./kpi-polarity-Zero02.js";import{n as normUnitKind}from"./kpi-units-Bpgxx_sX.js";const re=[{value:"financial",label:"Financial"},{value:"customer",label:"Customer"},{value:"internal_process",label:"Internal Process"},{value:"learning_growth",label:"Learning & Growth"}],se=[{value:"corporate",label:"Corporate/Direksi"},{value:"divisi",label:"Divisi"},{value:"departemen",label:"Departemen"},{value:"ukk",label:"UKK"},{value:"unit",label:"Unit"},{value:"kc",label:"Cabang"},{value:"kcp",label:"Cabang Pembantu"},{value:"pegawai",label:"Pegawai / Individu"}],q={unit_type:"divisi",unit_name:"",jabatan:"",parent_kpi_id:"",parent_kpi_manual:"",objective:"",name:"",perspective:"",unit:"%",description:"",formula:"",polarity:"maximize_a",weight:"",target:"",actual:"",indeks:"",period:"Annual",status:"on_track",pic:""},KB_MONTHS=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Ags","Sep","Okt","Nov","Des"],ne=(s,u,pol)=>{const v=computeAch(u||0,s||0,pol||"maximize");return Math.round(v*10)/10},le=(s,u)=>Math.round(parseFloat(s||0)*parseFloat(u||0)/100*100)/100,kbSeedMonths=(val)=>{const o={};if(val===""||val==null)return o;const n=typeof val==="number"?val:parseFloat(String(val).replace(",","."));if(!Number.isFinite(n))return o;for(const m of KB_MONTHS)o[m]=n;return o},kbCalcIndeks=(target,actual,pol,unit,persp,satuans)=>{const ach=computeAch(parseFloat(actual)||0,parseFloat(target)||0,pol||"maximize",{unitType:unitSaveTipe(unit,satuans)});const idx=kbIndeks(ach,pol||"maximize",unitSaveTipe(unit,satuans),persp);return Number.isFinite(idx)&&idx>0?Math.round(idx*100)/100:""};
function satuanTipeOf(s){return String((s&&s.tipe)||normUnitKind(s&&s.name)||"percentage")}
function unitFormLabel(unit,satuans){
  const raw=String(unit||"").trim();
  const byName=(satuans||[]).find(x=>String(x.name||"").trim()===raw);
  if(byName&&byName.name)return byName.name;
  const tipe=normUnitKind(raw);
  const byTipe=(satuans||[]).find(x=>satuanTipeOf(x)===tipe);
  if(byTipe&&byTipe.name)return byTipe.name;
  return tipe==="currency"?"Juta Rupiah":tipe==="score"?"Indeks":tipe==="number"?"Angka":"%";
}
function unitSaveTipe(label,satuans){
  const raw=String(label||"").trim();
  const hit=(satuans||[]).find(x=>String(x.name||"").trim()===raw);
  // Persist nama satuan master (Peringkat), bukan hanya kode tipe (number),
  // supaya ganti satuan tidak "kembali" jadi Angka setelah simpan.
  if(hit&&hit.name)return String(hit.name).trim();
  return raw||normUnitKind(raw);
}


function kbPolShow(pol, unit, ps, name){
  const p0=String(pol||"maximize").trim().toLowerCase();
  if(/npl/i.test(String(name||""))&&(p0===""||p0==="maximize"||p0==="minimize")) return "minimize_c"; if(p0==="stabilize") return "minimize_c"; if(p0==="minimize") return (String(unit||"").toLowerCase()==="score"||/indeks|skor/i.test(String(unit||"")))?"minimize_b":"minimize_a";
  if(p0&&p0!=="maximize") return p0;
  if(/learning|growth|pembelajaran|\blng\b/i.test(String(ps||""))) return "maximize_c";
  const u=String(unit||"").toLowerCase();
  if(u==="score"||u.includes("indeks")||u.includes("skor")) return "maximize_b";
  return "maximize_a";
}
const KB_POL_FALLBACK=[{kode:"maximize_a",nama:"Maximize A",skala:"A"},{kode:"maximize_b",nama:"Maximize B",skala:"B"},{kode:"maximize_c",nama:"Maximize C",skala:"C"},{kode:"minimize_a",nama:"Minimize A",skala:"A"},{kode:"minimize_b",nama:"Minimize B",skala:"B"},{kode:"minimize_c",nama:"Minimize C",skala:"C"},{kode:"minimize_d",nama:"Minimize D",skala:"C"},{kode:"faster",nama:"Faster is better",skala:"B"}];
function kbPolItems(rows, current){
  const list=Array.isArray(rows)?rows:(rows&&Array.isArray(rows.data)?rows.data:[]);
  const base=list.length?list:KB_POL_FALLBACK;
  const items=base.filter(e=>e&&e.kode).map(e=>({value:e.kode,label:e.nama||e.kode}));
  if(current&&!items.some(e=>e.value===current)) items.push({value:current,label:current});
  return items;
}
function normPersp(p){const l=String(p||"").toLowerCase();return l.includes("financial")||l.includes("finansial")?"financial":l.includes("customer")||l.includes("pelanggan")?"customer":l.includes("internal")||l.includes("proses")||l.includes("process")?"internal_process":l.includes("learning")||l.includes("growth")||l.includes("people")?"learning_growth":String(p||"").trim().toLowerCase()}
function uniqByName(arr){const m=new Map;for(const x of arr||[]){const k=String(x.name||"").trim().toLowerCase();if(!k||m.has(k))continue;m.set(k,x)}return[...m.values()]}
const UNIT_ORDER=["corporate","divisi","departemen","ukk","unit","kck","kc","kcp","pegawai"];
const UNIT_LABEL={corporate:"Corporate / Direksi",divisi:"Divisi",departemen:"Departemen",ukk:"UKK",unit:"Unit",bidang:"Departemen",unit_kp:"Unit",kc:"Kantor Cabang",kcp:"Kantor Cabang Pembantu",pegawai:"Pegawai"};

function kbKpiNameKey(name){return String(name||"").trim().replace(/^-\s*/,"").toLowerCase().replace(/\s+/g," ")}
function kbLevelUnit(name,current){
  const cur=String(current||"").trim().toLowerCase();
  if(cur==="pegawai"||cur==="individu"||cur==="master")return cur;
  const u=String(name||"").trim();
  if(!u)return cur||"divisi";
  const s=u.toUpperCase();
  if(/^UKK\b/.test(s))return"ukk";
  if(/^DEPARTEMEN\b/.test(s)||/^BIDANG\b/.test(s))return"departemen";
  if(/^PROJECT\b/.test(s)||/^PROYEK\b/.test(s))return"project";
  if(/^UNIT\b/.test(s))return"unit";
  if(/^DIVISI\b/.test(s)||/^SEKRETARIAT\b/.test(s))return"divisi";
  if(/^DIREKTUR|^DIREKSI|^CORPORATE/.test(s))return"corporate";
  if(s.includes("CABANG PEMBANTU")||s.includes("CAPEM")||/^KANTOR KAS\b/.test(s))return"kcp";
  if(s.startsWith("CABANG ")||s.includes("KANTOR CABANG")||s.includes("CABANG SYARIAH")||s.includes("KOORDINATOR")||s.includes("KORDINATOR"))return"kc";
  return cur||"divisi";
}
function normalizeUnitType(ut){
  const v=String(ut||"").trim().toLowerCase();
  if(!v)return"";
  if(v==="bidang")return"departemen";
  if(v==="unit_kp")return"unit";
  if(v==="direksi"||v==="corporate / direksi"||v==="corporate/direksi")return"corporate";
  if(v==="koordinator"||v==="cabang koordinator"||v==="kantor cabang koordinator"||v==="cabang utama"||v==="utama")return"kck";
  if(v==="pembantu"||v==="cabang pembantu"||v==="kantor cabang pembantu")return"kcp";
  if(v==="cabang"||v==="kantor cabang")return"kc";
  if(v==="pegawai / individu")return"pegawai";
  return v;
}
function zdUnit(name,tipe){
  if(!tipe||tipe==="all"||tipe==="pegawai")return!0;
  const ut=normalizeUnitType(tipe);
  const key=unitDedupKey(name);
  if(!key)return!1;
  let lvl="";
  try{lvl=String(R(name)||"").trim().toLowerCase()}catch(e){lvl=""}
  // Samakan klasifikasi dengan halaman KPI Unit (inferLevelUnit):
  // Cabang Utama/koordinator = kc, dan seluruh unit HQ masuk daftar Divisi.
  if(ut==="corporate")return lvl==="corporate";
  if(ut==="divisi")return lvl==="divisi"||lvl==="project"||(O||[]).some(n=>unitDedupKey(n)===key);
  if(ut==="departemen"||ut==="ukk"||ut==="unit"||ut==="project")return lvl===ut;
  if(ut==="kck"||ut==="kc")return lvl==="kc";
  if(ut==="kcp")return lvl==="kcp";
  return!0;
}
function loadCustomUnits(){
  try{const d=JSON.parse(localStorage.getItem("kb_custom_units")||"[]");return Array.isArray(d)?d:[]}catch{return[]}
}
const KPI_INDIVIDU_HQ=["Direktur Utama","Direktur Bisnis dan Syariah","Direktur Keuangan","Direktur Teknologi dan Operasional","Direktur Kepatuhan","Departemen Hukum","Departemen Marketing Communication","Departemen Perlindungan Konsumen","UKK Commercial Business Center","UKK Internal Control Over Financial Report","Unit Keamanan dan Ketahan Siber","Unit Pengendalian Gratifikasi","Unit Usaha Syariah","Project Team Corporate Culture & Service"];
function unitDedupKey(s){
  return String(s||"").replace(/^\[[^\]]+\]\s*/,"").trim().toLowerCase()
    .replace(/\s*&\s*/g," and ")
    .replace(/\bdan\b/g,"and")
    .replace(/comercial/g,"commercial")
    .replace(/\bpelindungan\b/g,"perlindungan")
    .replace(/\bketahan\b/g,"ketahanan")
    .replace(/[^a-z0-9]+/g," ")
    .replace(/\s+/g," ")
    .trim();
}
function editDist(a,b){
  const s=String(a||""),t=String(b||"");
  if(s===t)return 0;
  const n=s.length,m=t.length;
  if(!n)return m;if(!m)return n;
  if(Math.abs(n-m)>3)return 99;
  let prev=new Array(m+1),cur=new Array(m+1);
  for(let j=0;j<=m;j++)prev[j]=j;
  for(let i=1;i<=n;i++){
    cur[0]=i;
    const ca=s.charCodeAt(i-1);
    for(let j=1;j<=m;j++){
      const cost=ca===t.charCodeAt(j-1)?0:1;
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
    }
    const tmp=prev;prev=cur;cur=tmp;
  }
  return prev[m];
}
function unitNameScore(n){
  let s=0;
  const t=String(n||"");
  if(/\bperlindungan\b/i.test(t))s+=3;
  if(/\bketahanan\b/i.test(t))s+=2;
  if(/\bcommercial\b/i.test(t))s+=1;
  if(/\bdan\b/i.test(t))s+=0.5;
  s+=Math.min(t.length,100)/200;
  return s;
}
function isNearDuplicate(a,b){
  const ka=unitDedupKey(a),kb=unitDedupKey(b);
  if(!ka||!kb)return!1;
  if(ka===kb)return!0;
  const d=editDist(ka,kb);
  const maxLen=Math.max(ka.length,kb.length);
  if(maxLen<=0)return!1;
  // beda 1–2 huruf / typo ringan pada nama unit yang sama
  if(d<=2&&d/maxLen<=0.12)return!0;
  if(d<=3&&maxLen>=28&&d/maxLen<=0.1)return!0;
  return!1;
}
function unitNameItems(unitType,direksi,hqList,cabangList,extraNames){
  const customs=loadCustomUnits();
  const priority=[
    ...(direksi||[]),
    ...(hqList||[]),
    ...(cabangList||[]).map(e=>e&&e.name?e.name:e),
    ...KPI_INDIVIDU_HQ,
    ...(extraNames||[]),
    ...customs.map(c=>c&&c.name)
  ];
  const exact=new Map;
  for(const raw of priority){
    const name=String(raw||"").trim();
    if(!name)continue;
    const key=unitDedupKey(name);
    if(!key)continue;
    if(!exact.has(key)){exact.set(key,name);continue}
    const cur=exact.get(key);
    if(unitNameScore(name)>unitNameScore(cur))exact.set(key,name);
  }
  // Tanpa fuzzy-merge: unit berbeda yang namanya mirip (mis. Lahusa/Kolang) tetap tampil.
  const merged=[...exact.values()];
  const filtered=merged.filter(n=>zdUnit(n,unitType)).sort((a,b)=>a.localeCompare(b,"id"));
  const kodeMap=new Map;
  for(const e of cabangList||[]){
    if(e&&e.name){
      kodeMap.set(unitDedupKey(e.name),e.kode);
      kodeMap.set(String(e.name).toLowerCase(),e.kode);
    }
  }
  for(const c of customs){
    if(c&&c.name&&c.kode){
      kodeMap.set(unitDedupKey(c.name),c.kode);
      kodeMap.set(String(c.name).toLowerCase(),c.kode);
    }
  }
  return filtered.map(name=>{
    const kode=kodeMap.get(unitDedupKey(name))||kodeMap.get(name.toLowerCase());
    return kode?{name,kode:String(kode)}:{name};
  });
}
function normUnitName(s){return String(s||"").replace(/^\[[^\]]+\]\s*/,"").trim().toLowerCase().replace(/\s+/g," ")}
function findUnitRec(unitName,units){const n=normUnitName(unitName);if(!n)return null;return units.find(u=>normUnitName(u.name)===n||String(u.kode)===String(unitName).trim())||null}
function resolveOrgParent(unitType,unitName,units){
  const ut=normalizeUnitType(unitType);
  if(ut==="corporate")return{mode:"none"};
  if(ut==="divisi"||ut==="departemen"||ut==="ukk"||ut==="unit")return{mode:"type",parentTypes:["corporate"]};
  if(ut==="bidang")return{mode:"type",parentTypes:["divisi"]};
  if(ut==="pegawai")return{mode:"same-unit",unitName:unitName||""};
  const cur=findUnitRec(unitName,units);
  if(!cur)return{mode:"none"};
  if(!cur.cabInduk||String(cur.cabInduk)===String(cur.kode))return{mode:"none"};
  const parent=UNIT_MAP[cur.cabInduk];
  if(!parent||!parent.name)return{mode:"none"};
  return{mode:"unit",unitName:parent.name,unitType:R(parent.name),kode:String(cur.cabInduk)};
}
function matchUnitName(a,b){return normUnitName(a)===normUnitName(b)}
function SearchCombo({value,onChange,placeholder,disabled,items,getValue,getLabel,groups,emptyText,className,allowCustom=!0,multiple=!1}){
  const[open,setOpen]=g.useState(!1);
  const[q,setQ]=g.useState("");
  const box=g.useRef(null);
  const inputRef=g.useRef(null);
  const listRef=g.useRef(null);
  g.useEffect(()=>{if(!open)return;const t=window.setTimeout(()=>{try{inputRef.current&&inputRef.current.focus()}catch(e){}},0);const onDoc=ev=>{const n=ev.target;if(box.current&&box.current.contains(n))return;setOpen(!1);setQ("")};document.addEventListener("mousedown",onDoc);return()=>{window.clearTimeout(t);document.removeEventListener("mousedown",onDoc)}},[open]);
  const list=items||[];
  const multiVals=multiple?(Array.isArray(value)?value.map(v=>String(v||"").trim()).filter(Boolean):(String(value||"").trim()?[String(value).trim()]:[])):[];
  const selected=multiple?null:list.find(it=>getValue(it)===value);
  const label=multiple?multiVals.join(", "):(selected?getLabel(selected):(typeof value==="string"?value:""));
  const pick=v=>{onChange(v);setOpen(!1);setQ("")};
  const toggle=v=>{const has=multiVals.includes(v);onChange(has?multiVals.filter(x=>x!==v):[...multiVals,v])};
  const qt=(q||"").trim().toLowerCase();
  const match=it=>{const a1=String(getLabel(it)||"").toLowerCase();const b1=String(getValue(it)||"").toLowerCase();return !qt||a1.includes(qt)||b1.includes(qt)};
  const exact=list.some(it=>String(getLabel(it)||"").trim().toLowerCase()===qt||String(getValue(it)||"").trim().toLowerCase()===qt)||(multiple&&multiVals.some(v=>v.toLowerCase()===qt));
  const useCustom=()=>{const v=(q||"").trim();if(!v)return;if(multiple){if(!multiVals.includes(v))onChange([...multiVals,v]);setQ("");return}onChange(v);setOpen(!1);setQ("")};
  const triggerCls="flex h-9 w-full items-center justify-between rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm "+(disabled?"opacity-50 cursor-not-allowed":"")+" "+(className||"");
  const flat=groups&&groups.length?groups.flatMap(gr=>(gr.items||[]).map(it=>({it,heading:gr.heading}))):list.map(it=>({it,heading:""}));
  const shown=flat.filter(x=>match(x.it));
  return a.jsxs("div",{ref:box,"data-kb-combo":"1",className:"relative z-20",children:[
    open&&!disabled?a.jsxs("div",{className:"rounded-md border border-blue-300 bg-white shadow-sm",children:[
      a.jsxs("div",{className:"flex items-center gap-1 px-2 border-b border-slate-100",children:[
        a.jsx("input",{ref:inputRef,value:q,onChange:e=>setQ(e.target.value),onKeyDown:e=>{if(e.key==="Escape"){e.preventDefault();setOpen(!1);setQ("");return}if(e.key==="Enter"&&allowCustom&&(q||"").trim()&&!exact){e.preventDefault();useCustom()}},placeholder:multiple?"Ketik untuk cari, centang lebih dari satu...":"Ketik untuk cari...",className:"h-9 w-full bg-transparent text-sm outline-none"}),
        a.jsx("button",{type:"button",className:"shrink-0 px-1 text-slate-400 hover:text-slate-700",onClick:()=>{setOpen(!1);setQ("")},children:a.jsxs("svg",{viewBox:"0 0 24 24",width:14,height:14,fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round",className:"kb-icon-x","aria-hidden":"true",children:[a.jsx("path",{d:"M18 6 6 18"}),a.jsx("path",{d:"m6 6 12 12"})]})})
      ]}),
      allowCustom&&(q||"").trim()&&!exact?a.jsx("button",{type:"button",className:"w-full text-left px-3 py-1.5 text-sm hover:bg-slate-100 border-b border-slate-100",onClick:useCustom,children:"Gunakan \""+(q||"").trim()+"\""}):null,
      a.jsx("div",{ref:listRef,className:"max-h-56 overflow-y-auto overscroll-contain p-1",onWheel:e=>e.stopPropagation(),children:shown.length?shown.map((x,i)=>{const val=getValue(x.it);const on=multiple&&multiVals.includes(val);return a.jsxs("button",{type:"button",className:"flex w-full items-center gap-2 text-left px-2 py-1.5 text-sm rounded "+(on?"bg-blue-50 text-blue-800":"hover:bg-blue-50"),onClick:()=>multiple?toggle(val):pick(val),children:[multiple?a.jsx("span",{className:"inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] "+(on?"border-blue-600 bg-blue-600 text-white":"border-slate-300 text-transparent"),children:a.jsx("svg",{viewBox:"0 0 24 24",width:12,height:12,fill:"none",stroke:"currentColor",strokeWidth:3,strokeLinecap:"round",strokeLinejoin:"round",className:"kb-icon-check","aria-hidden":"true",children:a.jsx("path",{d:"M20 6 9 17l-5-5"})})}):null,a.jsx("span",{children:getLabel(x.it)})]},String(val)+"#"+i)}):a.jsx("p",{className:"px-2 py-1.5 text-sm text-slate-500",children:emptyText||"Tidak ditemukan"})}),
      multiple&&multiVals.length?a.jsx("div",{className:"border-t border-slate-100 px-2 py-1.5 text-[11px] text-slate-500",children:multiVals.length+" jabatan dipilih"}):null
    ]}):a.jsxs("button",{type:"button",disabled:!!disabled,className:triggerCls,onClick:()=>{if(disabled)return;setOpen(!0)},children:[
      a.jsx("span",{className:"line-clamp-1 text-left flex-1 "+(label?"":"text-muted-foreground"),children:label||placeholder||"Pilih / ketik..."}),
      a.jsx("span",{className:"ml-2 opacity-50 text-xs",children:"▾"})
    ]})
  ]})}
function be({open:s,onOpenChange:u,kpi:i,onSave:_,defaultPerspective:C,initialData:P}){var F;const[t,p]=g.useState(q),[k,K]=g.useState(!1),{data:I=[]}=y({queryKey:["objectives"],queryFn:()=>j.get("/parameters/objectives"),enabled:s}),{data:f=[]}=y({queryKey:["strategies"],queryFn:()=>j.get("/parameters/strategies"),enabled:s}),{data:D=[]}=y({queryKey:["kpis","parent-cascade",t.unit_name,t.unit_type],queryFn:()=>j.get("/kpis?scope=parent-cascade&unit_name="+encodeURIComponent(String(t.unit_name||"").replace(/^\[[^\]]+\]\s*/,"").trim())+"&unit_type="+encodeURIComponent(t.unit_type||"")),enabled:!!(s&&t.unit_name)}),{data:V=[]}=y({queryKey:["satuans"],queryFn:()=>j.get("/parameters/satuans"),enabled:s}),{data:kbPols=[]}=y({queryKey:["polaritas"],queryFn:async()=>{const rows=await j.get("/parameters/polaritas");const list=Array.isArray(rows)?rows:[];try{localStorage.setItem("kb_polaritas",JSON.stringify(list))}catch(e){}return list},enabled:s}),{data:ce=[]}=y({queryKey:["targets"],queryFn:()=>j.get("/parameters/targets"),enabled:s}),{data:jabatansList=[]}=y({queryKey:["pegawai","meta","jabatan"],queryFn:async()=>{try{if(typeof j.getPegawaiJabatanList==="function"){const r=await j.getPegawaiJabatanList();return Array.isArray(r)?r:[]}const r=await j.get("/pegawai/meta/jabatan");return Array.isArray(r)?r:[]}catch{return[]}},enabled:s}),{data:masterKpiRes}=y({queryKey:["master-kpis","form"],queryFn:async()=>{try{if(typeof j.getMasterKpis==="function"){const r=await j.getMasterKpis("all");return r}const r=await j.get("/kpis/master");return r}catch{return{items:[]}}},enabled:s}),{data:pegawaiList=[]}=y({queryKey:["pegawai","kpi-form-units"],queryFn:async()=>{try{const r=await j.getPegawai({});const arr=Array.isArray(r)?r:(r&&r.data)||[];return arr}catch{return[]}},enabled:s}),{data:kpiUnitNames=[]}=y({queryKey:["kpis","units","form"],queryFn:async()=>{try{const r=await j.get("/kpis/units");return Array.isArray(r)?r:[]}catch{return[]}},enabled:s}),{data:existingUnitKpis=[]}=y({queryKey:["kpis","form-existing-unit",t.unit_name],queryFn:async()=>{try{const nm=String(t.unit_name||"").replace(/^\[[^\]]+\]\s*/,"").trim();if(!nm)return[];const r=typeof j.getKpis==="function"?await j.getKpis({unit_name:nm}):await j.get("/kpis?unit_name="+encodeURIComponent(nm));return Array.isArray(r)?r:((r&&r.data)||[])}catch{return[]}},enabled:!!(s&&String(t.unit_name||"").trim())});g.useEffect(()=>{if(!s)return;p(i?{unit_type:normalizeUnitType(i.unit_type)||"divisi",unit_name:i.unit_name||"",jabatan:i.jabatan||"",parent_kpi_id:i.parent_kpi_id||"",parent_kpi_manual:i.parent_kpi_manual||((String(i.description||"").match(/\(KPI Induk:\s*([\s\S]*?)\)\s*$/)||[])[1]||""),objective:i.objective||"",name:i.name||"",perspective:i.perspective||"",unit:unitFormLabel(i.unit,V),description:i.description||"",formula:i.formula||"",polarity:kbPolShow(i.polarity,i.unit,i.perspective,i.name),weight:i.weight??"",target:i.target??"",actual:i.actual??"",indeks:(i.manual_indeks!=null&&i.manual_indeks!==""?i.manual_indeks:(i.indeks??"")),monthly_data:i.monthly_data||{},monthly_target:i.monthly_target||{},period:i.period||"Annual",status:i.status||"on_track",pic:i.pic||""}:{...q,perspective:C||"",...P||{}})},[s,i&&i.id,C,V,P&&P.unit_name,P&&P.jabatan,P&&P.pic,P&&P.unit_type]);const n=(e,r)=>p(l=>({...l,[e]:r})),w=g.useMemo(()=>uniqByName(I.filter(e=>normPersp(e.perspective)===normPersp(t.perspective))).sort((a2,b2)=>String(a2.name).localeCompare(String(b2.name),"id")),[I,t.perspective]),S=g.useMemo(()=>uniqByName(f.filter(e=>String(e.objective_name||"").trim()===String(t.objective||"").trim()||String(e.objective||"").trim()===String(t.objective||"").trim())).sort((a2,b2)=>String(a2.name).localeCompare(String(b2.name),"id")),[f,t.objective]),pe=g.useMemo(()=>{
const units=H();
const parent=resolveOrgParent(t.unit_type,t.unit_name,units);
if(parent.mode==="none")return[];
if(parent.mode==="type")return D.filter(e=>parent.parentTypes.includes(e.unit_type));
if(parent.mode==="same-unit")return D.filter(e=>matchUnitName(e.unit_name,parent.unitName)&&e.unit_type!=="pegawai");
if(parent.mode==="unit")return D.filter(e=>{const okName=matchUnitName(e.unit_name,parent.unitName)||normUnitName(e.unit_name).includes(normUnitName(parent.unitName));const okType=!parent.unitType||e.unit_type===parent.unitType||!e.unit_type;return okName&&okType});
return[];
},[D,t.unit_type,t.unit_name]),peGroups=g.useMemo(()=>{const byType=new Map;for(const e of pe){const ut=e.unit_type||"lain";if(!byType.has(ut))byType.set(ut,new Map);const byUnit=byType.get(ut);const un=e.unit_name||"(Tanpa unit)";if(!byUnit.has(un))byUnit.set(un,[]);byUnit.get(un).push(e)}const groups=[];const types=[...byType.keys()].sort((a2,b2)=>(UNIT_ORDER.indexOf(a2)===-1?99:UNIT_ORDER.indexOf(a2))-(UNIT_ORDER.indexOf(b2)===-1?99:UNIT_ORDER.indexOf(b2)));for(const ut of types){const byUnit=byType.get(ut);const units=[...byUnit.keys()].sort((a2,b2)=>a2.localeCompare(b2,"id"));for(const un of units){groups.push({heading:(UNIT_LABEL[ut]||ut.toUpperCase())+" — "+un,items:byUnit.get(un).sort((a2,b2)=>String(a2.name).localeCompare(String(b2.name),"id"))})}}return groups},[pe]),orgParent=g.useMemo(()=>resolveOrgParent(t.unit_type,t.unit_name,H()),[t.unit_type,t.unit_name]),B=e=>{p(r=>({...r,perspective:e,objective:"",name:""}))},A=e=>{p(r=>({...r,objective:e,name:""}))},M=e=>{const r=f.find(l=>l.name===e);p(l=>({...l,name:e,unit:(r==null?void 0:r.unit)||l.unit,description:(r==null?void 0:r.description)||l.description||"",formula:(r==null?void 0:r.formula)||l.formula||""}))},N=g.useMemo(()=>H(),[]),pegawaiUnitNames=g.useMemo(()=>{const s2=new Set;for(const p2 of pegawaiList||[]){const n=String(p2.unit_name||p2.unit||p2.unit_kerja||"").trim();if(n)s2.add(n)}for(const u2 of kpiUnitNames||[]){const n=String(u2||"").trim();if(n)s2.add(n)}return[...s2]},[pegawaiList,kpiUnitNames]),unitNameOptions=g.useMemo(()=>unitNameItems(t.unit_type,L,O,N,pegawaiUnitNames),[t.unit_type,N,pegawaiUnitNames]),masterItems=g.useMemo(()=>{const raw=(masterKpiRes&&masterKpiRes.items)||(Array.isArray(masterKpiRes)?masterKpiRes:[]);const seen=new Set;const out=[];for(const m of raw){const name=String(m&&m.name||"").trim();if(!name)continue;const key=name.toLowerCase();if(seen.has(key))continue;seen.add(key);out.push(m)}return out.sort((a2,b2)=>String(a2.name).localeCompare(String(b2.name),"id"))},[masterKpiRes]),existingUnitOpts=g.useMemo(()=>{const seen=new Set,out=[];const selfId=(i&&i.id)||"";for(const r of (Array.isArray(existingUnitKpis)?existingUnitKpis:[])){const ut=String(r.unit_type||"").trim().toLowerCase();if(ut==="pegawai"||ut==="individu"||ut==="master")continue;if(selfId&&String(r.id)===String(selfId))continue;const nm=String(r.name||"").trim();if(!nm)continue;const key=kbKpiNameKey(nm);if(!key||seen.has(key))continue;seen.add(key);out.push({name:nm,code:r.kpi_code||r.code||"",perspective:r.perspective||"",unit:r.unit||"",polarity:r.polarity||"",_existing:!0})}return out.sort((a2,b2)=>String(a2.name).localeCompare(String(b2.name),"id"))},[existingUnitKpis,i&&i.id]),kbDupInUnit=name=>{if(String(t.unit_type||"")==="pegawai")return null;if(!String(t.unit_name||"").trim())return null;const key=kbKpiNameKey(name);if(!key)return null;const selfId=(i&&i.id)||"";return (Array.isArray(existingUnitKpis)?existingUnitKpis:[]).find(r=>{const ut=String(r.unit_type||"").trim().toLowerCase();if(ut==="pegawai"||ut==="individu"||ut==="master")return!1;if(selfId&&String(r.id)===String(selfId))return!1;return kbKpiNameKey(r.name)===key})||null},masterNameOptions=g.useMemo(()=>{const opts=masterItems.map(m=>({name:m.name,code:m.code,perspective:m.perspective,unit:m.unit,polarity:m.polarity}));if(t.name&&!opts.some(o=>o.name===t.name)&&!existingUnitOpts.some(o=>o.name===t.name))opts.unshift({name:t.name,code:"",perspective:t.perspective,unit:t.unit,polarity:t.polarity});return opts},[masterItems,t.name,t.perspective,t.unit,t.polarity,existingUnitOpts]),strategyGroups=g.useMemo(()=>([{heading:"Sudah ada di unit ini — tidak perlu ditambah lagi",items:existingUnitOpts},{heading:"Master KPI — pilih dari sini",items:masterNameOptions}]).filter(gr=>gr.items&&gr.items.length),[existingUnitOpts,masterNameOptions]),mergedNameOptions=g.useMemo(()=>[...existingUnitOpts,...masterNameOptions],[existingUnitOpts,masterNameOptions]),pickMasterName=e=>{const name=String(e||"").trim();const dup=kbDupInUnit(name);if(dup){alert("KPI \""+dup.name+"\" sudah ada di unit \""+String(t.unit_name||"").trim()+"\". Gunakan Edit KPI pada daftar KPI unit untuk mengubahnya — nama ini tidak ditambahkan lagi agar tidak dobel.");return}const hit=masterItems.find(m=>String(m.name||"").trim().toLowerCase()===name.toLowerCase());if(hit){p(r=>({...r,name:hit.name,perspective:hit.perspective||r.perspective,polarity:kbPolShow(hit.polarity,hit.unit,hit.perspective,hit.name),unit:unitFormLabel(hit.unit,V)||r.unit}));return}n("name",name)},U=async()=>{K(!0);try{if(!(t.name||"").trim()){alert("Nama KPI wajib diisi");K(!1);return}const jabatanList=Array.isArray(t.jabatan)?t.jabatan.map(v=>String(v||"").trim()).filter(Boolean):(String(t.jabatan||"").trim()?[String(t.jabatan).trim()]:[]);if((t.unit_type||"")==="pegawai"&&!jabatanList.length&&!i){alert("Pilih minimal 1 jabatan — KPI akan diisi ke semua pegawai dengan jabatan tersebut");K(!1);return}const ie=(t.parent_kpi_manual||"").trim(),de=(t.description||"").trim().replace(/\n?\(KPI Induk:.*?\)\s*$/s,"").trim(),ue=ie?(de?de+"\n":"")+"(KPI Induk: "+ie+")":de;const jb=i?(jabatanList[0]||(t.unit_type==="pegawai"?"":(t.unit_name||"-"))):(jabatanList[0]||(t.unit_type==="pegawai"?"":(t.unit_name||"-")));const srcMd=(t.monthly_data&&typeof t.monthly_data==="object"&&Object.keys(t.monthly_data).length>0)?t.monthly_data:((i&&i.monthly_data&&typeof i.monthly_data==="object"&&Object.keys(i.monthly_data).length>0)?i.monthly_data:null);const srcMt=(t.monthly_target&&typeof t.monthly_target==="object"&&Object.keys(t.monthly_target).length>0)?t.monthly_target:((i&&i.monthly_target&&typeof i.monthly_target==="object"&&Object.keys(i.monthly_target).length>0)?i.monthly_target:null);const idxVal=0;const nameRaw=(t.name||"").trim();const masterHit=masterItems.find(m=>String(m.name||"").trim().toLowerCase()===nameRaw.toLowerCase());const nameFinal=masterHit?masterHit.name:nameRaw;const dupSave=kbDupInUnit(nameFinal);if(dupSave){alert("KPI \""+dupSave.name+"\" sudah ada di unit \""+String(t.unit_name||"").trim()+"\". Tambah KPI dibatalkan agar tidak dobel — gunakan Edit KPI pada daftar KPI unit.");K(!1);return}await _({...t,unit_type:kbLevelUnit((t.unit_name||"").trim(),t.unit_type),jabatan:jb,jabatans:i?undefined:jabatanList,unit_name:(t.unit_name||"").trim(),objective:(t.objective||"").trim(),name:nameFinal,perspective:(masterHit&&masterHit.perspective)||t.perspective,polarity:masterHit?kbPolShow(masterHit.polarity,masterHit.unit,masterHit.perspective,masterHit.name):(t.polarity||"maximize_a"),unit:unitSaveTipe(masterHit?unitFormLabel(masterHit.unit,V)||t.unit:t.unit,V),parent_kpi_id:masterHit?masterHit.code||"":"",parent_kpi_manual:ie,description:ue,target:(t.target===""||t.target==null?"":t.target),actual:parseFloat(t.actual)||0,weight:parseFloat(t.weight)||0,indeks:idxVal,manual_indeks:idxVal?Number(idxVal):null,monthly_target:srcMt||{},monthly_data:srcMd||{}}),u(!1)}catch(e){console.error("Error saving KPI:",e);throw e}finally{K(!1)}};return a.jsx($,{open:s,onOpenChange:u,modal:!1,children:a.jsxs(G,{className:"sm:max-w-2xl max-h-[90vh] overflow-y-auto z-[100]",style:{animation:"none",opacity:1,transform:"translate(-50%, -50%)"},onInteractOutside:ev=>{const n=(ev&&ev.target)||(ev&&ev.detail&&ev.detail.originalEvent&&ev.detail.originalEvent.target);if(n&&n.closest&&(n.closest("[data-kb-combo]")||n.closest("[data-radix-popper-content-wrapper]")||n.closest("[data-radix-popover-content]")||n.closest("[cmdk-root]")))ev.preventDefault()},onPointerDownOutside:ev=>{const n=(ev&&ev.target)||(ev&&ev.detail&&ev.detail.originalEvent&&ev.detail.originalEvent.target);if(n&&n.closest&&(n.closest("[data-kb-combo]")||n.closest("[data-radix-popper-content-wrapper]")||n.closest("[data-radix-popover-content]")||n.closest("[cmdk-root]")))ev.preventDefault()},onFocusOutside:ev=>{const n=(ev&&ev.target)||(ev&&ev.detail&&ev.detail.originalEvent&&ev.detail.originalEvent.target);if(n&&n.closest&&(n.closest("[data-kb-combo]")||n.closest("[data-radix-popper-content-wrapper]")||n.closest("[data-radix-popover-content]")||n.closest("[cmdk-root]")))ev.preventDefault()},children:[a.jsx(J,{children:a.jsx(Q,{className:"text-[#1e3a8a] text-xl font-bold",children:i?"Edit KPI":"Tambah KPI Baru"})}),a.jsxs("div",{className:"space-y-4 py-2",children:[a.jsxs("div",{className:"grid grid-cols-2 gap-3",children:[a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Tipe Unit Kantor / Organisasi"}),a.jsx(SearchCombo,{value:t.unit_type,onChange:e=>p(r=>({...r,unit_type:normalizeUnitType(e)||e,unit_name:"",parent_kpi_id:"",parent_kpi_manual:""})),placeholder:"Pilih atau ketik tipe unit...",items:se,getValue:e=>e.value,getLabel:e=>e.label,emptyText:"Ketik tipe unit",allowCustom:!0})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Nama Unit / Pegawai"}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(SearchCombo,{value:t.unit_name,onChange:e=>p(r=>({...r,unit_name:e,parent_kpi_id:"",parent_kpi_manual:""})),placeholder:"Cari / pilih, atau ketik nama unit...",items:unitNameOptions,getValue:e=>e.name,getLabel:e=>e.kode?"["+e.kode+"] "+e.name:e.name,emptyText:"Ketik nama unit baru",allowCustom:!0}),a.jsx("p",{className:"text-[10px] text-muted-foreground",children:"Opsional untuk KPI individu: kosongkan = semua unit yang punya jabatan terpilih. Isi unit untuk batasi ke 1 unit."})]})]}),a.jsxs("div",{className:"col-span-2 space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Jabatan"}),a.jsx(SearchCombo,{value:!i&&Array.isArray(t.jabatan)?t.jabatan:(t.jabatan||""),onChange:e=>n("jabatan",e),multiple:!i,placeholder:"Cari dan centang satu atau lebih jabatan...",items:(jabatansList||[]).map(e=>({name:e})),getValue:e=>e.name,getLabel:e=>e.name,emptyText:"Ketik jabatan baru",allowCustom:!0}),a.jsx("p",{className:"text-[10px] text-muted-foreground",children:i?"Jabatan pegawai pemilik KPI ini.":"Bisa pilih lebih dari satu jabatan. KPI individu dibuat untuk semua pegawai dengan jabatan itu. Kosongkan Nama Unit untuk menerapkan ke semua unit."})]}),t.unit_type!=="corporate"&&t.unit_type!=="unit_kp"&&a.jsxs("div",{className:"col-span-2 space-y-1.5 border-t border-slate-200 pt-3",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"KPI Induk (Cascading)"}),a.jsx(c,{value:t.parent_kpi_manual||"",onChange:e=>{n("parent_kpi_manual",e.target.value);n("parent_kpi_id","")},placeholder:"Ketik nama KPI Induk..."}),a.jsx("p",{className:"text-[10px] text-muted-foreground",children:"Ketik nama KPI induk — disimpan ke database."})]})]}),a.jsxs("div",{className:"grid grid-cols-2 gap-3",children:[a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Perspektif"}),a.jsx(SearchCombo,{value:t.perspective,onChange:B,placeholder:"Pilih atau ketik perspektif...",items:re,getValue:e=>e.value,getLabel:e=>e.label,emptyText:"Ketik perspektif",allowCustom:!0})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"PIC"}),a.jsx(c,{value:t.pic,onChange:e=>n("pic",e.target.value),placeholder:"Person in charge"})]})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Objective"}),a.jsx(c,{value:t.objective||"",onChange:e=>n("objective",e.target.value),placeholder:"Ketik objective..."}),a.jsx("p",{className:"text-[10px] text-muted-foreground",children:"Isi objective secara manual."})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Strategy Measures / KPI"}),a.jsx(SearchCombo,{value:t.name||"",onChange:pickMasterName,placeholder:"Cari & pilih KPI dari dropdown...",items:mergedNameOptions,groups:strategyGroups.length?strategyGroups:void 0,getValue:e=>e.name,getLabel:e=>e._existing?((e.code?e.code+" — ":"")+e.name+" (sudah ada di unit ini)"):(e.code?e.code+" — "+e.name:e.name),emptyText:"Tidak ada di daftar — ketik nama KPI baru lalu Enter",allowCustom:!0}),a.jsx("p",{className:"text-[10px] text-muted-foreground",children:"Pilih dari dropdown: grup \"Sudah ada di unit ini\" agar tidak dobel, atau \"Master KPI\". Ketik manual hanya untuk KPI yang benar-benar baru — nama baru otomatis masuk Master KPI saat disimpan, dan tidak bisa ditambah lagi bila sudah ada di unit yang dipilih."})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Deskripsi KPI"}),a.jsx(c,{value:t.description||"",onChange:e=>n("description",e.target.value),placeholder:"Deskripsi singkat KPI..."})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Formula"}),a.jsx(c,{value:t.formula||"",onChange:e=>n("formula",e.target.value),placeholder:"Cara perhitungan..."})]}),a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(d,{className:"text-[#1e3a8a] font-bold",children:"Tipe / Polaritas"}),a.jsx(SearchCombo,{value:t.polarity||"maximize_a",onChange:e=>n("polarity",e),placeholder:"Pilih polaritas...",items:kbPolItems(kbPols,t.polarity),getValue:e=>e.value,getLabel:e=>e.label,emptyText:"Belum ada polaritas",allowCustom:!1})]}),a.jsxs("div",{className:"rounded-lg border border-border overflow-hidden mt-4",children:[a.jsxs("div",{className:"grid grid-cols-2 bg-[#d4e6b5] text-center text-xs font-bold text-[#1e3a8a] border-b border-border",children:[a.jsx("div",{className:"p-2 border-r border-border",children:"Satuan"}),a.jsx("div",{className:"p-2",children:"Bobot"})]}),a.jsxs("div",{className:"grid grid-cols-2 bg-white text-center text-sm",children:[a.jsx("div",{className:"p-2 border-r border-border",children:a.jsx(SearchCombo,{className:"h-8 text-xs min-w-[7rem]",value:t.unit||"",onChange:e=>n("unit",e),placeholder:"Pilih satuan...",items:V.length?V:(t.unit?[{id:"cur",name:t.unit}]:[]),getValue:e=>e.name,getLabel:e=>e.name,emptyText:"Belum ada satuan",allowCustom:!1})}),a.jsx("div",{className:"p-2",children:a.jsx(c,{type:"number",value:t.weight,onChange:e=>n("weight",e.target.value),placeholder:"0",className:"h-8 text-xs text-center",min:"0",step:"0.01"})})]})]}),a.jsxs("p",{className:"text-[11px] text-muted-foreground",children:["* Target & realisasi diisi per bulan di scorecard. Bobot diisi manual. Kelola satuan/polaritas di menu ",a.jsx("strong",{children:"Parameter"}),"."]})]}),a.jsxs(z,{children:[a.jsx(T,{variant:"outline",className:"text-[#1e3a8a] border-slate-200 hover:bg-slate-100",onClick:()=>u(!1),children:"Batal"}),a.jsx(T,{type:"button",onClick:U,disabled:k,className:"bg-[#f37021] hover:bg-orange-600 text-white relative z-[5]",children:k?"Menyimpan...":i?"Simpan Perubahan":"Tambah KPI"})]})]})})}function ge({open:s,onOpenChange:u,kpi:i,onConfirm:_}){return a.jsx(W,{open:s,onOpenChange:u,children:a.jsxs(X,{children:[a.jsxs(Y,{children:[a.jsx(Z,{children:"Hapus KPI?"}),a.jsxs(ee,{children:["Apakah Anda yakin ingin menghapus ",a.jsx("strong",{children:i==null?void 0:i.name}),"? Tindakan ini tidak dapat dibatalkan."]})]}),a.jsxs(ae,{children:[a.jsx(te,{children:"Batal"}),a.jsx(ie,{onClick:_,className:"bg-destructive text-destructive-foreground hover:bg-destructive/90",children:"Hapus"})]})]})})}export{ge as D,be as K};
