/* ===================================================================
   Habitat — gera um PowerPoint EDITÁVEL do painel, no próprio aparelho.
   Modelo "Vanguarda" (verde 257226/84BD00, Arial), o mesmo das
   apresentações dos painéis: fica no slide mestre e no tema do arquivo,
   então slide novo criado no PowerPoint já sai no mesmo padrão.
   Textos, tabelas e gráficos são nativos (editáveis); fotos são imagem.
   Logotipo: não vem no app (repositório público). O usuário escolhe a
   imagem uma vez em "Logo da apresentação" e ela fica só no aparelho.
   Nada sai do aparelho: PptxGenJS (vendor/pptxgen.bundle.js, MIT).
   =================================================================== */
(function(){
const T={pri:'257226',acc:'84BD00',dk:'141414',mut:'6B6B6B',card:'F2F7E9',ln:'E4EADE',soft2:'C9E4A0',zebra:'F7FAF1',
 capa:['2E8B2E','0A1F0B'],capaK:'A9D96B',capaTx:'C4D9B0',r:'C0392B',y:'B07D00',g:'257226',
 serie:['257226','84BD00','1E5C1F','A9D96B','5E9E2F','C9E4A0','0F2E10','6B6B6B']};
const FONTE='Arial';
const ST={g:'No trilho',y:'Atenção',r:'Em risco',n:'Não iniciada'};
const LOGO_KEY='hab_logo_apresentacao';
function carregar(){
 if(window.PptxGenJS)return Promise.resolve();
 return new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/pptxgen.bundle.js';s.onload=res;s.onerror=()=>rej(new Error('não carregou o gerador de PowerPoint'));document.head.appendChild(s)});
}
const R=v=>Math.round(Number(v)||0);
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mLab=m=>(MES[+String(m).slice(5,7)-1]||m)+'/'+String(m).slice(2,4);
async function fotoData(f){
 try{const s=f.tsrc||f.src;if(!s)return null;if(s.startsWith('data:'))return s;
  const b=await (await fetch(s)).blob();return await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(b)})}catch(e){return null}
}
function fundoCapa(){ // gradiente do modelo, desenhado no aparelho
 const c=document.createElement('canvas');c.width=1600;c.height=900;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,1600,900);g.addColorStop(0,'#'+T.capa[0]);g.addColorStop(1,'#'+T.capa[1]);x.fillStyle=g;x.fillRect(0,0,1600,900);
 const r=x.createRadialGradient(1350,150,0,1350,150,700);r.addColorStop(0,'rgba(132,189,0,.28)');r.addColorStop(1,'rgba(132,189,0,0)');x.fillStyle=r;x.fillRect(0,0,1600,900);
 x.strokeStyle='rgba(255,255,255,.06)';x.lineWidth=2;for(let i=0;i<9;i++){x.beginPath();x.arc(1600,900,260+i*90,Math.PI,1.5*Math.PI);x.stroke()}
 return c.toDataURL('image/png');
}
const logo=()=>{try{return localStorage.getItem(LOGO_KEY)||window.HAB_LOGO_PADRAO||''}catch(e){return window.HAB_LOGO_PADRAO||''}};
window.escolherLogoApresentacao=function(){
 const i=document.createElement('input');i.type='file';i.accept='image/png,image/jpeg';
 i.onchange=async()=>{const f=i.files[0];if(!f)return;const d=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});
  try{localStorage.setItem(LOGO_KEY,d);toast('Logo salvo neste aparelho. Vai em todas as apresentações.')}catch(e){toast('Imagem grande demais. Use um PNG menor.')}};
 i.click();
};
window.tirarLogoApresentacao=function(){try{localStorage.removeItem(LOGO_KEY)}catch(e){}toast('Logo removido.')};
/* tema do arquivo (cores e fontes), para slides novos saírem no padrão */
async function aplicarTema(blob){
 if(!window.JSZip)return blob;
 const z=await JSZip.loadAsync(blob);
 const tf=Object.keys(z.files).filter(n=>/^ppt\/theme\/theme\d+\.xml$/.test(n));
 const cs=`<a:clrScheme name="Vanguarda"><a:dk1><a:srgbClr val="${T.dk}"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="${T.pri}"/></a:dk2><a:lt2><a:srgbClr val="${T.card}"/></a:lt2>`+
  T.serie.slice(0,6).map((c,i)=>`<a:accent${i+1}><a:srgbClr val="${i===5?T.mut:c}"/></a:accent${i+1}>`).join('')+`<a:hlink><a:srgbClr val="${T.pri}"/></a:hlink><a:folHlink><a:srgbClr val="1E5C1F"/></a:folHlink></a:clrScheme>`;
 for(const n of tf){let x=await z.file(n).async('string');
  x=x.replace(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/,cs).replace(/(<a:majorFont>\s*<a:latin typeface=")[^"]*/,'$1'+FONTE).replace(/(<a:minorFont>\s*<a:latin typeface=")[^"]*/,'$1'+FONTE);
  z.file(n,x)}
 const ga=(c,a)=>`<a:srgbClr val="${c}"><a:alpha val="${a}"/></a:srgbClr>`;
 const grad=(c,a0,a1,ang)=>`<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${ga(c,a0)}</a:gs><a:gs pos="100000">${ga(c,a1)}</a:gs></a:gsLst><a:lin ang="${ang}" scaled="0"/></a:gradFill>`;
 const sf=/<a:solidFill>\s*<a:srgbClr val="([0-9A-Fa-f]{6})"\s*(?:\/>|>[\s\S]*?<\/a:srgbClr>)\s*<\/a:solidFill>/;
 for(const n of Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n))){
  let x=await z.file(n).async('string');
  x=x.replace(/<p:sp>[\s\S]*?<\/p:sp>/g,sp=>{const m=sp.match(/name="(GB|GBN|GLH|GLS)\|([0-9A-Fa-f]{6})"/);if(!m)return sp;const [,t,c]=m;
   let f=t==='GB'?grad(c,38000,92000,0):t==='GBN'?grad(c,38000,92000,10800000):t==='GLS'?grad(c,45000,90000,0):grad('FFFFFF',55000,0,5400000);
   sp=sp.replace(sf,f);if(t==='GB'||t==='GBN')sp=sp.replace(/<a:ln([^>]*)>\s*<a:solidFill>[\s\S]*?<\/a:solidFill>/,`<a:ln$1><a:solidFill>${ga('FFFFFF',70000)}</a:solidFill>`);return sp});
  z.file(n,x)}
 for(const n of Object.keys(z.files).filter(n=>/^ppt\/charts\/chart\d+\.xml$/.test(n))){ // rosca: vidro também
  let x=await z.file(n).async('string');if(!/doughnutChart/.test(x))continue;
  x=x.replace(/<c:dPt>[\s\S]*?<\/c:dPt>/g,d=>d.replace(sf,(a,c)=>`<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${ga(c,95000)}</a:gs><a:gs pos="100000">${ga(c,55000)}</a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill>`));
  z.file(n,x)}
 return await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
}

