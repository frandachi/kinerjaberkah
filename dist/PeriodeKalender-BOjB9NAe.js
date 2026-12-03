import{r as n,j as e,aA as J,w as I}from"./ui-Bxdhc9mB.js";import{P as K}from"./PageHeader-DdzXL2rh.js";import{C as o,c as b,a as p,b as g,d as k}from"./card-jQ2tvwnD.js";import{B as D,c as j,t as R,a as api,u as useAuth}from"./index-CdyJlLvAQ.js";import{L as f}from"./label-BZL7aJ1G.js";import{S as N,a as y,b as S,c as v,d as w}from"./select-BgJbFb_v.js";import{C as Y}from"./checkbox-D-3KCFC5.js";import{b as useQueryClient,u as useQuery,c as useMutation}from"./query-7fhvqgVT.js";import"./vendor-CvVmYoZI.js";

const T="kb_periode_settings";
const i=[{key:"Jan",label:"Januari"},{key:"Feb",label:"Februari"},{key:"Mar",label:"Maret"},{key:"Apr",label:"April"},{key:"Mei",label:"Mei"},{key:"Jun",label:"Juni"},{key:"Jul",label:"Juli"},{key:"Ags",label:"Agustus"},{key:"Sep",label:"September"},{key:"Okt",label:"Oktober"},{key:"Nov",label:"November"},{key:"Des",label:"Desember"}];
const l=new Date().getFullYear();
const C=[l-1,l,l+1,2026,2027,2028].filter((s,c,t)=>t.indexOf(s)===c).sort();

function pickClosed(src){
  const out={};
  if(!src||typeof src!=="object"||Array.isArray(src))return out;
  for(const m of i){
    if(src[m.key]===!0||src[m.key]===1||src[m.key]==="1"||src[m.key]==="true")out[m.key]=true;
  }
  return out;
}

function normalize(raw){
  const tahunAktif=String((raw&&raw.tahunAktif)||l);
  const bulanTutup=pickClosed(raw&&raw.bulanTutup);
  const bulanTutupIndividu=raw&&raw.bulanTutupIndividu!==undefined
    ?pickClosed(raw.bulanTutupIndividu)
    :{};
  return{tahunAktif,bulanTutup,bulanTutupIndividu};
}
function readLocal(){
  try{const s=localStorage.getItem(T);if(s)return normalize(JSON.parse(s))}catch{}
  return normalize(null);
}
function writeLocal(a){
  try{localStorage.setItem(T,JSON.stringify(normalize(a)))}catch{}
}

function MonthGrid({map,onToggle,canEdit}){
  return e.jsx("div",{className:"grid grid-cols-2 sm:grid-cols-3 gap-2",children:i.map(a=>e.jsxs("label",{className:j("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm",canEdit?"cursor-pointer":"cursor-not-allowed opacity-80",map[a.key]?"bg-amber-50 border-amber-200":"bg-white"),children:[
    e.jsx(Y,{checked:!!map[a.key],onCheckedChange:()=>onToggle(a),disabled:!canEdit}),
    e.jsx("span",{children:a.label}),
    e.jsx("span",{className:"ml-auto text-[10px] uppercase tracking-wide text-slate-400",children:map[a.key]?"Kunci":"Buka"})
  ]},a.key))});
}

