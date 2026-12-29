/* Leitura de notas/faturas (QR NFC-e + OCR), reaproveitado do UAI Reembolso */
const abs=p=>new URL(p,location.href).href;
let workerP=null;
const PALAVRAS=("SUPERMERCADO SUPERMERCADOS MERCADO MERCADAO MERCEARIA RESTAURANTE RESTAURANTES LANCHONETE LANCHES PADARIA PANIFICADORA PANIFICACAO "+
  "CONFEITARIA CHURRASCARIA CHURRASCO PIZZARIA CANTINA COMERCIO COMERCIAL ALIMENTOS ALIMENTACAO REFEICOES CAFETERIA HOTEL POUSADA POSTO "+
  "DROGARIA FARMACIA DISTRIBUIDORA BEBIDAS EMPORIO PALACIO QUEIJO QUEIJOS SABOR SABORES COZINHA GRILL BURGER HAMBURGUERIA PASTELARIA "+
  "SORVETERIA ACOUGUE HORTIFRUTI ATACADO ATACADISTA VAREJO VAREJISTA SERVICOS EMPREENDIMENTOS PARTICIPACOES EIRELI BRASIL MINAS GERAIS "+
  "SANTOS SANTA SANTO CASA DOCES CARNES PEIXES FRUTOS SUSHI CULINARIA GASTRONOMIA BISTRO BUFFET SERVICE EXPRESS CENTRO FOODS INDUSTRIA "+
  "SALGADOS NATURAL ESPETINHO ESPETARIA TEMAKERIA GALETERIA CHOPERIA CERVEJARIA PETISCARIA BOTECO ARMAZEM QUITANDA DELICATESSEN LOJAS "+
  "RESTAURANT COFFEE CAFE BAR LTDA").split(" ");