/* fotos anexadas na hora de gerar (só nesta sessão; não vão para os dados) */
const ANEXO={};
async function reduzir(file,max){ // foto anexada → JPEG de até max px (slide nítido sem pesar)
 const url=URL.createObjectURL(file);try{const im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=url});
  const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.86)}catch(e){return null}finally{URL.revokeObjectURL(url)}
}
const cssD=document.createElement('style');cssD.textContent=`.px-bg{position:fixed;inset:0;z-index:9999;background:rgba(15,22,30,.5);display:flex;align-items:center;justify-content:center;padding:12px}
.px-m{background:#fff;color:#1c2433;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.3);padding:18px 20px;width:min(640px,96vw);max-height:90vh;display:flex;flex-direction:column;font:14px Segoe UI,Roboto,Arial,sans-serif}
.px-m h2{margin:0 0 4px;font-size:19px}.px-m p{margin:0 0 10px;color:#5d6773;font-size:13px}
.px-l{overflow:auto;border:1px solid #e3e8ee;border-radius:12px}.px-r{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid #eef2f5}.px-r:last-child{border:0}
.px-r b{flex:1;font-size:13.5px;font-weight:600}.px-r span{color:#5d6773;font-size:12px;white-space:nowrap}
.px-r label{border:1px solid #257226;color:#257226;border-radius:9px;padding:4px 10px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}.px-r input{display:none}
.px-a{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;align-items:center;flex-wrap:wrap}.px-a .sp{flex:1}
.px-a button{border:0;border-radius:10px;padding:10px 16px;font:inherit;font-weight:700;cursor:pointer}.px-a .ok{background:#257226;color:#fff}.px-a .no{background:#eef2f5;color:#1c2433}
.px-ck{display:flex;gap:8px;align-items:center;font-size:13px;color:#1c2433}`;document.head.appendChild(cssD);
window.gerarPptx=function(){
 if(!OBRAS.length){toast('Não há obras para gerar o PowerPoint.');return}
 const L=model().list.slice().sort((a,b)=>b.o.orc-a.o.orc);
 const nF=id=>FOT.filter(f=>f.obra===id&&f.src&&!/^data:image\/svg/.test(f.src)).length;
 const d=document.createElement('div');d.className='px-bg';d.onclick=e=>{if(e.target===d)d.remove()};
 const linha=({o})=>`<div class="px-r"><b>${esc(o.nome)}</b><span id="px_n_${o.id}">${nF(o.id)} foto(s)${(ANEXO[o.id]||[]).length?' + '+ANEXO[o.id].length+' anexada(s)':''}</span><label>📎 Anexar fotos<input type="file" accept="image/*" multiple data-o="${o.id}"></label></div>`;
 d.innerHTML=`<div class="px-m"><h2>⬇ PowerPoint · modelo Usiminas</h2><p>Cada obra com foto ganha um slide com os números dela e as fotos. Para fotos nítidas, anexe as originais (por exemplo, as do zip que o Max manda): as do link são miniaturas.</p>
 <div class="px-l">${L.map(linha).join('')}</div>
 <div class="px-a"><label class="px-ck"><input type="checkbox" id="px_fo" checked> Slide de fotos por obra</label><span class="sp"></span><button class="no" id="px_x">Cancelar</button><button class="ok" id="px_ok">Gerar PowerPoint</button></div></div>`;
 document.body.appendChild(d);
 d.querySelectorAll('input[type=file]').forEach(i=>i.onchange=()=>{const id=i.dataset.o;ANEXO[id]=(ANEXO[id]||[]).concat(Array.from(i.files||[]));const e=d.querySelector('#px_n_'+CSS.escape(id));if(e)e.textContent=`${nF(id)} foto(s) + ${ANEXO[id].length} anexada(s)`;i.value=''});
 d.querySelector('#px_x').onclick=()=>d.remove();
 d.querySelector('#px_ok').onclick=()=>{const fo=d.querySelector('#px_fo').checked;d.remove();gerar({fotosObra:fo})};
};