function z(){
  const{user}=useAuth();
  const qc=useQueryClient();
  const canEdit=user&&(user.role==="superadmin"||user.role==="admin");
  const q=useQuery({
    queryKey:["periode-kalender"],
    queryFn:async()=>{
      try{
        const remote=await api.get("/parameters/periode-kalender");
        if(remote&&typeof remote==="object"){
          const src=remote.bulanTutup!==undefined?remote:(remote.data&&typeof remote.data==="object"?remote.data:null);
          if(src){
            const nrm=normalize(src);
            writeLocal(nrm);
            return nrm;
          }
        }
      }catch{}
      const open=normalize({tahunAktif:String(l),bulanTutup:{},bulanTutupIndividu:{}});
      writeLocal(open);
      return open;
    },
    staleTime:0,
    refetchOnMount:"always"
  });

  const remote=normalize(q.data||readLocal());
  const[s,c]=n.useState(()=>remote.tahunAktif);
  const[t,A]=n.useState(()=>({...remote.bulanTutup}));
  const[ti,Ai]=n.useState(()=>({...remote.bulanTutupIndividu}));
  const[d,h]=n.useState(()=>remote.tahunAktif);

  n.useEffect(()=>{
    if(!q.data)return;
    const nrm=normalize(q.data);
    c(nrm.tahunAktif);
    A({...nrm.bulanTutup});
    Ai({...nrm.bulanTutupIndividu});
    h(nrm.tahunAktif);
  },[q.data]);

  n.useEffect(()=>{h(s)},[s]);

  const publish=(tahunAktif,bulanTutup,bulanTutupIndividu)=>{
    const payload=normalize({tahunAktif,bulanTutup,bulanTutupIndividu});
    writeLocal(payload);
    qc.setQueryData(["periode-kalender"],payload);
    return payload;
  };

  const saveMut=useMutation({
    mutationFn:async(payload)=>api.put("/parameters/periode-kalender",payload),
    onSuccess:(saved)=>{
      const nrm=normalize(saved&&saved.bulanTutup!==undefined?saved:(saved&&saved.data)||saved);
      writeLocal(nrm);
      qc.setQueryData(["periode-kalender"],nrm);
      try{qc.invalidateQueries({queryKey:["periode-kalender"]})}catch{}
      R.success("Periode tersimpan — kunci KPI Unit & Individu sudah disinkronkan.");
    },
    onError:(err)=>{
      R.error((err&&err.message)||"Gagal menyimpan ke server");
    }
  });

  const P=n.useMemo(()=>i.filter(a=>t[a.key]).length,[t]);
  const Pi=n.useMemo(()=>i.filter(a=>ti[a.key]).length,[ti]);

  const M=a=>{
    if(!canEdit)return;
    const next={...t,[a.key]:!t[a.key]};
    A(next);
    saveMut.mutate(publish(s,next,ti));
  };

  const Mi=a=>{
    if(!canEdit)return;
    const next={...ti,[a.key]:!ti[a.key]};
    Ai(next);
    saveMut.mutate(publish(s,t,next));
  };

  const onYear=v0=>{
    if(!canEdit)return;
    c(v0);
    saveMut.mutate(publish(v0,t,ti));
  };

  const O=()=>{
    if(!canEdit){R.error("Hanya admin yang dapat mengunci/membuka periode");return}
    saveMut.mutate(publish(s,t,ti));
  };

  const curMonth=i[new Date().getMonth()];
  const E=curMonth==null?void 0:curMonth.key;

  return e.jsxs("div",{className:"space-y-6",children:[
    e.jsx(K,{eyebrow:"Pengaturan Sistem",title:"Periode & Kalender",subtitle:"Kunci KPI Unit dan KPI Individu terpisah. Unit terkunci tidak mengubah Individu — user tetap bisa isi realisasi & target Individu.",actions:canEdit?e.jsxs(D,{className:"bg-blue-600 hover:bg-blue-700",onClick:O,disabled:saveMut.isPending,children:[e.jsx(J,{className:"w-4 h-4 mr-1.5"})," ",saveMut.isPending?"Menyimpan…":"Simpan"]}):null}),
    e.jsx(o,{className:"border shadow-sm border-sky-100 bg-sky-50/50",children:e.jsx(b,{className:"p-4 text-sm text-slate-700",children:"Centang = dikunci (tidak bisa edit realisasi/target). Kosong = terbuka. Input Individu pemimpin tidak menimpa bulan Unit yang sudah dikunci."})}),
    e.jsxs("div",{className:"grid lg:grid-cols-2 gap-4",children:[
      e.jsxs(o,{className:"border shadow-sm",children:[
        e.jsxs(p,{className:"border-b bg-slate-50/80",children:[
          e.jsx(g,{className:"text-base",children:"Pengaturan Periode"}),
          e.jsx(k,{children:"Tahun aktif & kunci per jenis KPI"})
        ]}),
        e.jsxs(b,{className:"p-5 space-y-5",children:[
          e.jsxs("div",{className:"space-y-1.5",children:[
            e.jsx(f,{children:"Tahun aktif"}),
            e.jsxs(N,{value:s,onValueChange:onYear,disabled:!canEdit,children:[
              e.jsx(y,{className:"w-40",children:e.jsx(S,{})}),
              e.jsx(v,{children:C.map(a=>e.jsx(w,{value:String(a),children:a},a))})
            ]})
          ]}),
          e.jsxs("div",{children:[
            e.jsxs(f,{className:"mb-1 block",children:["Kunci KPI Unit (",P,"/12)"]}),
            e.jsx("p",{className:"text-[11px] text-slate-500 mb-2",children:"Berlaku untuk scorecard unit (divisi, departemen, cabang, dsb.)."}),
            e.jsx(MonthGrid,{map:t,onToggle:M,canEdit})
          ]}),
          e.jsxs("div",{children:[
            e.jsxs(f,{className:"mb-1 block",children:["Kunci KPI Individu (",Pi,"/12)"]}),
            e.jsx("p",{className:"text-[11px] text-slate-500 mb-2",children:"Default terbuka agar user tetap bisa isi realisasi & target individu meski Unit sudah dikunci."}),
            e.jsx(MonthGrid,{map:ti,onToggle:Mi,canEdit})
          ]})
        ]})
      ]}),
      e.jsxs(o,{className:"border shadow-sm",children:[
        e.jsxs(p,{className:"border-b bg-slate-50/80 flex flex-row items-center justify-between",children:[
          e.jsxs("div",{children:[
            e.jsxs(g,{className:"text-base flex items-center gap-2",children:[e.jsx(I,{className:"w-4 h-4"})," Kalender KPI Unit ",d]}),
            e.jsx(k,{children:"Status kunci KPI Unit per bulan"})
          ]}),
          e.jsxs(N,{value:d,onValueChange:h,children:[
            e.jsx(y,{className:"w-28 h-8",children:e.jsx(S,{})}),
            e.jsx(v,{children:C.map(a=>e.jsx(w,{value:String(a),children:a},a))})
          ]})
        ]}),
        e.jsx(b,{className:"p-5",children:e.jsx("div",{className:"grid grid-cols-3 sm:grid-cols-4 gap-2",children:i.map(a=>{
          const r=!!t[a.key],u=String(d)===String(l)&&a.key===E;
          return e.jsxs("div",{className:j("rounded-xl border p-3 text-center min-h-[72px] flex flex-col justify-center",r&&"bg-slate-100 border-slate-300",u&&!r&&"bg-blue-50 border-blue-300 ring-1 ring-blue-200",!r&&!u&&"bg-white"),children:[
            e.jsx("p",{className:"text-xs font-semibold text-slate-800",children:a.label}),
            e.jsx("p",{className:"text-[10px] mt-1 text-slate-500",children:r?"Dikunci (KPI Unit)":u?"Bulan berjalan · Terbuka":"Terbuka"})
          ]},a.key)
        })})})
      ]})
    ]})
  ]})
}
export{z as default};