function onlyDigits(s){return String(s||"").replace(/\D/g,"")}
function cnpjValid(c){
  c=onlyDigits(c); if(c.length!==14||/^(\d)\1+$/.test(c)) return false;
  const calc=(len)=>{const w=len===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];
    let s=0;for(let i=0;i<len;i++) s+=+c[i]*w[i]; const r=s%11; return r<2?0:11-r};
  return calc(12)===+c[12] && calc(13)===+c[13];
}
function fmtCnpj(c){c=onlyDigits(c);return c.length===14?c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,"$1.$2.$3/$4-$5"):c}
function parseMoney(s){ // "1.234,56" -> 1234.56 ; "45.90" -> 45.9
  s=String(s||"").trim().replace(/[R$\s]/g,""); if(!s) return NaN;
  if(/,\d{1,2}$/.test(s)) s=s.replace(/\./g,"").replace(",",".");
  else s=s.replace(/,/g,"");
  return parseFloat(s);
}
function moneyStr(n){return isFinite(n)?n.toFixed(2).replace(".",","):""}
function parseNfceQr(text){
  const out={url:null,chave:null};
  if(!text) return null;
  const t=text.trim();
  if(/^https:\/\//i.test(t)) out.url=t;
  let m=t.match(/[?&]p=([^&]+)/i);
  if(m){
    const parts=decodeURIComponent(m[1]).split("|");
    if(/^\d{44}$/.test(parts[0])) out.chave=parts[0];
    // offline emission: CHAVE|ver|tpAmb|dia|valor|...
    if(parts.length>=5 && /^\d{1,2}$/.test(parts[3]) && /^\d+(\.\d{1,2})?$/.test(parts[4])){out.dia=+parts[3];out.valor=parseFloat(parts[4]);}
  } else {
    m=t.match(/chNFe=(\d{44})/i); if(m) out.chave=m[1];
    m=t.match(/vNF=([\d.]+)/i); if(m) out.valor=parseFloat(m[1]);
    m=t.match(/dhEmi=([0-9a-f]+)/i);
    if(m){try{const iso=m[1].match(/../g).map(h=>String.fromCharCode(parseInt(h,16))).join("");const d=iso.match(/^(\d{4})-(\d{2})-(\d{2})/);if(d) out.dataIso=`${d[1]}-${d[2]}-${d[3]}`;}catch(e){}}
  }
  if(!out.chave){const k=onlyDigits(t).match(/\d{44}/);if(k&&/nfc|nfe|sefaz|fazenda/i.test(t)) out.chave=k[0];}
  if(!out.chave) return null;
  const c=out.chave;
  out.uf=c.slice(0,2); out.aa=+c.slice(2,4); out.mm=+c.slice(4,6);
  out.cnpj=c.slice(6,20); out.modelo=c.slice(20,22); out.numero=String(+c.slice(25,34));
  if(out.dia && !out.dataIso){const y=2000+out.aa;out.dataIso=`${y}-${String(out.mm).padStart(2,"0")}-${String(out.dia).padStart(2,"0")}`;}
  return out;
}
function parseReceiptText(raw){
  const r={};
  const lines=String(raw||"").split(/\r?\n/).map(l=>l.replace(/\s+/g," ").trim()).filter(Boolean);
  const all=lines.join("\n");
  // CNPJ: prefer a valid one
  // CNPJ: OCR swaps digits for look-alike letters (O→0, I→1...). Fix those inside number-like runs, then
  // look for 14 digits that pass the check digits; on a "CNPJ" line also try dropping one stray digit.
  const fixDig=t=>t.replace(/[OoDQCU]/g,"0").replace(/[Il|!]/g,"1").replace(/S/g,"5").replace(/B/g,"8").replace(/Z/g,"2");
  const runs=[];for(const l of lines){for(const m of l.matchAll(/[0-9OoDQCUIl|!SBZ][0-9OoDQCUIl|!SBZ .,\/'-]{12,}[0-9OoDQCUIl|!SBZ]/g)){
    if((m[0].match(/\d/g)||[]).length<10) continue; runs.push({d:onlyDigits(fixDig(m[0])),lab:/cnpj|cnp\W/i.test(l)})}}
  let cnpjOk="",cnpjAny="";
  for(const {d,lab} of runs){
    for(let i=0;i+14<=d.length&&!cnpjOk;i++){const w=d.slice(i,i+14);if(cnpjValid(w))cnpjOk=w;}
    if(!cnpjOk&&lab&&d.length===15){for(let i=0;i<15&&!cnpjOk;i++){const w=d.slice(0,i)+d.slice(i+1);if(cnpjValid(w))cnpjOk=w}}
    if(!cnpjOk&&lab&&d.length>=14){ // one misread digit: try the usual "/0001" branch, then look-alike digits; accept only a single answer
      const d0=d;{const d=d0.slice(0,14);
      const alt={"0":"8","8":"03","1":"7","7":"1","3":"8","5":"6","6":"5","9":"0"},found=new Set();
      const br=d.slice(0,8)+"0001"+d.slice(12);if(br!==d&&cnpjValid(br))found.add(br);
      if(!found.size)for(let i=0;i<14;i++)for(const c of alt[d[i]]||""){const w=d.slice(0,i)+c+d.slice(i+1);if(cnpjValid(w))found.add(w)}
      if(found.size===1) cnpjOk=[...found][0];
    }}
    if(!cnpjAny&&lab&&d.length>=14) cnpjAny=d.slice(0,14);
    if(cnpjOk) break;
  }
  if(cnpjOk||cnpjAny) r.cnpj=fmtCnpj(cnpjOk||cnpjAny);
  // Date: first dd/mm/yyyy, prefer one on an "emissão" line
  // Only dates from the last 13 months (and not in the future) count: OCR turns 2026 into 2008, 2028, 7008...
  const dRe=/(?<!\d)(\d{2})[\/.-](\d{2})[\/.-](\d{4}|\d{2})(?!\d)/g;
  const hoje=new Date();
  const iso=(y,m,d)=>`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const plaus=(y,m,d)=>{const t=new Date(y,m-1,d);if(t.getMonth()!==m-1||t.getDate()!==d) return false;const dias=(hoje-t)/864e5;return dias>-1&&dias<400};
  const cands=[];
  lines.forEach((l,i)=>{for(const m of l.matchAll(dRe)){const d=+m[1],mo=+m[2],y=m[3].length===2?2000+(+m[3]):+m[3];
    cands.push({d,mo,y,i,l,em:/emiss|data|dt\.?\s|\d{1,2}:\d{2}/i.test(l),ok:plaus(y,mo,d)})}});
  const best=cands.find(c=>c.ok&&c.em)||cands.find(c=>c.ok);
  if(best){r.data=iso(best.y,best.mo,best.d);r._dataLinha=best.l}
  else{ // day and year readable, month garbled ("27/25/2026"): take the latest month that is not in the future
    const c=cands.find(c=>c.d>=1&&c.d<=31&&c.y===hoje.getFullYear()&&(c.mo<1||c.mo>12));
    if(c){let m=hoje.getMonth()+1;if(c.d>hoje.getDate())m--;if(m>=1&&plaus(c.y,m,c.d)){r.data=iso(c.y,m,c.d);r._dataLinha=c.l;r._dataIncerta=true}}
  }
  // Time of the purchase (for Lanche / Almoço / Jantar): next to the date, else on an "emissão"/"data" line
  const hRe=/(?<!\d)([01]?\d|2[0-3])\s?[:hH]\s?([0-5][0-9OoÓó])(?:[:.]\d{2})?(?!\d)/;
  const hl=[r._dataLinha,...lines.filter(l=>/emiss|data|hora/i.test(l))].find(l=>l&&hRe.test(l));
  if(hl){const m=hl.match(hRe);r.hora=`${m[1].padStart(2,"0")}:${m[2].replace(/[OoÓó]/g,"0")}`}
  delete r._dataLinha;
  // Total
  const mRe=/(\d{1,3}(?:[.\s]\d{3})*,\s?\d{2})(?!\d)/g;
  const mReTot=/(\d{1,3}(?:[.\s]\d{3})*[,.]\s?\d{2})(?!\d)/g; // on total lines OCR often reads the comma as a dot
  const lastMoney=l=>{const ms=[...l.matchAll(mReTot)];return ms.length?parseMoney(ms[ms.length-1][1].replace(/\s/g,"")):NaN};
  const prio=[/valor\s*a\s*pagar/i,/valor\s*total/i,/sub\s*total/i,/total\s*(geral|a\s*pagar|r\$)/i,/^total\b/i,/\btotal\b/i];
  for(const re of prio){
    for(let i=0;i<lines.length;i++){
      const l=lines[i]; if(!re.test(l)||/itens|qtd|qtde|tribut|desconto|acr[eé]sc/i.test(l)) continue;
      let v=lastMoney(l); if(!isFinite(v)&&lines[i+1]) v=lastMoney(lines[i+1]);
      if(isFinite(v)&&v>0){r.valor=v;break}
    }
    if(r.valor) break;
  }
  if(!r.valor){const vs=[...all.matchAll(mRe)].map(m=>parseMoney(m[1].replace(/\s/g,""))).filter(v=>v>0&&v<100000);if(vs.length) r.valor=Math.max(...vs)}
  // Currency: only when the receipt clearly says so (Brazilian receipts stay BRL)
  const mo=detectarMoeda(all); if(mo) r.moeda=mo;
  // Payment
  const low=all.toLowerCase();
  if(/vale.?refei|vale.?alimenta|\bvr\b|ticket|alelo|sodexo|pluxee|\bvb\b|\bflash\b|\bcaju\b/.test(low)) r.pagamento="Vale-refeição";
  else if(/d[eé]bito/.test(low)) r.pagamento="Cartão de débito";
  else if(/cr[eé]dito/.test(low)) r.pagamento="Cartão de crédito";
  else if(/\bpix\b/.test(low)) r.pagamento="PIX";
  else if(/dinheiro/.test(low)) r.pagamento="Dinheiro";
  // Establishment: first meaningful line before the CNPJ line
  const letras=t=>(String(t).match(/[A-Za-zÀ-ú]/g)||[]).length;
  const limpa=limparNome;
  const skip=/danfe|documento|auxiliar|nota fiscal|consumidor|cnpj|^ie\b|inscri|cupom|extrato|sat\b|www|http|via (do )?(cliente|estab)|^rua\b|^av\b|avenida|rodovia/i;
  let est="";
  // Name on the same line as the CNPJ: "CNPJ: 40.799.910/0001-09 BAR E RESTAURANTE..." or "SAO BARTOLOMEU CNPJ: 28.796..."
  const cLine=lines.findIndex(l=>/cnpj|cnp\W/i.test(l)&&/\d{3}/.test(l));
  if(cLine>=0){const l=lines[cLine];
    const mm=l.match(/\d[\d.\s\/\\,-]{12,}\d/);const depois=mm?l.slice(mm.index+mm[0].length):"";const antes=l.split(/cnp[j\W]/i)[0];
    if(letras(depois)>=5&&/[A-Za-zÀ-ú]{3}/.test(depois)){est=limpa(depois);const nx=lines[cLine+1]||"";if(/^\S+\s+(LTDA|L[I1]DA|ME|EIRELI|S\/?A)\b/i.test(nx)||/^(LTDA|ME|EIRELI)\b/i.test(nx))est+=" "+limpa(nx)}
    else if(letras(antes)>=5) est=limpa(antes);}
  if(!est){const cIdx=lines.findIndex(l=>/cnpj/i.test(l)||/\d{14}/.test(onlyDigits(l)));
    const pool=(cIdx>0?lines.slice(0,cIdx):lines.slice(0,4));
    const e=pool.find(l=>letras(l)>=5&&!skip.test(l)&&letras(l)>=l.replace(/\s/g,"").length*0.6);
    if(e) est=limpa(e);}
  if(est) r.estabelecimento=est;
  return r;
}
function semAcento(t){return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function corrigirPalavra(w){
  const u=semAcento(w).toUpperCase();if(u.length<6||!/^[A-Z]+$/.test(u)||PALAVRAS.includes(u)) return w;
  const lim=u.length>=9?2:1;let best=null,bd=9,empate=false;
  for(const p of PALAVRAS){const d=lev(u,p);if(d<bd){bd=d;best=p;empate=false}else if(d===bd)empate=true}
  if(!best||bd>lim||empate) return w;
  return w===w.toUpperCase()?best:best[0]+best.slice(1).toLowerCase();
}
function limparNome(t){
  let s=String(t||"").replace(/[|"“”'`´^~_*=<>«»\\{}\[\]—–]+/g," ").replace(/\s+/g," ").trim();
  let w=s.split(" ").filter(x=>/[A-Za-zÀ-ú0-9&]/.test(x));
  // letters misread as digits inside words: PAL4CIO → PALACIO
  w=w.map(x=>{const l=(x.match(/[A-Za-zÀ-ú]/g)||[]).length,d=(x.match(/[0-9]/g)||[]).length;
    return l>=3&&d&&d<=2&&l/(l+d)>=.7?x.replace(/0/g,"O").replace(/1/g,"I").replace(/5/g,"S").replace(/8/g,"B").replace(/4/g,"A"):x});
  while(w.length>1&&(/^[a-zà-ú]$/.test(w[0])||/^[^A-Za-zÀ-ú]+$/.test(w[0])&&!/^\d{2,}$/.test(w[0]))) w.shift(); // "o PALACIO" → "PALACIO"
  while(w.length>1&&(/^[a-zà-ú]$/.test(w[w.length-1])||/^[^A-Za-zÀ-ú0-9]+$/.test(w[w.length-1]))) w.pop();
  // company suffix read wrong: Lida, L1DA, LTOA, Lima → LTDA
  if(w.length>=2){const z=w[w.length-1];if(/^l[a-z0-9|]{2}a\.?$/i.test(z)&&!/^ltda$/i.test(z)&&lev(semAcento(z).toUpperCase().replace(/[^A-Z0-9]/g,""),"LTDA")<=2){const resto=w.slice(0,-1).join("");w[w.length-1]=resto===resto.toUpperCase()?"LTDA":"Ltda"}}
  w=w.map(corrigirPalavra);
  return w.join(" ").replace(/^[^A-Za-zÀ-ú0-9]+|[^A-Za-zÀ-ú0-9.)]+$/g,"").trim();
}
function loadImage(blob){return new Promise((res,rej)=>{const u=URL.createObjectURL(blob);const i=new Image();i.onload=()=>{URL.revokeObjectURL(u);res(i)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("img"))};i.src=u;})}
function toCanvas(img,max,up){const s=Math.min(up?4:1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);return c}
function findQr(img){
  if(typeof jsQR!=="function") return null;
  for(const max of [1400,900,2200]){
    const c=toCanvas(img,max);const d=c.getContext("2d").getImageData(0,0,c.width,c.height);
    const q=jsQR(d.data,c.width,c.height,{inversionAttempts:"attemptBoth"});
    if(q&&q.data) return q.data;
  }
  if(window.QrExtra){try{return QrExtra.ler(img)}catch(e){}}
  return null;
}
function binarize(c){ // adaptive threshold (local mean): handles shadows and faded thermal print
  const W=c.width,H=c.height,x=c.getContext("2d"),d=x.getImageData(0,0,W,H),p=d.data,g=new Uint8Array(W*H);
  for(let i=0,j=0;i<p.length;i+=4,j++)g[j]=(77*p[i]+150*p[i+1]+29*p[i+2])>>8;
  const I=new Uint32Array((W+1)*(H+1));
  for(let y=0;y<H;y++){let row=0;for(let k=0;k<W;k++){row+=g[y*W+k];I[(y+1)*(W+1)+k+1]=I[y*(W+1)+k+1]+row}}
  const r=Math.max(8,Math.round(W*0.02)),C=10;
  for(let y=0;y<H;y++){const y0=Math.max(0,y-r),y1=Math.min(H,y+r+1);
    for(let k=0;k<W;k++){const x0=Math.max(0,k-r),x1=Math.min(W,k+r+1);
      const m=(I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0])/((y1-y0)*(x1-x0));
      const v=g[y*W+k]<m-C?0:255,i=(y*W+k)*4;p[i]=p[i+1]=p[i+2]=v}}
  x.putImageData(d,0,0);return c}