/* Ícone do assunto no canto superior direito de cada slide (pedido do Victor).
   Desenhos da biblioteca Lucide (licença ISC, https://lucide.dev). */
const ICONES_SVG={"hard-hat": "<path d=\"M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5\" /> <path d=\"M14 6a6 6 0 0 1 6 6v3\" /> <path d=\"M4 15v-3a6 6 0 0 1 6-6\" /> <rect x=\"2\" y=\"15\" width=\"20\" height=\"4\" rx=\"1\" />", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\" /> <path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\" />", "trending-up": "<polyline points=\"22 7 13.5 15.5 8.5 10.5 2 17\" /> <polyline points=\"16 7 22 7 22 13\" />", "construction": "<rect x=\"2\" y=\"6\" width=\"20\" height=\"8\" rx=\"1\" /> <path d=\"M17 14v7\" /> <path d=\"M7 14v7\" /> <path d=\"M17 3v3\" /> <path d=\"M7 3v3\" /> <path d=\"M10 14 2.3 6.3\" /> <path d=\"m14 6 7.7 7.7\" /> <path d=\"m8 6 8 8\" />", "calendar-clock": "<path d=\"M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5\" /> <path d=\"M16 2v4\" /> <path d=\"M8 2v4\" /> <path d=\"M3 10h5\" /> <path d=\"M17.5 17.5 16 16.3V14\" /> <circle cx=\"16\" cy=\"16\" r=\"6\" />", "hand-coins": "<path d=\"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\" /> <path d=\"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\" /> <path d=\"m2 16 6 6\" /> <circle cx=\"16\" cy=\"9\" r=\"2.9\" /> <circle cx=\"6\" cy=\"5\" r=\"3\" />", "clipboard-list": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /> <path d=\"M12 11h4\" /> <path d=\"M12 16h4\" /> <path d=\"M8 11h.01\" /> <path d=\"M8 16h.01\" />", "banknote": "<rect width=\"20\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" /> <path d=\"M6 12h.01M18 12h.01\" />", "receipt": "<path d=\"M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z\" /> <path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\" /> <path d=\"M12 17.5v-11\" />", "camera": "<path d=\"M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z\" /> <circle cx=\"12\" cy=\"13\" r=\"3\" />"};
function icoPng(n,cor){return new Promise(res=>{const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24" fill="none" stroke="#${cor}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONES_SVG[n]}</svg>`;
 const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').drawImage(im,0,0,256,256);res(c.toDataURL('image/png'))};im.onerror=()=>res(null);
 im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})}
