const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function edit(file, pairs) {
  const p = path.join(root, file);
  let s = fs.readFileSync(p, 'utf8');
  for (const [from, to] of pairs) {
    const n = s.split(from).length - 1;
    if (n !== 1) throw new Error(`${file}: expected 1 match, got ${n}: ${from.slice(0, 90)}`);
    s = s.replace(from, () => to);
  }
  fs.writeFileSync(p, s);
  console.log('ok', file);
}

const parseFmt = `function kbParseNum(t){if(t==null||t==="")return"";var s=String(t).trim().replace(/\\s/g,"");if(!s)return"";if(s.indexOf(",")>=0)s=s.replace(/\\./g,"").replace(",",".");else if((s.match(/\\./g)||[]).length>1||/\\.\\d{3}$/.test(s))s=s.replace(/\\./g,"");var e=Number(s);return Number.isFinite(e)?String(Math.round((e+Number.EPSILON)*100)/100):""}function kbFmtNum(t){var e=kbParseNum(t);return e===""?"":Number(e).toLocaleString("id-ID",{maximumFractionDigits:2})}`;

edit('assets/KPIIndividu-MonthLine03.js', [
  [
    'function kbRoundInput(t){if(t==null||t==="")return"";var e=Number(String(t).replace(/,/g,"."));return Number.isFinite(e)?String(Math.round(e)):String(t)}',
    parseFmt,
  ],
  [
    'j(xA!=null&&xA!==""?kbRoundInput(xA):"");const yA=(kA=FA.monthly_target)==null?void 0:kA[f];jG(yA!=null&&yA!==""?kbRoundInput(yA):"")},[f,K])',
    'j(xA!=null&&xA!==""?kbFmtNum(xA):"");const yA=(kA=FA.monthly_target)==null?void 0:kA[f];jG(yA!=null&&yA!==""?kbFmtNum(yA):"")},[f,K])',
  ],
  [
    'j(xA!=null&&xA!==""?kbRoundInput(xA):"");const yA=(kA=FA.monthly_target)==null?void 0:kA[f];jG(yA!=null&&yA!==""?kbRoundInput(yA):""),J(""),nA(null)}',
    'j(xA!=null&&xA!==""?kbFmtNum(xA):"");const yA=(kA=FA.monthly_target)==null?void 0:kA[f];jG(yA!=null&&yA!==""?kbFmtNum(yA):""),J(""),nA(null)}',
  ],
  [
    'S.jsx(Xg,{type:"number",step:"1",value:tg!==void 0&&tg!==""?kbRoundInput(tg):(C!=null&&C!==""?kbRoundInput(C):""),onChange:O=>ot==null?void 0:ot(O.target.value===""?"":kbRoundInput(O.target.value)),className:"pr-10 font-medium",placeholder:"Isi target"})',
    'S.jsx(Xg,{type:"text",inputMode:"decimal",value:tg!==void 0&&tg!==""?tg:(C!=null&&C!==""?kbFmtNum(C):""),onChange:O=>ot==null?void 0:ot(O.target.value),onBlur:()=>{if(ot&&tg!==""&&tg!=null){var v=kbFmtNum(tg);if(v)ot(v)}},className:"pr-10 font-medium",placeholder:"0,00"})',
  ],
  [
    'S.jsx(Xg,{type:"number",step:"1",value:n!==void 0&&n!==""?kbRoundInput(n):"",onChange:O=>i==null?void 0:i(O.target.value===""?"":kbRoundInput(O.target.value)),className:"pr-10 font-medium",placeholder:"Isi realisasi"})',
    'S.jsx(Xg,{type:"text",inputMode:"decimal",value:n!==void 0&&n!==""?n:"",onChange:O=>i==null?void 0:i(O.target.value),onBlur:()=>{if(i&&n!==""&&n!=null){var v=kbFmtNum(n);if(v)i(v)}},className:"pr-10 font-medium",placeholder:"0,00"})',
  ],
  [
    'const fullSrc=R.find(kA=>kA.id===N.id)||N,base=sc(fullSrc),xA=rs(base.unit),kA={[f]:M===""?"":M},tA={[f]:tG===""?"":tG}',
    'const kbM=M===""?"":kbParseNum(M),kbT=tG===""?"":kbParseNum(tG);if(M!==""&&kbM===""){hn.error("Realisasi harus angka, contoh 14,88");return}if(tG!==""&&kbT===""){hn.error("Target harus angka, contoh 2,5");return}const fullSrc=R.find(kA=>kA.id===N.id)||N,base=sc(fullSrc),xA=rs(base.unit),kA={[f]:kbM},tA={[f]:kbT}',
  ],
]);

edit('assets/boot-20260918b.js', [
  ['const VERSION = "20261007a";', 'const VERSION = "20261008a";'],
]);
edit('index.html', [
  ['boot-20260918b.js?v=20261007a', 'boot-20260918b.js?v=20261008a'],
]);