function grayscale(c){const x=c.getContext("2d");const d=x.getImageData(0,0,c.width,c.height);const p=d.data;
  for(let i=0;i<p.length;i+=4){let g=.299*p[i]+.587*p[i+1]+.114*p[i+2];g=Math.max(0,Math.min(255,(g-128)*1.35+128));p[i]=p[i+1]=p[i+2]=g}
  x.putImageData(d,0,0);return c}
function withTimeout(p,ms){return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))])}
function getWorker(onProg){
  if(!workerP){
    if(!window.Tesseract) return Promise.reject(new Error("ocr-lib"));
    workerP=withTimeout(Tesseract.createWorker("por",1,{
        workerPath:abs("vendor/tesseract/worker.min.js"),corePath:abs("vendor/tesseract/"),langPath:abs("vendor/tesseract/lang"),
        workerBlobURL:false,gzip:true,cacheMethod:"none",
        logger:m=>getWorker._cb&&getWorker._cb(m)
      }),90000);
    workerP.catch(()=>{workerP=null});
  }
  getWorker._cb=onProg;
  return workerP;
}
async function pdfToImage(file){
  const lib=window.pdfjsLib; if(!lib) throw new Error("pdf-lib");
  lib.GlobalWorkerOptions.workerSrc=abs("vendor/pdf.worker.min.js");
  const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  const pages=[];
  for(let i=1;i<=Math.min(pdf.numPages,3);i++){
    const pg=await pdf.getPage(i);const v0=pg.getViewport({scale:1});
    const scale=Math.min(1600/v0.width,9000/v0.height,4);const v=pg.getViewport({scale});
    const c=document.createElement("canvas");c.width=Math.round(v.width);c.height=Math.round(v.height);
    const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
    await pg.render({canvasContext:x,viewport:v}).promise;pages.push(c);
  }
  const W=Math.max(...pages.map(c=>c.width)),H=pages.reduce((s,c)=>s+c.height,0);
  const out=document.createElement("canvas");out.width=W;out.height=H;const ox=out.getContext("2d");
  ox.fillStyle="#fff";ox.fillRect(0,0,W,H);let y=0;for(const c of pages){ox.drawImage(c,0,y);y+=c.height}
  return await new Promise(r=>out.toBlob(r,"image/jpeg",0.9));
}
function isPdf(f){return f&&(f.type==="application/pdf"||/\.pdf$/i.test(f.name||""))}PALAVRAS.push(..."MATERIAIS MATERIAL CONSTRUCAO CONSTRUCOES HIDRAULICA ELETRICA TINTAS FERRAGENS FERRAGISTA MADEIREIRA DEPOSITO HOME CENTER LOCACOES LOCACAO ENGENHARIA CONSTRUTOR CONSTRUTORA COMERCIO SERVICOS INDUSTRIA DISTRIBUIDORA VIDRACARIA MARMORARIA CERAMICA REVESTIMENTOS".split(" "));

function detectarMoeda(t){
  t=String(t||"");
  if(/\bR\s?\$|CNPJ|NFC-?e|SEFAZ|DANFE/i.test(t)) return "";
  const regras=[["USD",/US\s?\$|\bUSD\b/],["EUR",/€|\bEUR\b|\bIVA\b/],["GBP",/£|\bGBP\b|\bVAT\b/],["ARS",/\bARS\b|\bCUIT\b/],["CLP",/\bCLP\b|\bRUT\b/],
    ["UYU",/\bUYU\b|\$U\b/],["PYG",/\bPYG\b|₲|\bGs\.?\s?\d/],["MXN",/\bMXN\b|\bRFC\b/],["CAD",/\bCAD\b|\bC\$|\bGST\b|\bHST\b/],["CHF",/\bCHF\b/],["JPY",/\bJPY\b|円/]];
  for(const [c,re] of regras) if(re.test(t)) return c;
  return "";
}