async function icones(){const R={};for(const n of Object.keys(ICONES_SVG)){R[n]=await icoPng(n,T.pri);R[n+'_b']=await icoPng(n,'FFFFFF')}return R}
async function gerar(OPT){
 if(!OBRAS.length){toast('Não há obras para gerar o PowerPoint.');return}
 toast('Gerando o PowerPoint…');
 try{await carregar()}catch(e){toast('Sem internet na 1ª vez: '+e.message+'.');return}
 const M=model(),P=M.peia,L=M.list,hoje=fmt(S.hoje);
 const rec=(()=>{try{return Object.values(JSON.parse(localStorage.getItem('hab_recv')||'{}')).sort((a,b)=>a.em<b.em?1:-1)[0]}catch(e){return null}})();
 const de=OBRAS.some(o=>o._de)&&rec?rec.de:((typeof envCfg==='function'&&envCfg().nome)||'');
 const orcT=L.reduce((s,x)=>s+x.o.orc,0),gT=L.reduce((s,x)=>s+x.c.gasto,0),pOrcT=orcT?gT/orcT*100:0;
 const temPea=P.tot>0,base=temPea?P.tot:orcT,gasto=temPea?P.real:gT,saldo=base-gasto,pct=base?gasto/base*100:0;
 const av=orcT?Math.round(L.reduce((s,x)=>s+x.c.avanco*x.o.orc,0)/orcT):0;
 const lanc=LANC.filter(l=>OBRAS.some(o=>o.id===l.obra)).sort((a,b)=>(b.data||'')>(a.data||'')?1:-1);
 const LG=logo();
 const PZ=window.habPrazoTotal?habPrazoTotal(L):{R:[],d:null,EV:0,AC:0,dif:0,bases:[]};
 const IC=await icones();

 const p=new PptxGenJS();p.layout='LAYOUT_WIDE';p.title='Habitat — painel de obras';p.subject='Posição em '+hoje;p.company='Habitat';if(de)p.author=de;
 p.theme={headFontFace:FONTE,bodyFontFace:FONTE};
 const rodape=`Habitat · Gestão de obras · posição em ${hoje}${de?' · dados de '+de:''} · uso interno`;
 const logoObj=(x,y,w,h)=>LG?[{image:{data:LG,x,y,w,h,sizing:{type:'contain',w,h}}}]:[];
 p.defineSlideMaster({title:'CAPA',background:{data:fundoCapa()},objects:[...logoObj(0.7,0.62,1.6,0.597),{rect:{x:0.7,y:1.55,w:0.55,h:0.035,fill:{color:T.acc}}}]});
 p.defineSlideMaster({title:'CONTEUDO',background:{color:'FFFFFF'},margin:[0.4,0.55,0.6,0.55],objects:[
  {rect:{x:0,y:0,w:13.333,h:0.07,fill:{color:T.acc}}},...logoObj(0.55,0.42,1.45,0.541),
  {text:{text:rodape,options:{x:0.55,y:7.08,w:10.5,h:0.24,fontFace:FONTE,fontSize:8.5,color:T.mut,margin:0}}},
  {placeholder:{options:{name:'kicker',type:'body',x:0.55,y:1.0,w:10.2,h:0.28,fontFace:FONTE,fontSize:10,bold:true,color:T.acc,charSpacing:1.5,margin:0},text:''}},
  {placeholder:{options:{name:'title',type:'title',x:0.55,y:1.28,w:11.4,h:0.6,fontFace:FONTE,fontSize:25,bold:true,color:T.dk,margin:0,valign:'middle',align:'left'},text:''}}],
  slideNumber:{x:12.3,y:7.08,w:0.5,h:0.24,fontFace:FONTE,fontSize:8.5,color:T.mut,align:'right'}});
 const ico=(s,n,esc)=>{const d=IC[n+(esc?'_b':'')];if(!d)return;const x=12.05,y=0.4,w=0.74;
  s.addShape(p.ShapeType.roundRect,{x,y,w,h:w,rectRadius:0.16,fill:{color:esc?'FFFFFF':'EEF5E3',transparency:esc?82:0},line:{color:esc?'FFFFFF':'D6E8BF',width:1,transparency:esc?60:0}});
  s.addImage({data:d,x:x+0.15,y:y+0.15,w:w-0.3,h:w-0.3,altText:n})};
 const slide=(k,t,sub,ic)=>{const s=p.addSlide({masterName:'CONTEUDO'});s.addText(k.toUpperCase(),{placeholder:'kicker'});s.addText(t,{placeholder:'title'});if(ic)ico(s,ic);
  if(sub)s.addText(sub,{x:0.55,y:1.9,w:12.2,h:0.32,fontFace:FONTE,fontSize:13,color:T.mut,margin:0});return s};
 const Y0=2.35,HC=4.6; // início e altura útil do conteúdo
 const kpi=(s,x,y,w,rot,val,cor,sub)=>{s.addShape(p.ShapeType.roundRect,{x,y,w,h:1.25,fill:{color:T.card},line:{color:T.ln},rectRadius:0.1});
  s.addShape(p.ShapeType.rect,{x,y:y+0.18,w:0.06,h:0.89,fill:{color:cor||T.acc},line:{color:cor||T.acc}});
  s.addText(rot,{x:x+0.22,y:y+0.1,w:w-0.35,h:0.32,fontFace:FONTE,fontSize:12,color:T.mut,margin:0});
  s.addText(val,{x:x+0.22,y:y+0.42,w:w-0.35,h:0.5,fontFace:FONTE,fontSize:24,bold:true,color:cor||T.dk,margin:0});
  if(sub)s.addText(sub,{x:x+0.22,y:y+0.92,w:w-0.35,h:0.26,fontFace:FONTE,fontSize:10,color:T.mut,margin:0})};
 const eixo={catAxisLabelFontFace:FONTE,valAxisLabelFontFace:FONTE,legendFontFace:FONTE,catAxisLabelColor:T.dk,valAxisLabelColor:T.mut,valGridLine:{color:T.ln,size:1},catGridLine:{style:'none'}};
 const th=(t,al)=>({text:t,options:{bold:true,color:'FFFFFF',fill:{color:T.pri},align:al||'left'}});
 const zb=i=>({fill:{color:i%2?'FFFFFF':T.zebra},color:T.dk});
 const corTx={g:T.g,y:T.y,r:T.r,n:T.mut};


 /* barras "vidro": formas arredondadas; o degradê translúcido e o brilho são aplicados em aplicarTema() */
 const hbar=(s,o)=>{ // o:{x,y,w,h,cats,ser:[{name,vals,cor}],fmt,labW,fs}
  const k=o.ser.length,n=o.cats.length,leg=k>1?0.38:0,labW=o.labW||3.1,valW=o.valW||0.95,fs=o.fs||10.5;
  if(k>1){let lx=o.x+labW;o.ser.forEach(z=>{s.addShape(p.ShapeType.roundRect,{x:lx,y:o.y+0.08,w:0.34,h:0.17,rectRadius:0.085,fill:{color:z.cor},line:{type:'none'},objectName:'GLS|'+z.cor});
   s.addText(z.name,{x:lx+0.42,y:o.y,w:2.6,h:0.32,fontFace:FONTE,fontSize:11.5,color:T.dk,margin:0,valign:'middle'});lx+=0.42+Math.min(2.6,z.name.length*0.085+0.3)})}
  const all=o.ser.flatMap(z=>z.vals).filter(v=>v!=null),mn=Math.min(0,...all),mx=Math.max(0,...all)||1;
  const x0=o.x+labW,pw=o.w-labW-valW-(mn<0?valW:0),xs=x0+(mn<0?valW:0),X=v=>xs+(v-mn)/(mx-mn)*pw,Z=X(0),y0=o.y+leg,ph=(o.h-leg)/n;
  const bh=Math.min(0.32,ph*0.9/k);
  s.addShape(p.ShapeType.line,{x:Z,y:y0,w:0,h:o.h-leg,line:{color:'C8CFC4',width:1}});
  o.cats.forEach((c,i)=>{const yc=y0+i*ph;
   s.addText(c,{x:o.x,y:yc,w:labW-0.15,h:ph,fontFace:FONTE,fontSize:fs,color:T.dk,align:'right',valign:'middle',margin:0,bold:!!(o.bold&&o.bold(i)),fit:'shrink'});
   o.ser.forEach((z,j)=>{const v=z.vals[i];if(v==null)return;const by=yc+(ph-bh*k)/2+j*bh+bh*0.06,hh=bh*0.9;
    let bw=Math.abs(X(v)-Z);const neg=v<0,cor=z.corF?z.corF(v,i):z.cor;
    if(bw>0.005){bw=Math.max(bw,hh);const bx=neg?Z-bw:Z;
     s.addShape(p.ShapeType.roundRect,{x:bx,y:by,w:bw,h:hh,rectRadius:hh/2,fill:{color:cor},line:{color:'FFFFFF',width:0.75},objectName:(neg?'GBN|':'GB|')+cor});
     s.addShape(p.ShapeType.roundRect,{x:bx+hh*0.18,y:by+hh*0.1,w:Math.max(0.01,bw-hh*0.36),h:hh*0.42,rectRadius:hh*0.21,fill:{color:'FFFFFF'},line:{type:'none'},objectName:'GLH|FFFFFF'});}
    const t=o.fmt(v);if(t)s.addText(t,{x:neg?Z-bw-valW-0.05:Z+bw+0.06,y:by-0.03,w:valW,h:hh+0.06,fontFace:FONTE,fontSize:Math.min(10,fs-0.5),bold:true,color:neg?T.r:T.dk,align:neg?'right':'left',valign:'middle',margin:0});
   })});
 };

 /* 1. capa */
 let s=p.addSlide({masterName:'CAPA'});ico(s,'hard-hat',true);
 s.addText('HABITAT · GESTÃO DE OBRAS',{x:0.7,y:2.3,w:9,h:0.3,fontFace:FONTE,fontSize:11.5,bold:true,color:T.capaK,charSpacing:1.5,margin:0});
 s.addText('Painel de obras',{x:0.66,y:2.72,w:11.5,h:1.1,fontFace:FONTE,fontSize:50,bold:true,color:'FFFFFF',margin:0});
 s.addText(`Posição em ${hoje}${de?' · dados enviados por '+de:''}`,{x:0.7,y:3.95,w:11,h:0.5,fontFace:FONTE,fontSize:22,color:T.capaTx,margin:0});
 s.addShape(p.ShapeType.roundRect,{x:0.7,y:5.3,w:3.9,h:1.1,rectRadius:0.08,fill:{color:'FFFFFF'},line:{color:'FFFFFF'}});
 s.addText((temPea?'Saldo do '+P.nome:'Saldo das obras').toUpperCase(),{x:0.95,y:5.5,w:3.5,h:0.28,fontFace:FONTE,fontSize:9.5,bold:true,color:T.acc,margin:0});
 s.addText(brl(saldo),{x:0.95,y:5.78,w:3.55,h:0.45,fontFace:FONTE,fontSize:20,bold:true,color:saldo<0?T.r:T.pri,margin:0,fit:'shrink'});
 const capaN=(x,w,rot,val)=>s.addText([{text:rot.toUpperCase(),options:{fontSize:9.5,bold:true,color:T.capaK,breakLine:true}},{text:val,options:{fontSize:26,bold:true,color:'FFFFFF'}}],{x,y:5.38,w,h:0.95,fontFace:FONTE,margin:0,valign:'top'});
 capaN(4.95,2.4,'Execução física',av+'%');capaN(7.35,2.6,'Orçamento gasto',pc(pOrcT,0));
 if(PZ.d!=null)capaN(9.95,2.9,'Prazo (média)',PZ.d===0?'no prazo':habDTxt(PZ.d));
 s.addText(rodape.replace(/^Habitat · /,'')+' · gerado em '+new Date().toLocaleDateString('pt-BR'),{x:0.7,y:6.88,w:11,h:0.26,fontFace:FONTE,fontSize:9.5,color:'A9C98A',margin:0});

 /* 2. resumo */
 s=slide('Resumo',temPea?'Saldo do '+P.nome:'Saldo das obras',temPea?`Ciclo ${fmt(PROG.ini)} a ${fmt(PROG.fim)} · situação: ${ST[P.cor]||'—'}`:'Orçamento PEA não informado: valores pelo orçamento das obras');ico(s,'wallet');
 kpi(s,0.55,Y0,3.05,'Orçamento',brl(base));
 kpi(s,3.8,Y0,3.05,'Gasto até hoje',brl(gasto),null,pc(pct,1)+' do orçamento');
 kpi(s,0.55,Y0+1.45,3.05,'Saldo',brl(saldo),saldo<0?T.r:T.pri);
 kpi(s,3.8,Y0+1.45,3.05,'Execução física × orçamento gasto',`${av}% × ${pc(pOrcT,0)}`,pOrcT>av+10?T.r:null,'das obras, ponderado pelo orçamento');
 kpi(s,0.55,Y0+2.9,3.05,'Obras',String(L.length),null,`${L.filter(x=>x.c.status==='Em andamento').length} em andamento · ${L.filter(x=>x.c.status==='Concluída').length} concluídas`);
 kpi(s,3.8,Y0+2.9,3.05,temPea?'Projeção de fechamento':'Despesas lançadas',temPea?brl(P.proj):String(lanc.length),temPea&&P.proj>P.tot?T.r:null,temPea?pc(P.pctProj,0)+' do orçamento':'');
 s.addChart(p.charts.DOUGHNUT,[{name:'PEA',labels:['Gasto','Saldo'],values:[R(gasto),Math.max(0,R(saldo))]}],
  {x:7.2,y:Y0-0.1,w:5.6,h:HC+0.2,holeSize:62,chartColors:[T.pri,T.soft2],showLegend:true,legendPos:'b',legendFontSize:13,legendFontFace:FONTE,
   showPercent:true,showValue:false,dataLabelColor:'FFFFFF',dataLabelFontSize:14,dataLabelFontBold:true,showTitle:true,title:'Quanto do orçamento já foi gasto',titleFontSize:14,titleColor:T.dk,titleFontFace:FONTE});

 /* 3. gasto mês a mês */
 const rows=(P.rows||[]);
 if(temPea&&rows.length>1){
  const ult=rows.filter(r=>r.cumReal!=null).pop();
  s=slide('Orçamento','Gasto mês a mês (acumulado)',`Gasto real ${ult?brl(ult.cumReal):'—'} até ${ult?mLab(ult.m):''} · planejado ${ult?brl(ult.cumPlan):'—'} · teto ${brl(P.tot)}`);ico(s,'trending-up');
  const lab=rows.map(r=>mLab(r.m));
  s.addChart(p.charts.LINE,[
   {name:'Gasto real',labels:lab,values:rows.map(r=>r.cumReal==null?null:R(r.cumReal))},
   {name:'Planejado',labels:lab,values:rows.map(r=>R(r.cumPlan))},
   {name:'Teto '+P.nome,labels:lab,values:rows.map(()=>R(P.tot))}],
   {x:0.55,y:Y0,w:12.2,h:HC,chartColors:[T.pri,T.acc,T.r],lineSize:3,lineDataSymbol:'circle',lineDataSymbolSize:6,
    catAxisLabelFontSize:12,valAxisLabelFontSize:12,valAxisLabelFormatCode:'#,##0',showLegend:true,legendPos:'t',legendFontSize:13,displayBlanksAs:'gap',...eixo});
 }

 /* 4. execução física x orçamento gasto (%) */
 const Lo=L.slice().sort((a,b)=>b.o.orc-a.o.orc),top=Lo.slice(0,11);
 const nomeCurto=x=>{const t=x.o.id+' · '+x.o.nome;return t.length>38?t.slice(0,36)+'…':t};
 s=slide('Obras','Execução física × orçamento gasto',`Total: execução ${av}% · orçamento gasto ${pc(pOrcT,0)}${pOrcT>av+10?' · gasto à frente da execução':''}${L.length>11?` · as 11 maiores de ${L.length} obras`:''}`);ico(s,'construction');
 const cat=['TOTAL',...top.map(nomeCurto)];
 hbar(s,{x:0.55,y:Y0,w:12.2,h:HC,cats:cat,bold:i=>i===0,ser:[{name:'Execução física',vals:[av,...top.map(x=>R(x.c.avanco))],cor:T.acc},{name:'Orçamento gasto',vals:[R(pOrcT),...top.map(x=>R(x.c.consumo))],cor:T.pri}],fmt:v=>v+'%',labW:3.6});

 /* 4b. prazo (dias ganhos/atrasados) x custo */
 const PR=PZ.R.filter(z=>z.p.d!=null).sort((a,b)=>b.x.o.orc-a.x.o.orc).slice(0,12);
 if(PR.length){
  const bt=PZ.bases.length===1?PZ.bases[0]:'cronograma de cada obra';
  s=slide('Prazo e custo','Dias ganhos ou atrasados × orçado e gasto',`Prazo: ${PZ.d==null?'sem dado':PZ.d===0?'no prazo':habDTxt(PZ.d)+(PZ.d>0?' adiantadas':' de atraso')} (média das obras em andamento) · Custo: gasto ${PZ.dif>=0?'abaixo':'acima'} do executado em ${brl(Math.abs(PZ.dif))}`);ico(s,'calendar-clock');
  const nm=PR.map(z=>{const t=z.x.o.id+' · '+z.x.o.nome;return t.length>30?t.slice(0,28)+'…':t});
  hbar(s,{x:0.55,y:Y0,w:6.3,h:HC-0.3,cats:nm,ser:[{name:'Dias (+ ganho · − atraso)',vals:PR.map(z=>z.p.d),cor:T.pri,corF:v=>v<0?T.r:T.pri}],fmt:v=>(v>0?'+':v<0?'−':'')+Math.abs(v)+' d',labW:2.5,valW:0.6,fs:9.5});
  s.addText('← atraso   ·   ganho →',{x:0.55+2.5,y:Y0+HC-0.28,w:6.3-2.5,h:0.26,fontFace:FONTE,fontSize:9.5,color:T.mut,align:'center',margin:0});
  const hd=[th('Obra'),th('Prazo','right'),th('Orçado','right'),th('Gasto','right'),th('Executado','right'),th('Dif.','right')];
  const lin=PR.map((z,i)=>{const {o,c}=z.x,q=z.p,f={...zb(i),fontSize:9.5};return[{text:o.id,options:f},{text:habDTxt(q.d)+(q.conc?' (entregue)':''),options:{...f,align:'right',bold:true,color:q.d>=0?T.g:T.r}},
   {text:brlK(o.orc),options:{...f,align:'right'}},{text:brlK(c.gasto),options:{...f,align:'right'}},{text:brlK(q.EV),options:{...f,align:'right'}},{text:(q.dif>=0?'−':'+')+brlK(Math.abs(q.dif)).replace('R$ ',''),options:{...f,align:'right',bold:true,color:q.dif>=0?T.g:T.r}}]});
  const ft={bold:true,fill:{color:T.card},color:T.dk,fontSize:9.5};
  lin.push([{text:'TOTAL',options:ft},{text:PZ.d==null?'—':habDTxt(PZ.d),options:{...ft,align:'right',color:PZ.d>=0?T.g:T.r}},{text:brlK(orcT),options:{...ft,align:'right'}},{text:brlK(PZ.AC),options:{...ft,align:'right'}},{text:brlK(PZ.EV),options:{...ft,align:'right'}},{text:(PZ.dif>=0?'−':'+')+brlK(Math.abs(PZ.dif)).replace('R$ ',''),options:{...ft,align:'right',color:PZ.dif>=0?T.g:T.r}}]);
  s.addTable([hd,...lin],{x:7.05,y:Y0,w:5.75,colW:[0.8,1.4,0.9,0.9,0.9,0.85],fontFace:FONTE,fontSize:9.5,border:{type:'solid',pt:0.5,color:T.ln},rowH:0.29,valign:'middle'});
  s.addText(`Dias: quanto antes (+) ou depois (−) do previsto a obra chegou ao % que tem hoje · base: ${bt}. Executado = orçamento × % feito; Dif. = gasto − executado (− economia, + gasto a mais).`,{x:7.05,y:Y0+HC-0.42,w:5.75,h:0.5,fontFace:FONTE,fontSize:8.5,color:T.mut,margin:0,valign:'bottom'});
 }

 /* 5. gasto x orçamento por obra (R$) */
 s=slide('Obras','Gasto × orçamento por obra (R$)',L.length>11?`As 11 maiores obras de ${L.length} (todas estão na tabela)`:'Valores em reais');ico(s,'hand-coins');
 hbar(s,{x:0.55,y:Y0,w:12.2,h:HC,cats:top.map(nomeCurto),ser:[{name:'Orçamento',vals:top.map(x=>R(x.o.orc)),cor:T.soft2},{name:'Gasto',vals:top.map(x=>R(x.c.gasto)),cor:T.pri}],fmt:v=>brlK(v),labW:3.6,valW:1.1});

 /* 6. tabela de obras (paginada) */
 const hdr=[th('Obra'),th('Orçamento','right'),th('Gasto','right'),th('Orç. gasto','right'),th('Saldo','right'),th('Execução','right'),th('Esperado','right'),th('Situação'),th('Prazo','center')];
 const POR=10;
 for(let i=0;i<Lo.length;i+=POR){
  s=slide('Obras','Situação das obras'+(Lo.length>POR?` (${i+1}–${Math.min(i+POR,Lo.length)} de ${Lo.length})`:''),'Execução física, orçamento gasto, prazo e situação de cada obra');ico(s,'clipboard-list');
  const linhas=Lo.slice(i,i+POR).map(({o,c},k)=>{const f={...zb(k),fontSize:10.5};
   return[{text:o.id+' · '+o.nome,options:f},{text:brl(o.orc),options:{...f,align:'right'}},{text:brl(c.gasto),options:{...f,align:'right'}},
    {text:pc(c.consumo,0),options:{...f,align:'right',color:c.consumo>100?T.r:T.dk,bold:c.consumo>100}},{text:brl(c.saldo),options:{...f,align:'right',color:c.saldo<0?T.r:T.dk}},
    {text:c.avanco+'%',options:{...f,align:'right',bold:true}},{text:c.status==='Em andamento'?c.esperado+'%':'—',options:{...f,align:'right'}},
    {text:ST[c.cor]||c.status,options:{...f,bold:true,color:corTx[c.cor]||T.dk}},{text:fmt(o.fim),options:{...f,align:'center'}}]});
  s.addTable([hdr,...linhas],{x:0.55,y:Y0,w:12.2,colW:[3.5,1.3,1.2,0.95,1.2,0.9,0.95,1.1,1.1],fontFace:FONTE,fontSize:10.5,border:{type:'solid',pt:0.5,color:T.ln},rowH:0.38,valign:'middle'});
 }

 /* 7. para onde foi o dinheiro */
 const g=new Map();lanc.forEach(l=>g.set(l.grupo||'Outros',(g.get(l.grupo||'Outros')||0)+Number(l.valor||0)));
 const G=[...g.entries()].sort((a,b)=>b[1]-a[1]),gs=G.reduce((a,z)=>a+z[1],0);
 if(G.length){
  s=slide('Despesas','Para onde foi o dinheiro',`${brl(gs)} em ${lanc.length} lançamentos: notas e despesas ${brl(somaV(lanc.filter(l=>!ehMed(l))))} + medições ${brl(somaV(lanc.filter(ehMed)))}`);ico(s,'banknote');
  hbar(s,{x:0.55,y:Y0,w:7.3,h:Math.min(HC,G.length*0.62),cats:G.map(z=>z[0]),ser:[{name:'Gasto',vals:G.map(z=>R(z[1])),cor:T.pri}],fmt:v=>brlK(v),labW:1.8,valW:1.1,fs:12.5});
  s.addTable([[th('Grupo'),th('R$','right'),th('%','right')],
   ...G.map(([k,v],i)=>[{text:k,options:zb(i)},{text:brl(v),options:{...zb(i),align:'right'}},{text:pc(gs?v/gs*100:0,0),options:{...zb(i),align:'right'}}])],
   {x:8.15,y:Y0+0.1,w:4.6,colW:[2.2,1.6,0.8],fontFace:FONTE,fontSize:12,border:{type:'solid',pt:0.5,color:T.ln},rowH:0.38});
 }

 /* 8. últimas despesas */
 if(lanc.length){
  s=slide('Despesas','Últimas despesas','Cada nota ou medição lançada abate do saldo na hora');ico(s,'receipt');
  s.addTable([[th('Data'),th('Obra'),th('Fornecedor'),th('Item'),th('Grupo'),th('Valor','right')],...lanc.slice(0,11).map((l,i)=>{const f=zb(i);return[{text:fmt(l.data),options:f},{text:l.obra,options:f},{text:l.forn||'',options:f},{text:l.item||'',options:f},{text:l.grupo||'',options:f},{text:brl(l.valor),options:{...f,align:'right',bold:true}}]})],
   {x:0.55,y:Y0,w:12.2,colW:[1.1,1.1,3.0,4.0,1.5,1.5],fontFace:FONTE,fontSize:10.5,border:{type:'solid',pt:0.5,color:T.ln},rowH:0.36});
 }

 /* 9. fotos por obra: um slide por local, com os números dela e as fotos (anexadas primeiro) */
 if(OPT.fotosObra){
  const temF=f=>f.src&&!/^data:image\/svg/.test(f.src);
  for(const {o,c} of Lo){
   const dados=FOT.filter(f=>f.obra===o.id&&temF(f)).sort((a,b)=>(b.data+(b.hora||''))>(a.data+(a.hora||''))?1:-1);
   const imgs=[];for(const f of (ANEXO[o.id]||[])){const d=await reduzir(f,1600);if(d)imgs.push({d,t:f.name.replace(/\.[^.]+$/,'')})}
   for(const f of dados){if(imgs.length>=8)break;const d=await fotoData(f);if(d)imgs.push({d,t:`${fmt(f.data)}${f.legenda?' · '+f.legenda:''}`})}
   if(!imgs.length)continue;
   const q=PZ.R.find(z=>z.x.o.id===o.id),pz=q?q.p:null;
   for(let k=0;k<imgs.length;k+=4){
    s=slide('Obra · '+o.id,o.nome+(k?' (continuação)':''),`${c.status} · prazo ${fmt(o.fim)}${o.local?' · '+o.local:''}`);ico(s,'hard-hat');
    const kp=[['Orçamento',brl(o.orc)],['Gasto',brl(c.gasto)+' · '+pc(c.consumo,0)],['Execução física',c.avanco+'%'+(c.status==='Em andamento'?' (previsto '+c.esperado+'%)':'')],
     ['Prazo',pz&&pz.d!=null?habDTxt(pz.d)+(pz.d>0?' adiantada':pz.d<0?' de atraso':''):'sem dado'],['Situação',ST[c.cor]||c.status]];
    kp.forEach(([r,v],i)=>{const y=Y0+i*0.9;s.addShape(p.ShapeType.roundRect,{x:0.55,y,w:3.5,h:0.78,fill:{color:T.card},line:{color:T.ln},rectRadius:0.08});
     s.addShape(p.ShapeType.rect,{x:0.55,y:y+0.14,w:0.05,h:0.5,fill:{color:i===3&&pz&&pz.d<0||i===4&&c.cor==='r'?T.r:T.acc},line:{type:'none'}});
     s.addText(r,{x:0.75,y:y+0.06,w:3.2,h:0.26,fontFace:FONTE,fontSize:10.5,color:T.mut,margin:0});
     s.addText(v,{x:0.75,y:y+0.32,w:3.2,h:0.38,fontFace:FONTE,fontSize:15,bold:true,color:i===4?(corTx[c.cor]||T.dk):T.dk,margin:0,fit:'shrink'})});
    const P4=imgs.slice(k,k+4),n4=P4.length,AW=8.6,AH=4.4,cols=n4===1?1:2,rows=n4<=2?1:2,cw=(AW-(cols-1)*0.2)/cols,ch=(AH-rows*0.3-(rows-1)*0.05)/rows;
    P4.forEach((im,i)=>{const x=4.35+(i%cols)*(cw+0.2),y=Y0+Math.floor(i/cols)*(ch+0.35);
     s.addImage({data:im.d,x,y,w:cw,h:ch,sizing:{type:'cover',w:cw,h:ch},rounding:false});
     s.addText(im.t||'',{x,y:y+ch+0.03,w:cw,h:0.26,fontFace:FONTE,fontSize:10,color:T.mut,margin:0})});
   }
  }
 }

 const nome=`Habitat-painel-${S.hoje}.pptx`;
 let blob=await p.write({outputType:'blob'});
 try{blob=await aplicarTema(blob)}catch(e){}
 const file=new File([blob],nome,{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
 if(isMob()&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:nome});return}catch(e){if(e&&e.name==='AbortError')return}}
 save(blob,nome);toast('PowerPoint pronto: '+nome);
}
})();
