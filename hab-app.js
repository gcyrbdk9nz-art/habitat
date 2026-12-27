/* ===================================================================
   Habitat App — camada do aplicativo (celular):
   fotos com GPS + endereço carimbados, anotações, despesas, avanço,
   cadastro de obras, PEA, backup e envio (.zip + .xlsx) por WhatsApp/e-mail.
   Tudo fica no aparelho (IndexedDB). Só o endereço consulta a internet
   (OpenStreetMap, recebe apenas latitude/longitude).
   =================================================================== */
const HX={gps:null,gpsErr:null,base:{}};
const hojeR=()=>localISO(new Date());
const pad2=n=>String(n).padStart(2,'0');
const hhmm=ts=>{const d=new Date(ts);return pad2(d.getHours())+':'+pad2(d.getMinutes())};
const fmtCo=v=>v==null||v===''?'':(+v).toFixed(6);
const ETAPAS=['Antes','Durante','Depois','Ocorrência','Nota fiscal'];
const isMob=()=>/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));

/* ---------- GPS ---------- */
function pegarGPS(max){return new Promise(res=>{
 if(!navigator.geolocation)return res(null);
 if(HX.gps&&Date.now()-HX.gps.t<(max||90000))return res(HX.gps);
 let done=false;const fim=v=>{if(!done){done=true;res(v)}};
 setTimeout(()=>fim(HX.gps),13000);
 navigator.geolocation.getCurrentPosition(p=>{HX.gps={lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy,alt:p.coords.altitude,t:Date.now()};HX.gpsErr=null;fim(HX.gps)},
  e=>{HX.gpsErr=e;fim(null)},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
})}
function aquecerGPS(){pegarGPS().then(g=>{const e=document.getElementById('fgps');if(e)e.innerHTML=gpsTxt()})}
function gpsTxt(){
 if(!navigator.geolocation)return'📍 Sem GPS neste aparelho';
 if(HX.gpsErr&&HX.gpsErr.code===1)return'<span class="neg">📍 GPS bloqueado: libere a localização para o app nos Ajustes</span>';
 if(HX.gps)return`📍 GPS ok · ±${Math.round(HX.gps.acc)} m`;
 return'📍 Buscando GPS…';
}

/* ---------- Endereço (OpenStreetMap / Nominatim: recebe só lat/lon) ---------- */
const geoCache=new Map();let geoFila=Promise.resolve(),geoUlt=0;
function geocodificar(lat,lon){
 const k=lat.toFixed(4)+','+lon.toFixed(4);if(geoCache.has(k))return Promise.resolve(geoCache.get(k));
 const run=async()=>{const w=geoUlt+1100-Date.now();if(w>0)await new Promise(r=>setTimeout(r,w));geoUlt=Date.now();
  const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),7000);
  try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=pt-BR&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`,{signal:ctl.signal});
   if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j.error)throw new Error(j.error);
   const e=montarEnd(j);geoCache.set(k,e);return e}finally{clearTimeout(to)}};
 const p=geoFila.then(run,run);geoFila=p.catch(()=>{});return p}
function montarEnd(j){const a=j.address||{};
 const uf=(a['ISO3166-2-lvl4']||'').replace(/^BR-/,'')||'';
 const rua=a.road||a.pedestrian||a.footway||a.path||a.track||a.residential||'',num=a.house_number||'';
 const bairro=a.suburb||a.neighbourhood||a.quarter||a.city_district||a.hamlet||'',cid=a.city||a.town||a.village||a.municipality||'';
 const l1=[rua?(rua+(num?', '+num:'')):'',bairro].filter(Boolean).join(' - ');
 const l2=[[cid,uf].filter(Boolean).join('/'),a.postcode?'CEP '+a.postcode:''].filter(Boolean).join(' · ');
 return [l1,l2].filter(Boolean).join(', ')||j.display_name||'';
}

/* ---------- EXIF: lê GPS/data de fotos da galeria e grava GPS/data/descrição na foto ---------- */
const EXIF={
 ler(u8){try{if(u8[0]!==0xFF||u8[1]!==0xD8)return null;let p=2;
  while(p<u8.length-4){if(u8[p]!==0xFF)return null;const m=u8[p+1],len=(u8[p+2]<<8)|u8[p+3];
   if(m===0xE1&&String.fromCharCode(...u8.slice(p+4,p+8))==='Exif')return this._tiff(new DataView(u8.buffer,u8.byteOffset+p+10,len-8));
   if(m===0xDA)return null;p+=2+len}}catch(e){}return null},
 _tiff(dv){const le=dv.getUint16(0)===0x4949,u16=o=>dv.getUint16(o,le),u32=o=>dv.getUint32(o,le);
  const ifd=o=>{const n=u16(o),r={};for(let i=0;i<n;i++){const e=o+2+i*12;r[u16(e)]={type:u16(e+2),cnt:u32(e+4),off:e+8}}return r};
  const rat=(e,i)=>{const o=u32(e.off)+i*8;return u32(o)/u32(o+4)};
  const asc=e=>{const o=e.cnt>4?u32(e.off):e.off;let s='';for(let i=0;i<e.cnt-1;i++)s+=String.fromCharCode(dv.getUint8(o+i));return s};
  const i0=ifd(u32(4)),out={};
  if(i0[0x8769]){const ex=ifd(u32(i0[0x8769].off));if(ex[0x9003])out.dt=asc(ex[0x9003])}
  if(i0[0x8825]){const g=ifd(u32(i0[0x8825].off));
   if(g[2]&&g[4]){const dms=e=>rat(e,0)+rat(e,1)/60+rat(e,2)/3600;
    out.lat=dms(g[2])*(g[1]&&asc(g[1])==='S'?-1:1);out.lon=dms(g[4])*(g[3]&&asc(g[3])==='W'?-1:1);
    if(g[0x1F])out.acc=rat(g[0x1F],0);if(!isFinite(out.lat)||!isFinite(out.lon)){delete out.lat;delete out.lon}}}
  return out},
 inserir(jpg,f,desc){
  const ascii=s=>String(s).replace(/·/g,'-').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\x20-\x7e]/g,'?');
  const A=s=>{const b=new TextEncoder().encode(ascii(s)+'\0');return{type:2,cnt:b.length,data:b}};
  const R=arr=>{const d=new DataView(new ArrayBuffer(arr.length*8));arr.forEach(([n,dn],i)=>{d.setUint32(i*8,n,true);d.setUint32(i*8+4,dn,true)});return{type:5,cnt:arr.length,data:new Uint8Array(d.buffer)}};
  const B=arr=>({type:1,cnt:arr.length,data:new Uint8Array(arr)});
  const L=v=>{const d=new DataView(new ArrayBuffer(4));d.setUint32(0,v,true);return{type:4,cnt:1,data:new Uint8Array(d.buffer)}};
  const d=new Date(f.ts||Date.now()),dt=`${d.getFullYear()}:${pad2(d.getMonth()+1)}:${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  const dms=v=>{v=Math.abs(v);const g=Math.floor(v),mf=(v-g)*60,m=Math.floor(mf),s=Math.round((mf-m)*60*10000);return R([[g,1],[m,1],[s,10000]])};
  const ifd0=[[0x010E,A(String(desc||'Habitat').slice(0,1500))],[0x0131,A('Habitat')],[0x0132,A(dt)],[0x8769,null],[0x8825,null]];
  const exif=[[0x9003,A(dt)]];
  let gps=null;
  if(f.lat!=null){gps=[[0x0000,B([2,3,0,0])],[0x0001,A(f.lat<0?'S':'N')],[0x0002,dms(f.lat)],[0x0003,A(f.lon<0?'W':'E')],[0x0004,dms(f.lon)]];
   if(f.acc!=null)gps.push([0x001F,R([[Math.round(f.acc*100),100]])])}
  else ifd0.pop();
  const size=es=>2+es.length*12+4+es.reduce((s,[,v])=>s+(v&&v.data.length>4?v.data.length+(v.data.length&1):0),0);
  const o0=8,oE=o0+size(ifd0),oG=oE+size(exif),tot=oG+(gps?size(gps):0);
  ifd0[3][1]=L(oE);if(gps)ifd0[4][1]=L(oG);
  const buf=new Uint8Array(tot),dv=new DataView(buf.buffer);
  buf.set([0x49,0x49,0x2A,0,8,0,0,0]);
  const write=(es,o)=>{dv.setUint16(o,es.length,true);let vo=o+2+es.length*12+4;
   es.forEach(([tag,v],i)=>{const e=o+2+i*12;dv.setUint16(e,tag,true);dv.setUint16(e+2,v.type,true);dv.setUint32(e+4,v.cnt,true);
    if(v.data.length<=4)buf.set(v.data,e+8);else{dv.setUint32(e+8,vo,true);buf.set(v.data,vo);vo+=v.data.length+(v.data.length&1)}});
   dv.setUint32(o+2+es.length*12,0,true)};
  write(ifd0,o0);write(exif,oE);if(gps)write(gps,oG);
  const hdr=new TextEncoder().encode('Exif\0\0'),segLen=2+hdr.length+tot;
  if(segLen>65535)return jpg;
  const out=new Uint8Array(jpg.length+2+segLen);out.set([0xFF,0xD8,0xFF,0xE1,segLen>>8,segLen&255]);out.set(hdr,6);out.set(buf,6+hdr.length);out.set(jpg.subarray(2),4+segLen);
  return out}
};

/* ---------- imagem: base reduzida (1600 px) + carimbo ---------- */
function carregarImg(blob){return new Promise((res,rej)=>{const u=URL.createObjectURL(blob),i=new Image();i.onload=()=>{res(i);setTimeout(()=>URL.revokeObjectURL(u),1500)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Imagem inválida'))};i.src=u})}
async function baseReduzida(file){
 const im=await carregarImg(file);let w=im.naturalWidth,h=im.naturalHeight;const k=Math.min(1,1600/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);
 return await new Promise((r,j)=>c.toBlob(b=>b?r(b):j(new Error('jpg')),'image/jpeg',.86));
}
function quebrar(ctx,txt,maxW){const pal=String(txt).split(/\s+/);const out=[];let l='';for(const p of pal){const t=l?l+' '+p:p;if(ctx.measureText(t).width>maxW&&l){out.push(l);l=p}else l=t}if(l)out.push(l);return out}
function linhasCarimbo(f){
 const o=OBRAS.find(z=>z.id===f.obra),L=[];
 L.push({t:(o?o.id+' · '+o.nome:f.obra),b:1});
 L.push({t:[f.etapa,f.legenda].filter(Boolean).join(' · ')+'  ·  '+fmt(f.data)+(f.hora?' '+f.hora:'')});
 if(f.end)L.push({t:'📍 '+f.end});
 else if(f.lat!=null)L.push({t:'📍 Endereço pendente (sem internet)'});
 else L.push({t:'📍 Sem localização (GPS indisponível)'});
 if(f.lat!=null)L.push({t:`${fmtCo(f.lat)}, ${fmtCo(f.lon)}${f.acc?'  ±'+Math.round(f.acc)+' m':''}${f.fonte==='foto'?'  (GPS da foto)':''}`});
 if(f.nota)L.push({t:'📝 '+f.nota,i:1,max:4});
 return L;
}
async function carimbar(base,f,comCarimbo){
 const im=await carregarImg(base),w=im.naturalWidth,h=im.naturalHeight;
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(im,0,0);
 if(comCarimbo!==false){
  const fs=Math.max(13,Math.round(Math.min(w,h)/34)),lh=Math.round(fs*1.32),padX=Math.round(fs*.8),maxW=w-padX*2;
  const fam="'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif";
  const rows=[];for(const l of linhasCarimbo(f)){x.font=`${l.i?'italic ':''}${l.b?700:500} ${l.b?Math.round(fs*1.1):fs}px ${fam}`;let q=quebrar(x,l.t,maxW);if(l.max&&q.length>l.max){q=q.slice(0,l.max);q[l.max-1]+='…'}for(const t of q)rows.push({...l,t})}
  const bh=rows.length*lh+Math.round(fs*1.1);
  const gr=x.createLinearGradient(0,h-bh-fs*2,0,h);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.25,'rgba(20,24,28,.66)');gr.addColorStop(1,'rgba(20,24,28,.82)');
  x.fillStyle=gr;x.fillRect(0,h-bh-fs*2,w,bh+fs*2);
  x.fillStyle='#8cc63f';x.fillRect(padX,h-bh-Math.round(fs*.2),Math.round(fs*2.4),Math.max(3,Math.round(fs*.18)));
  let y=h-bh+Math.round(fs*.55)+fs;x.textBaseline='alphabetic';x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=Math.round(fs*.25);
  for(const r of rows){x.font=`${r.i?'italic ':''}${r.b?700:500} ${r.b?Math.round(fs*1.1):fs}px ${fam}`;x.fillStyle=r.b?'#ffffff':'#e8eee4';x.fillText(r.t,padX,y);y+=lh}
 }
 const jpg=await new Promise((r,j)=>c.toBlob(b=>b?r(b):j(new Error('jpg')),'image/jpeg',.86));
 const o=OBRAS.find(z=>z.id===f.obra);
 const desc=[o?o.id+' - '+o.nome:f.obra,f.etapa,f.legenda,f.end,f.nota].filter(Boolean).join(' | ');
 return new Blob([EXIF.inserir(new Uint8Array(await jpg.arrayBuffer()),f,desc)],{type:'image/jpeg'});
}
async function miniatura(blob){
 const im=await carregarImg(blob),k=Math.min(1,360/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.round(im.naturalWidth*k),h=Math.round(im.naturalHeight*k);
 const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
 return await new Promise(r=>c.toBlob(r,'image/jpeg',.72));
}
const nomeFoto=f=>`${f.obra}_${f.data}_${(f.hora||'').replace(':','h')}_${(f.etapa||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,'-')}_${String(f.id).slice(-5)}.jpg`;

/* processa arquivos (câmera ou galeria) -> fotos carimbadas */
async function processarFotos(files,meta,prog){
 const novos=[];let i=0;
 for(const file of files){i++;if(prog)prog(i,files.length);
  let ex=null;try{ex=EXIF.ler(new Uint8Array(await file.slice(0,262144).arrayBuffer()))}catch(e){}
  let pos=null,fonte='';
  if(ex&&ex.lat!=null){pos={lat:ex.lat,lon:ex.lon,acc:ex.acc||null};fonte='foto'}
  else if(meta.gps!==false){const g=await pegarGPS();if(g){pos={lat:g.lat,lon:g.lon,acc:g.acc};fonte='aparelho'}}
  let ts=Date.now();
  if(ex&&ex.dt){const m=ex.dt.match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/);if(m)ts=new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5]).getTime()}
  else if(!meta.camera&&file.lastModified)ts=file.lastModified;
  let end='';if(pos&&navigator.onLine!==false){try{end=await geocodificar(pos.lat,pos.lon)}catch(e){}}
  const f={id:'f'+(CNT++)+'u'+Date.now().toString(36)+i,obra:meta.obra,etapa:meta.etapa||'Durante',data:meta.data||localISO(new Date(ts)),hora:hhmm(ts),ts,
   legenda:meta.legenda||'',nota:meta.nota||'',lat:pos?pos.lat:null,lon:pos?pos.lon:null,acc:pos&&pos.acc!=null?Math.round(pos.acc):null,end,fonte,carimbo:meta.carimbo!==false,app:1};
  try{
   const base=await baseReduzida(file);f.base=base;
   const main=await carimbar(base,f,f.carimbo);
   f.file=new File([main],nomeFoto(f),{type:'image/jpeg',lastModified:ts});
   f.thumb=await miniatura(main);
  }catch(e){f.file=file;f.erroImg=String(e&&e.message||e)}
  f.src=URL.createObjectURL(f.file);if(f.thumb)f.tsrc=URL.createObjectURL(f.thumb);
  novos.push(f);
 }
 return novos;
}
async function recarimbar(f){
 if(!f.base)return false;
 const main=await carimbar(f.base,f,f.carimbo);
 try{URL.revokeObjectURL(f.src);if(f.tsrc)URL.revokeObjectURL(f.tsrc)}catch(e){}
 f.file=new File([main],nomeFoto(f),{type:'image/jpeg',lastModified:f.ts||Date.now()});f.thumb=await miniatura(main);
 f.src=URL.createObjectURL(f.file);f.tsrc=URL.createObjectURL(f.thumb);return true;
}

/* ---------- persistência local (inclui GPS, anotação, base para recarimbar) ---------- */
async function persist(force){
 if(!REAL()){S.persistNote='';return}
 const snap={v:3,loadedAt:S.loadedAt,src:S.src,prog:PROG,tipos:TIPOS,obras:OBRAS,att:ATT,lanc:LANC,oc:OC,melh:MELH,peas:PEAS,ff:FF,cart:CART,saps:SAPS,
  fot:FOT.map(f=>({id:f.id,obra:f.obra,etapa:f.etapa,data:f.data,hora:f.hora,ts:f.ts,legenda:f.legenda,nota:f.nota,lat:f.lat,lon:f.lon,acc:f.acc,end:f.end,fonte:f.fonte,carimbo:f.carimbo,env:f.env,app:f.app,lanc:f.lanc,mini:f.mini,_de:f._de,
   file:f.file||(f.src&&f.src.startsWith('data:')?null:undefined),srcData:f.file?undefined:(f.src&&f.src.startsWith('data:')?f.src:undefined),thumb:f.thumb,base:f.base}))};
 S.persistNote='';
 try{await STORE.save('dados',snap,force)}catch(e){S.persistNote='Não foi possível gravar os dados no aparelho: '+(e&&e.message||e)}
}
async function restore(){
 const t=setTimeout(()=>{if(S.boot){S.boot=false;render()}},5000);
 try{
  const d=await STORE.load('dados');
  if(d&&(d.v===2||d.v===3)){
   loadSnap(d);
   FOT=(d.fot||[]).filter(f=>f.file||f.srcData).map(f=>({...f,src:f.file?URL.createObjectURL(f.file):f.srcData,tsrc:f.thumb?URL.createObjectURL(f.thumb):undefined}));
   S.hoje=localISO(new Date());dirty();
  }
 }catch(e){}
 clearTimeout(t);S.boot=false;S.view=OBRAS.length?'prog':S.view;render(true);
}
async function salvarTudo(msg){dirty();await persist();renderKeep();if(msg)toast(msg)}

/* ---------- banner de dados ---------- */
function chrome(){
 const bar=$('demobar');
 if(S.mode==='demo'){bar.style.cssText='';bar.innerHTML='🧪 <b>Demonstração</b> com dados fictícios · nada é gravado · <a onclick="sairDemo()" style="cursor:pointer;text-decoration:underline">Sair e usar meus dados</a>'}
 else if(!OBRAS.length){bar.style.cssText='';bar.innerHTML='📥 <b>Nenhuma obra ainda.</b> Cadastre uma obra, importe seu arquivo de dados ou veja a demonstração.'}
 else{const nf=FOT.filter(f=>f.app&&!f.env).length;bar.style.cssText='background:#e6f4ea;color:#14532d;border-bottom-color:#b7dfc2';bar.innerHTML=`📱 <b>Dados neste aparelho</b>${S.loadedAt?' · planilhas de '+esc(S.loadedAt):''} · ${OBRAS.length} obra(s) · ${FOT.length} foto(s)${nf?` · <a onclick="abrirEnviar()" style="cursor:pointer;text-decoration:underline">📤 ${nf} foto(s) a enviar</a>`:''}`+(!PEAS.length&&!(PROG.total>0)?` · <a onclick="formPea()" style="cursor:pointer;text-decoration:underline">💰 Informar orçamento PEA oficial</a>`:'')+(S.persistNote?` · <span style="color:#b42318">${esc(S.persistNote)}</span>`:'')}
 const hd=$('hoje');if(hd&&hd.value!==S.hoje)hd.value=S.hoje;
}
function verDemo(){applyDemo();S.view='prog';render(true);toast('Demonstração com dados fictícios.')}
async function sairDemo(){S.boot=true;applySeed();render();await restore()}

/* ---------- tela vazia ---------- */
function vVazio(){
 return`<div class="vh"><div><h1>Habitat</h1><div class="sub">gestão de obras, PEA, fotos e despesas · tudo fica neste aparelho</div></div></div>
 <div class="hx-start">
  <button class="hx-big" onclick="formObra()"><i>➕</i><b>Cadastrar uma obra</b><span>Comece do zero: nome, local, empresa, datas e orçamento.</span></button>
  <label class="hx-big"><i>📦</i><b>Importar meus dados</b><span>Arquivo .habitat (backup) ou planilhas .xlsx do Plano Habitat.</span><input type="file" accept=".habitat,.json,.xlsx,.xls,application/json" multiple hidden onchange="importarArquivos(this.files)"></label>
  <button class="hx-big" onclick="verDemo()"><i>🧪</i><b>Ver a demonstração</b><span>Explore o app com obras fictícias (nada é gravado).</span></button>
 </div>
 <div class="card"><h3>Como funciona</h3><ul class="clean"><li><b>Obras e PEA:</b> orçamento do ano (julho a junho), planejado × realizado, saldo e projeção.</li><li><b>Fotos:</b> tire pela câmera; o app grava data, hora, GPS e endereço na foto, com a sua anotação.</li><li><b>Despesas:</b> lance cada gasto na obra (com foto da nota, se quiser); o saldo do PEA atualiza na hora.</li><li><b>Enviar:</b> gera um .zip com as fotos e a planilha das anotações e despesas, para WhatsApp ou e-mail.</li></ul></div>`;
}

/* ---------- modal genérico ---------- */
function hxModal(html){$('modal').innerHTML=`<div class="hx-m" onclick="if(event.target===this)closeModal()"><div class="hx-mb">${html}</div></div>`;$('modal').style.display='block'}
const hv=id=>{const e=document.getElementById(id);return e?e.value:''};

/* ---------- cadastro / edição de obra ---------- */
function formObra(id){
 const o=id?OBRAS.find(z=>z.id===id):null;
 const tp=Object.entries(TIPOS).map(([k,t])=>`<option value="${k}" ${o&&o.tipo===k?'selected':''}>${t.ic} ${esc(t.nome)}</option>`).join('');
 hxModal(`<h2>${o?'✏️ Editar obra':'➕ Nova obra'}</h2>
 <div class="hx-f">
 <label>Nome da obra<input id="ob_nome" value="${esc(o?o.nome:'')}" placeholder="ex.: Reforma do vestiário da Aciaria"></label>
 <label>Código (ID)<input id="ob_id" value="${esc(o?o.id:'')}" ${o?'disabled':''} placeholder="automático se vazio" maxlength="14"></label>
 <label>Tipo<select id="ob_tipo">${tp}<option value="__novo">＋ Outro tipo…</option></select></label>
 <label>Local<input id="ob_local" value="${esc(o?o.local:'')}" placeholder="prédio, andar, setor"></label>
 <label>Área / unidade<input id="ob_area" value="${esc(o?o.area:'')}" placeholder="ex.: Ipatinga"></label>
 <label>Empresa executora<input id="ob_emp" value="${esc(o?o.emp:'')}"></label>
 <label>Início<input id="ob_ini" type="date" value="${o?o.ini:hojeR()}"></label>
 <label>Fim previsto<input id="ob_fim" type="date" value="${o?o.fim:addDays(hojeR(),90)}"></label>
 <label>Orçamento da obra (R$)<input id="ob_orc" inputmode="decimal" value="${o&&o.orc?String(o.orc).replace('.',','):''}" placeholder="0,00"></label>
 </div>
 <div class="hx-act">${o&&!o.pep?`<button class="btn sec" style="color:#b42318" onclick="excluirObra('${o.id}')">Excluir</button>`:''}<span class="tsp"></span><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="salvarObra('${o?o.id:''}')">Salvar</button></div>`);
 if(!o)setTimeout(()=>{const e=$('ob_nome');if(e)e.focus()},50);
}
async function salvarObra(id){
 const nome=hv('ob_nome').trim();if(!nome){toast('Informe o nome da obra.');return}
 const ini=hv('ob_ini'),fim=hv('ob_fim');if(!ini||!fim||fim<ini){toast('Confira as datas de início e fim.');return}
 let tipo=hv('ob_tipo');if(tipo==='__novo'){const n=prompt('Nome do novo tipo de obra (ex.: Telhados):');if(!n)return;tipo=tipoKey(n)}
 const orc=numOf(hv('ob_orc'))||0;
 if(S.mode==='demo'){toast('Saia da demonstração para cadastrar suas obras.');return}
 let o=id?OBRAS.find(z=>z.id===id):null;
 if(!o){const used=new Set(OBRAS.map(x=>x.id));let cid=hv('ob_id').trim().toUpperCase().replace(/[^A-Z0-9-]/g,'');
  if(cid&&used.has(cid)){toast('Já existe uma obra com o código '+cid+'.');return}
  if(!cid)cid=siglaObra(nome,used);
  o={id:cid,pea:null};OBRAS.push(o)}
 Object.assign(o,{nome,tipo,local:hv('ob_local').trim(),area:hv('ob_area').trim(),emp:hv('ob_emp').trim()||'—',ini,fim,orc});
 if(o.pea&&PROG.pea&&!o.pea[PROG.pea])o.pea[PROG.pea]=orc;
 if(!S.loadedAt)S.loadedAt='';if(!PROG.ini){PROG.ini=peaIni(ini);PROG.fim=addDays(addDays(PROG.ini,0).replace(/^(\d{4})/,y=>String(+y+1)),-1)}
 closeModal();await persist();dirty();go('ficha',o.id);toast(id?'Obra atualizada.':'Obra cadastrada. Agora tire as fotos e lance as despesas.');
}
function siglaObra(nome,used){
 const st=new Set(['DE','DA','DO','DAS','DOS','E','A','O','EM','NO','NA','PARA','COM']);
 const w=nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 ]/g,' ').split(/\s+/).filter(x=>x&&!st.has(x));
 const sg=(w.slice(0,3).map(x=>x[0]).join('')||'OBR');let n=1,id;
 do{id=sg+'-'+String(n).padStart(2,'0');n++}while(used.has(id));return id;
}
function peaIni(d){const y=+d.slice(0,4),m=+d.slice(5,7);return (m>=7?y:y-1)+'-07-01'}
async function excluirObra(id){
 const nf=FOT.filter(f=>f.obra===id).length,nl=LANC.filter(l=>l.obra===id).length;
 if(!confirm(`Excluir a obra ${id}${nf||nl?` com ${nf} foto(s) e ${nl} despesa(s)`:''}? Isso não pode ser desfeito.`))return;
 OBRAS=OBRAS.filter(o=>o.id!==id);FOT=FOT.filter(f=>f.obra!==id);LANC=LANC.filter(l=>l.obra!==id);ATT=ATT.filter(a=>a.obra!==id);OC=OC.filter(x=>x.obra!==id);
 closeModal();await persist();dirty();go('obras');toast('Obra excluída.');
}

/* ---------- PEA (orçamento do programa) ---------- */
function formPea(){
 if(PEAS.length){hxModal(`<h2>💰 Orçamento PEA</h2><p>O PEA vem da planilha de priorização do Plano Habitat (${esc(PROG.pea||'')}), por obra e por ano. Para mudar, atualize a planilha em <b>Dados</b>.</p><div class="hx-act"><span class="tsp"></span><button class="btn" onclick="closeModal()">Ok</button></div>`);return}
 const y=new Date().getFullYear(),m=new Date().getMonth()+1,iniD=PROG.ini||((m>=7?y:y-1)+'-07-01'),fimD=PROG.fim||((m>=7?y+1:y)+'-06-30');
 hxModal(`<h2>💰 Orçamento PEA</h2><p class="mut">Ciclo anual de julho a junho. As despesas lançadas nas obras são descontadas deste valor.</p>
 <div class="hx-f"><label>Nome<input id="pg_nome" value="${esc(PROG.nome||'PEA')}"></label>
 <label>Orçamento total (R$)<input id="pg_total" inputmode="decimal" value="${PROG.total?String(PROG.total).replace('.',','):''}"></label>
 <label>Início do ciclo<input id="pg_ini" type="date" value="${iniD}"></label><label>Fim do ciclo<input id="pg_fim" type="date" value="${fimD}"></label>
 <label>Curva do planejado<select id="pg_curva"><option value="linear" ${PROG.curva!=='s'?'selected':''}>Linear</option><option value="s" ${PROG.curva==='s'?'selected':''}>Curva S</option></select></label></div>
 <div class="hx-act"><span class="tsp"></span><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="closeModal_after(salvarPrograma)">Salvar</button></div>`);
}
async function closeModal_after(fn){await fn();closeModal()}

/* ---------- despesas (com leitura de nota/fatura: QR NFC-e + OCR) ---------- */
function despForm(o){
 const d=S.dp||{};
 return`<details class="hx-add" ${S.despOpen?'open':''} ontoggle="S.despOpen=this.open"><summary>➕ Lançar nota / fatura / despesa</summary>
 <div class="hx-cam"><label class="btn hx-camb">📄 Escanear nota<input type="file" accept="image/*" capture="environment" hidden onchange="lerNota(this.files[0],true);this.value=''"></label>
 <label class="btn sec hx-camb">📎 Foto ou PDF<input type="file" accept="image/*,application/pdf,.pdf" hidden onchange="lerNota(this.files[0],false);this.value=''"></label>
 <span class="hx-gps" id="dp_st">${d.st||'O app lê valor, data, fornecedor, CNPJ e nº da nota. Confira antes de lançar.'}</span></div>
 <div class="hx-prev" id="dp_prev">${d.url?`<figure><img src="${d.url}" alt=""><a onclick="limparNota()">✕</a></figure>`:''}</div>
 <div class="hx-f">
 <label>Data<input id="dp_data" type="date" value="${d.data||hojeR()}"></label>
 <label>Valor (R$)<input id="dp_valor" inputmode="decimal" placeholder="0,00" value="${d.valor!=null?String(d.valor).replace('.',','):''}"></label>
 <label class="w2">Item / descrição<input id="dp_item" list="dp_items" placeholder="ex.: Porcelanato e argamassa" value="${esc(d.item||'')}"><datalist id="dp_items">${[...new Set(LANC.filter(l=>l.obra===o.id).map(l=>l.item))].slice(0,40).map(x=>`<option value="${esc(x)}">`).join('')}</datalist></label>
 <label>Grupo<select id="dp_grupo">${GRUPOS.map(g=>`<option ${d.grupo===g?'selected':''}>${g}</option>`).join('')}</select></label>
 <label>Fornecedor<input id="dp_forn" value="${esc(d.forn||'')}"></label>
 <label>CNPJ<input id="dp_cnpj" inputmode="numeric" value="${esc(d.cnpj||'')}"></label>
 <label>Nº da nota / fatura<input id="dp_nf" inputmode="numeric" value="${esc(d.nf||'')}"></label>
 <label>Forma de pagamento<select id="dp_pag">${['','Boleto','PIX','Transferência','Cartão','Dinheiro','Pedido de compra (SAP)','Outro'].map(g=>`<option ${d.pag===g?'selected':''}>${g}</option>`).join('')}</select></label>
 <label>Quantidade / unidade<input id="dp_qtd" placeholder="ex.: 30 m², 12 sacos" value="${esc(d.qtd||'')}"></label>
 <label class="w2">Itens da nota (um por linha, opcional)<textarea id="dp_itens" rows="2" placeholder="Cimento CP-II 50kg — 10 un — R$ 380,00">${esc(d.itens||'')}</textarea></label>
 <input type="hidden" id="dp_chave" value="${esc(d.chave||'')}">
 </div><div class="hx-act"><button class="btn sec" id="dp_desc" onclick="descartarNota()">✕ Descartar nota</button><span class="tsp"></span><button class="btn" id="dp_btn" onclick="salvarDespesa('${o.id}')">Lançar e abater do orçamento</button></div></details>`;
}
function itensDaNota(tx){
 const out=[];
 for(let ln of String(tx).split(/\n/)){ln=ln.trim();
  const m=ln.match(/^(.{3,}?)\s+(\d+(?:[.,]\d+)?)\s*(UN|UND|UNID|PC|PCS|CX|SC|KG|G|L|LT|M|MT|M2|M²|M3|M³|ML|RL|BD|GL|PAR|JG|KIT)\b\.?\s*(?:X\s*)?([\d.]+,\d{2})?\s+([\d.]+,\d{2})$/i);
  if(m&&!/total|troco|desconto|pagamento|subtotal/i.test(m[1]))out.push(`${m[1].replace(/^\d{1,4}\s+/,'')} — ${m[2]} ${m[3].toLowerCase()}${m[4]?' x R$ '+m[4]:''} — R$ ${m[5]}`)}
 return out.slice(0,40);
}
function dpSet(k,v){const e=document.getElementById('dp_'+k);if(e&&v!=null&&v!==''){e.value=v;e.classList.add('hx-lido')}}
/* descarta só a nota em andamento (as já lançadas não mudam) e volta ao início do lançamento */
function descartarNota(){
 dpGuarda();const d=S.dp||{};
 if((d.blob||['valor','item','forn','cnpj','nf','qtd','itens'].some(k=>String(d[k]||'').trim()))&&!confirm('Descartar esta nota? Ela ainda não foi lançada. As despesas já lançadas continuam na lista.'))return;
 S.despOpen=true;limparNota();const e=document.querySelector('.hx-add');if(e)e.scrollIntoView({block:'start'});
 toast('Nota descartada. Pode escanear de novo.');
}
function limparNota(){S.dpRun=(S.dpRun||0)+1;if(S.dp&&S.dp.url)try{URL.revokeObjectURL(S.dp.url)}catch(e){}S.dp={};renderKeep()}
function dpGuarda(){const g=k=>{const e=document.getElementById('dp_'+k);return e?e.value:undefined};if(g('data')===undefined)return;
 S.dp=Object.assign(S.dp||{},{data:g('data'),valor:g('valor'),item:g('item'),grupo:g('grupo'),forn:g('forn'),cnpj:g('cnpj'),nf:g('nf'),pag:g('pag'),qtd:g('qtd'),itens:g('itens'),chave:g('chave')})}
async function lerNota(file,scan){
 if(!file)return;dpGuarda();S.dp=S.dp||{};S.despOpen=true;
 const my=S.dpRun=(S.dpRun||0)+1,saiu=()=>my!==S.dpRun; // descartada ou trocada: a leitura antiga não escreve mais nada
 const st=t=>{if(saiu())return;S.dp.st=t;const e=$('dp_st');if(e)e.textContent=t};
 let blob=file;
 try{
  if(isPdf(file)){st('Abrindo o PDF…');blob=await pdfToImage(file)}
  else if(scan&&window.DocScanner){
   if(window.QualFoto&&!(await QualFoto.checar(file,{refazer:()=>{const i=document.querySelector('.hx-cam input[capture][onchange^="lerNota"]');if(i)i.click()}}))){st('Tire outra foto da nota.');return}
   const b=await DocScanner.open(file);if(!b){st('Escaneamento cancelado.');return}blob=b}
 }catch(e){blob=file}
 if(saiu())return;
 if(S.dp.url)try{URL.revokeObjectURL(S.dp.url)}catch(e){}
 S.dp.blob=blob;S.dp.url=URL.createObjectURL(blob);S.dp.nome=file.name||'nota.jpg';
 const pv=$('dp_prev');if(pv)pv.innerHTML=`<figure><img src="${S.dp.url}" alt=""><a onclick="limparNota()">✕</a></figure>`;
 let img;try{img=await loadImage(blob)}catch(e){st('Não consegui abrir a imagem. Preencha à mão.');return}
 if(saiu())return;
 st('Procurando o QR code da nota…');
 let qr=null;try{qr=parseNfceQr(findQr(img))}catch(e){}
 if(qr){dpSet('cnpj',fmtCnpj(qr.cnpj));dpSet('nf',qr.numero);dpSet('chave',qr.chave);if(qr.dataIso)dpSet('data',qr.dataIso);if(qr.valor)dpSet('valor',String(qr.valor).replace('.',','))}
 st('Lendo o texto da nota… (a primeira vez demora mais)');
 try{
  const w=await getWorker(m=>{if(m.status==='recognizing text')st('Lendo o texto da nota… '+Math.round(100*m.progress)+'%');else if(/load/.test(m.status))st('Preparando a leitura (só na primeira vez)…')});
  const sc=Math.min(2000/img.naturalWidth,9000/img.naturalHeight);
  const c=binarize(toCanvas(img,Math.max(img.naturalWidth,img.naturalHeight)*sc,true));
  const {data}=await withTimeout(w.recognize(c),90000);if(saiu())return;
  const tx=data.text||'',r=tx.replace(/\s/g,'').length>=30?parseReceiptText(tx):{};
  if(!qr||!qr.cnpj)dpSet('cnpj',r.cnpj);if(!(qr&&qr.valor))dpSet('valor',r.valor!=null?String(r.valor).replace('.',','):'');if(!(qr&&qr.dataIso))dpSet('data',r.data);
  dpSet('forn',r.estabelecimento);
  if(!(qr&&qr.numero)){const m=semAcento(tx).match(/(?:NFC?-?e|NF|NOTA FISCAL|FATURA|DUPLICATA|N[º°o])\s*(?:N[º°o.]*|NUMERO|:|-)?\s*(\d{3,9})\b/i);if(m)dpSet('nf',String(+m[1]))}
  if(!hv('dp_itens')){const it=itensDaNota(tx);if(it.length)dpSet('itens',it.join('\n'))}
  const pg=r.pagamento;if(pg){const map={pix:'PIX',dinheiro:'Dinheiro',credito:'Cartão',debito:'Cartão',cartao:'Cartão',boleto:'Boleto'};const k=Object.keys(map).find(k=>semAcento(String(pg)).toLowerCase().includes(k));if(k)dpSet('pag',map[k])}
  if(/boleto|linha digit/i.test(tx))dpSet('pag','Boleto');
  dpGuarda();
  const miss=[['valor','valor'],['data','data'],['forn','fornecedor']].filter(([k])=>!hv('dp_'+k)).map(x=>x[1]);
  st(miss.length?'Leitura feita. Complete: '+miss.join(', ')+'.':'Leitura feita. Confira os campos destacados e lance.');
 }catch(e){st(qr?'QR lido. O texto não pôde ser lido: complete à mão.':'Não consegui ler o texto. Preencha à mão (a imagem fica guardada como comprovante).')}
}
async function salvarDespesa(obra){
 if(S.mode==='demo'){toast('Na demonstração nada é gravado. Saia da demonstração para lançar.');return}
 dpGuarda();const d=S.dp||{};
 const valor=numOf(d.valor),item=(d.item||'').trim()||(d.forn?('Nota '+(d.nf||'')+' · '+d.forn).trim():''),data=d.data;
 if(!(valor>0)){toast('Informe o valor.');return}if(!item){toast('Informe o item ou o fornecedor.');return}if(!data){toast('Informe a data.');return}
 const l={id:'l'+(CNT++)+'u'+Date.now().toString(36),obra,data,item,grupo:d.grupo||'Material',forn:(d.forn||'').trim(),valor,nf:(d.nf||'').trim(),cnpj:(d.cnpj||'').trim(),chave:d.chave||'',pag:d.pag||'',qtd:(d.qtd||'').trim(),itens:(d.itens||'').trim(),src:'app',lancEm:new Date().toISOString()};
 const b=$('dp_btn'),bd=$('dp_desc');S.dpRun=(S.dpRun||0)+1;if(bd)bd.disabled=true;
 if(d.blob){if(b){b.disabled=true;b.textContent='Gravando o comprovante…'}
  const nv=await processarFotos([d.blob],{obra,etapa:'Nota fiscal',data,legenda:item,nota:`${item} · ${brl(valor)}${l.nf?' · NF '+l.nf:''}${l.forn?' · '+l.forn:''}`,camera:false,gps:true});
  nv.forEach(f=>{f.lanc=l.id;FOT.push(f)});l.foto=nv[0]&&nv[0].id}
 LANC.push(l);if(d.url)try{URL.revokeObjectURL(d.url)}catch(e){}S.dp={};S.despOpen=false;
 const x=model().list.find(z=>z.o.id===obra);
 await salvarTudo('Lançado '+brl(valor)+'. Saldo da obra: '+(x?brl(x.c.saldo):'—')+'.');
}
async function excluirDespesa(id){
 const l=LANC.find(x=>x.id===id);if(!l||!confirm(`Excluir a despesa "${l.item}" de ${brl(l.valor)}?`))return;
 LANC=LANC.filter(x=>x.id!==id);if(l.foto)FOT=FOT.filter(f=>f.id!==l.foto);await salvarTudo('Despesa excluída.');
}
function verComprovante(id){const l=LANC.find(x=>x.id===id);if(l&&l.foto)openPhoto(l.foto)}

/* ---------- medição: fornecedor pago por medição, sem nota para escanear (tudo digitado) ---------- */
const RE_MED=/[—–-]\s*medi[cç][aã]o\s*(\d+)\s*$/i;
const medNum=l=>{if(l.med)return l.med.n;const m=String(l.item||'').match(RE_MED);return m?String(+m[1]):''}; // planilhas importadas trazem "Serviço — medição 3"
const ehMed=l=>!!medNum(l);
const somaV=L=>L.reduce((s,l)=>s+(+l.valor||0),0);
/* total = notas + medições, com cada parte separada (ficha, consolidado e visão do gestor) */
function somaTipos(L,rolar){
 const M=L.filter(ehMed),N=L.filter(l=>!ehMed(l)),m=somaV(M),n=somaV(N),t=m+n;if(!L.length)return'';
 const cx=(id,r,q,v,un)=>`<div class="${id}"${rolar&&q?` onclick="const e=$('ls_${id}');if(e)e.scrollIntoView({behavior:'smooth',block:'start'})" style="cursor:pointer"`:''}><span>${r}</span><b>${brl(v)}</b><small>${q} ${un}${q===1?'':'s'} · ${pc(t?v/t*100:0,0)}</small></div>`;
 return`<div class="hx-sm"><div class="hx-smb"><i style="width:${t?n/t*100:0}%"></i><i style="width:${t?m/t*100:0}%"></i></div><div class="hx-smg">${cx('nota','🧾 Notas e despesas',N.length,n,'lançamento')}${cx('med','📏 Medições',M.length,m,'lançamento')}<div class="tot"><span>Total (soma dos dois)</span><b>${brl(t)}</b></div></div></div>`;
}
const medTxt=(l,semNum)=>l&&l.med?[semNum?'':'Medição '+l.med.n,l.med.ini||l.med.fim?`período ${l.med.ini?fmt(l.med.ini):'—'} a ${l.med.fim?fmt(l.med.fim):'—'}`:'',l.med.pct!=null?String(l.med.pct).replace('.',',')+'% executado':'',l.med.ped?'pedido/contrato '+l.med.ped:''].filter(Boolean).join(' · '):'';
const medDe=(obra,forn)=>LANC.filter(l=>ehMed(l)&&l.obra===obra&&nz(l.forn)===nz(forn));
const medProx=(obra,forn)=>forn?medDe(obra,forn).reduce((m,l)=>Math.max(m,+medNum(l)),0)+1:1;
function medForm(o){
 if(!S.md||S.md.obra!==o.id){if(S.md&&S.md.url)URL.revokeObjectURL(S.md.url);const f=o.emp&&o.emp!=='—'?o.emp:'';S.md={obra:o.id,forn:f,n:String(medProx(o.id,f))}}
 const d=S.md,ops=k=>[...new Set(LANC.filter(l=>l.obra===o.id).map(k).filter(Boolean))].slice(0,40).map(x=>`<option value="${esc(x)}">`).join('');
 return`<details class="hx-add" id="md_box" ${S.medOpen?'open':''} ontoggle="S.medOpen=this.open" oninput="medGuarda()"><summary>📏 Lançar medição (sem nota)</summary>
 <div class="hx-gps">Para fornecedor pago por medição. É só digitar: não precisa de foto nem de nota.</div>
 <div class="hx-f">
 <label class="w2">Fornecedor<input id="md_forn" list="md_forns" value="${esc(d.forn||'')}" onchange="medFornMudou()"><datalist id="md_forns">${ops(l=>l.forn)}</datalist></label>
 <label class="w2">Serviço medido<input id="md_serv" list="md_servs" placeholder="ex.: Alvenaria e revestimento" value="${esc(d.serv||'')}"><datalist id="md_servs">${ops(l=>ehMed(l)&&itemBase(l.item))}</datalist></label>
 <label>Nº da medição<input id="md_n" inputmode="numeric" value="${esc(d.n||'')}"></label>
 <label>Valor (R$)<input id="md_valor" inputmode="decimal" placeholder="0,00" value="${esc(d.valor||'')}"></label>
 <label>Período: de<input id="md_ini" type="date" value="${d.ini||''}"></label>
 <label>Período: até<input id="md_fim" type="date" value="${d.fim||''}"></label>
 <label>Data do lançamento<input id="md_data" type="date" value="${d.data||hojeR()}"></label>
 <label>Grupo<select id="md_grupo">${GRUPOS.map(g=>`<option ${(d.grupo||'Serviço')===g?'selected':''}>${g}</option>`).join('')}</select></label>
 <label>% executado (opcional)<input id="md_pct" inputmode="decimal" placeholder="ex.: 35" value="${esc(d.pct||'')}"></label>
 <label>Pedido / contrato (opcional)<input id="md_ped" value="${esc(d.ped||'')}"></label>
 </div>
 <div class="hx-cam"><label class="btn sec hx-camb">📎 Anexar boletim (opcional)<input type="file" accept="image/*,application/pdf,.pdf" hidden onchange="medAnexo(this.files[0]);this.value=''"></label></div>
 <div class="hx-prev" id="md_prev">${medPrev()}</div>
 <div class="hx-act"><span class="tsp"></span><button class="btn" id="md_btn" onclick="salvarMedicao('${o.id}')">Lançar e abater do orçamento</button></div></details>`;
}
const medPrev=()=>S.md&&S.md.url?`<figure><img src="${S.md.url}" alt=""><a onclick="medSemAnexo()">✕</a></figure>`:'';
function medGuarda(){if(!S.md||!$('md_forn'))return;for(const k of['forn','serv','n','valor','ini','fim','data','grupo','pct','ped'])S.md[k]=hv('md_'+k)}
function medFornMudou(){medGuarda();S.md.n=String(medProx(S.md.obra,S.md.forn.trim()));$('md_n').value=S.md.n}
function medSemAnexo(){if(S.md.url)URL.revokeObjectURL(S.md.url);S.md.url=S.md.blob=null;$('md_prev').innerHTML=''}
async function medAnexo(file){
 if(!file)return;const d=S.md;
 try{const b=isPdf(file)?await pdfToImage(file):file;await carregarImg(b);if(d!==S.md)return;if(d.url)URL.revokeObjectURL(d.url);d.blob=b;d.url=URL.createObjectURL(b);const e=$('md_prev');if(e)e.innerHTML=medPrev()}
 catch(e){toast('Não consegui abrir esse arquivo. A medição pode ser lançada sem ele.')}
}
function abrirMedicao(){S.tab='lanc';S.medOpen=true;renderKeep();setTimeout(()=>{const e=$('md_box');if(e)e.scrollIntoView({behavior:'smooth'})},60)}
async function salvarMedicao(obra){
 if(S.mode==='demo'){toast('Na demonstração nada é gravado. Saia da demonstração para lançar.');return}
 medGuarda();const d=S.md,forn=(d.forn||'').trim(),serv=(d.serv||'').trim(),n=(d.n||'').replace(/\D/g,'').replace(/^0+/,''),valor=numOf(d.valor),pct=numOf(d.pct);
 if(!forn){toast('Informe o fornecedor.');return}
 if(!serv){toast('Informe o serviço medido.');return}
 if(!n){toast('Informe o número da medição.');return}
 if(!(valor>0)){toast('Informe o valor.');return}
 if(d.ini&&d.fim&&d.fim<d.ini){toast('O fim do período está antes do início.');return}
 if(!d.data){toast('Informe a data do lançamento.');return}
 if((d.pct||'').trim()&&!(pct>=0&&pct<=100)){toast('O % executado vai de 0 a 100.');return}
 const rep=medDe(obra,forn).find(l=>medNum(l)===n);
 if(rep&&!confirm(`A medição ${n} de ${forn} já foi lançada (${brl(rep.valor)} em ${fmt(rep.data)}). Lançar de novo?`))return;
 const b=$('md_btn');if(b)b.disabled=true;
 const l={id:'l'+(CNT++)+'u'+Date.now().toString(36),obra,data:d.data,item:`${serv} — medição ${n}`,grupo:d.grupo||'Serviço',forn,valor,nf:'',src:'app',lancEm:new Date().toISOString(),med:{n,ini:d.ini||'',fim:d.fim||'',pct,ped:(d.ped||'').trim()}};
 if(d.blob){if(b)b.textContent='Gravando o boletim…';
  const nv=await processarFotos([d.blob],{obra,etapa:'Nota fiscal',data:d.data,legenda:l.item,nota:`${medTxt(l)} · ${brl(valor)} · ${forn}`,camera:false,gps:false});
  nv.forEach(f=>{f.lanc=l.id;FOT.push(f)});l.foto=nv[0]&&nv[0].id}
 LANC.push(l);if(d.url)URL.revokeObjectURL(d.url);S.md=null;S.medOpen=false;dirty();
 const x=model().list.find(z=>z.o.id===obra);
 await salvarTudo('Medição '+n+' lançada: '+brl(valor)+'. Saldo da obra: '+(x?brl(x.c.saldo):'—')+'.');
}

/* ---------- avanço físico ---------- */
function formAvanco(obra){
 const x=model().list.find(z=>z.o.id===obra),c=x&&x.c;
 hxModal(`<h2>📈 Atualizar avanço · ${esc(obra)}</h2><p class="mut">Último: ${c?c.avanco+'% · '+c.status:'—'}</p>
 <div class="hx-f"><label>Data<input id="av_data" type="date" value="${hojeR()}"></label>
 <label>Avanço físico (%)<input id="av_pct" type="number" min="0" max="100" inputmode="numeric" value="${c?c.avanco:0}"></label>
 <label>Situação<select id="av_st">${['Em andamento','Parada','Concluída'].map(s=>`<option ${c&&c.status===s?'selected':''}>${s}</option>`).join('')}</select></label>
 <label class="w2">Observação<input id="av_obs" placeholder="opcional"></label></div>
 <div class="hx-act"><span class="tsp"></span><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="salvarAvanco('${obra}')">Salvar</button></div>`);
}
async function salvarAvanco(obra){
 if(S.mode==='demo'){toast('Na demonstração nada é gravado.');return}
 let p=Math.round(+hv('av_pct'));if(!(p>=0&&p<=100)){toast('Avanço entre 0 e 100.');return}
 let st=hv('av_st');if(p>=100)st='Concluída';
 ATT.push({id:'a'+(CNT++)+'u'+Date.now().toString(36),obra,data:hv('av_data')||hojeR(),pct:p,status:st,obs:hv('av_obs').trim(),src:'app'});
 closeModal();await salvarTudo('Avanço atualizado para '+p+'%.');
}

/* ---------- fotos: captura ---------- */
function fotUp(o){
 const locs=[...new Set(FOT.filter(f=>f.obra===o.id).map(f=>f.legenda).filter(Boolean))];
 const n=(S.fq||[]).length;
 return`<div class="fup hx-fup" id="fup">
 <div class="hx-cam"><label class="btn hx-camb" onclick="aquecerGPS()">📷 Tirar foto<input type="file" accept="image/*" capture="environment" hidden onchange="fotPick(this.files,true)"></label>
 <label class="btn sec hx-camb">🖼️ Da galeria<input type="file" accept="image/*" multiple hidden onchange="fotPick(this.files,false)"></label>
 <span class="hx-gps" id="fgps">${gpsTxt()}</span></div>
 <div class="hx-prev">${(S.fq||[]).map((f,i)=>`<figure><img src="${S.fqu[i]}" alt=""><a onclick="fotTirar(${i})">✕</a></figure>`).join('')}${n?`<span class="fupn"><b>${n} foto(s)</b> prontas para salvar</span>`:'<span class="fupn mut">Nenhuma foto escolhida</span>'}</div>
 <div class="fupf hx-f">
 <label>Etapa<select id="fe">${ETAPAS.map(k=>`<option ${S.fe===k?'selected':''}>${k}</option>`).join('')}</select></label>
 <label>Local / área<input id="fl" list="fll" placeholder="ex.: Banheiro masculino" value="${esc(S.fl||'')}"><datalist id="fll">${locs.map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>
 <label class="w2">Anotação<textarea id="fn" rows="2" placeholder="O que esta foto mostra? (vai na foto e na planilha)">${esc(S.fn||'')}</textarea></label>
 <label class="hx-chk"><input type="checkbox" id="fcar" ${S.fcar===false?'':'checked'}> Carimbar data, GPS e endereço na foto</label>
 <button class="btn" id="fbtn" ${n?'':'disabled'} onclick="fotSalvar('${o.id}')">Salvar foto(s)</button></div></div>`;
}
function fotPick(fs,camera){
 const L=Array.from(fs||[]).filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name));
 if(!L.length)return;
 if(camera&&L.length===1&&window.QualFoto){QualFoto.checar(L[0],{refazer:()=>{const i=document.querySelector('input[capture][onchange^="fotPick"]');if(i){i.value='';i.click()}}}).then(ok=>{if(ok)fotPickOk(L,camera)});return}
 fotPickOk(L,camera)}
function fotPickOk(L,camera){
 S.fq=(S.fq||[]).concat(L);S.fqu=(S.fqu||[]).concat(L.map(f=>URL.createObjectURL(f)));S.fqCam=camera;
 fotGuardaCampos();aquecerGPS();renderKeep();
 setTimeout(()=>{const e=$('fn');if(e&&camera)e.scrollIntoView({block:'center',behavior:'smooth'})},80);
}
function fotGuardaCampos(){const g=id=>{const e=document.getElementById(id);return e?e.value:undefined};if(g('fe')!==undefined){S.fe=g('fe');S.fl=g('fl');S.fn=g('fn');S.fcar=$('fcar').checked}}
function fotTirar(i){fotGuardaCampos();try{URL.revokeObjectURL(S.fqu[i])}catch(e){}S.fq.splice(i,1);S.fqu.splice(i,1);renderKeep()}
function fotDrop(e){e.preventDefault();e.currentTarget.classList.remove('ov');fotPick(e.dataTransfer.files,false)}
function fotRefresh(){renderKeep()}
async function fotSalvar(obra){
 const fs=S.fq||[];if(!fs.length)return;
 fotGuardaCampos();
 const b=$('fbtn');if(b){b.disabled=true;b.textContent='Pegando GPS…'}
 const novos=await processarFotos(fs,{obra,etapa:S.fe||'Durante',legenda:(S.fl||'').trim(),nota:(S.fn||'').trim(),carimbo:S.fcar!==false,camera:!!S.fqCam},(i,t)=>{if(b)b.textContent='Preparando '+i+'/'+t+'…'});
 novos.forEach(f=>FOT.push(f));
 (S.fqu||[]).forEach(u=>{try{URL.revokeObjectURL(u)}catch(e){}});S.fq=[];S.fqu=[];S.fn='';S.photoF='Todas';
 dirty();await persist();
 const semGps=novos.filter(f=>f.lat==null).length,semEnd=novos.filter(f=>f.lat!=null&&!f.end).length;
 toast(novos.length+' foto(s) salva(s)'+(semGps?` · ${semGps} sem GPS`:'')+(semEnd?` · endereço pendente (sem internet)`:'')+(S.mode==='demo'?' · demonstração: não gravado':''));
 renderKeep();
}
async function removerFoto(id){
 const f=FOT.find(z=>z.id===id);if(!f||!confirm('Remover esta foto ('+f.etapa+' · '+fmt(f.data)+')?'))return;
 FOT=FOT.filter(z=>z.id!==id);closeModal();await salvarTudo('Foto removida.');
}

/* ---------- foto ampliada: dados, anotação, mapa ---------- */
function openPhoto(id){
 const f=FOT.find(z=>z.id===id);if(!f)return;const L=FOT.filter(z=>z.obra===f.obra).sort((a,b)=>(a.data+(a.hora||''))<(b.data+(b.hora||''))?-1:1),i=L.indexOf(f);
 const map=f.lat!=null?`https://www.google.com/maps?q=${fmtCo(f.lat)},${fmtCo(f.lon)}`:'';
 $('modal').innerHTML=`<div class="lb hx-lb" onclick="if(event.target===this)closeModal()"><button class="lbx" onclick="closeModal()">✕</button><button class="lbn l" ${i>0?`onclick="openPhoto('${L[i-1].id}')"`:'disabled'}>‹</button>
 <div class="hx-lbc"><img src="${f.src}" alt="">
 <div class="hx-info"><div><b>${esc(f.obra)}</b> · ${esc(f.etapa)} · ${fmt(f.data)}${f.hora?' '+f.hora:''}${f.legenda?' · '+esc(f.legenda):''} <em>${i+1}/${L.length}</em>${f.env?` <span class="hx-env">✓ enviada ${fmt(f.env)}</span>`:''}</div>
 ${f.lat!=null?`<div>📍 ${f.end?esc(f.end):'<i>endereço pendente</i>'} · <a href="${map}" target="_blank" rel="noopener">${fmtCo(f.lat)}, ${fmtCo(f.lon)}${f.acc?' ±'+f.acc+' m':''}</a>${!f.end&&f.base?` · <a onclick="buscarEndereco('${f.id}')">buscar endereço</a>`:''}</div>`:(f.app?'<div class="mut">📍 Sem GPS nesta foto</div>':'')}
 <div class="hx-nota"><textarea id="lb_nota" rows="2" placeholder="Anotação sobre esta foto…">${esc(f.nota||'')}</textarea>
 <select id="lb_etapa">${ETAPAS.map(k=>`<option ${f.etapa===k?'selected':''}>${k}</option>`).join('')}</select>
 <button class="btn sm" onclick="salvarNota('${f.id}')">Salvar anotação</button>${/^fseed/.test(f.id)?'':`<button class="btn sec sm" style="color:#b42318" onclick="removerFoto('${f.id}')">Remover</button>`}</div>
 ${f.base?'':(f.app?'':'<div class="mut" style="font-size:11px">Foto importada: a anotação fica na planilha (não é carimbada na imagem).</div>')}</div></div>
 <button class="lbn r" ${i<L.length-1?`onclick="openPhoto('${L[i+1].id}')"`:'disabled'}>›</button></div>`;
 $('modal').style.display='block';
}
async function salvarNota(id){
 const f=FOT.find(z=>z.id===id);if(!f)return;
 f.nota=hv('lb_nota').trim();f.etapa=hv('lb_etapa')||f.etapa;
 if(f.base){try{await recarimbar(f)}catch(e){}}
 f.env=null;dirty();await persist();openPhoto(id);renderKeep();toast('Anotação salva'+(f.base?' e carimbada na foto.':'.'));
}
async function buscarEndereco(id){
 const f=FOT.find(z=>z.id===id);if(!f||f.lat==null)return;
 try{f.end=await geocodificar(f.lat,f.lon)}catch(e){toast('Sem internet para buscar o endereço.');return}
 if(f.base)await recarimbar(f);await persist();openPhoto(id);toast('Endereço preenchido.');
}
async function resolverEnderecos(){
 if(navigator.onLine===false)return 0;let n=0;
 for(const f of FOT.filter(z=>z.lat!=null&&!z.end&&z.app)){try{f.end=await geocodificar(f.lat,f.lon);if(f.base)await recarimbar(f);n++}catch(e){break}}
 if(n){dirty();await persist()}return n;
}

/* ---------- planilha do envio ---------- */
function planilhaEnvio(fotos,obras){
 const ob=id=>OBRAS.find(o=>o.id===id)||{};
 const M=model(),P=M.peia;
 const fot={name:'Fotos e anotações',head:['Obra (ID)','Obra','Etapa','Data','Hora','Local / área','Anotação','Endereço','Latitude','Longitude','Precisão (m)','Origem do GPS','Mapa','Arquivo no .zip'],
  widths:[12,34,12,12,8,22,50,46,12,12,10,14,40,46],types:['t','t','t','d','t','t','t','t','t','t','n','t','t','t'],
  rows:fotos.map(f=>[f.obra,ob(f.obra).nome||'',f.etapa,f.data,f.hora||'',f.legenda||'',f.nota||'',f.end||'',fmtCo(f.lat),fmtCo(f.lon),f.acc==null?'':f.acc,f.fonte==='foto'?'GPS da foto':f.fonte?'GPS do aparelho':'',f.lat!=null?`https://www.google.com/maps?q=${fmtCo(f.lat)},${fmtCo(f.lon)}`:'',f._zip||''])};
 const L=LANC.filter(l=>obras.includes(l.obra)).sort((a,b)=>a.obra<b.obra?-1:a.obra>b.obra?1:a.data<b.data?-1:1);
 const compr=l=>{const f=l.foto&&FOT.find(z=>z.id===l.foto);return f?(f._zip||'(foto no app)'):''};
 const desp={name:'Notas e despesas',head:['Obra (ID)','Obra','Data','Item / descrição','Grupo','Fornecedor','CNPJ','Nº nota / fatura','Forma de pagamento','Quantidade','Valor (R$)','Saldo da obra após (R$)','Chave NF-e','Comprovante no .zip','Origem','Tipo'],
  widths:[12,30,12,40,14,28,20,14,18,16,16,18,48,46,16,16],types:['t','t','d','t','t','t','t','t','t','t','m','m','t','t','t','t'],rows:[]};
 const acum={};L.forEach(l=>{const o=ob(l.obra);acum[l.obra]=(acum[l.obra]||0)+(+l.valor||0);
  desp.rows.push([l.obra,o.nome||'',l.data,l.item,l.grupo,l.forn||'',l.cnpj||'',l.nf||'',l.pag||'',l.qtd||'',+l.valor||0,(+o.orc||0)-acum[l.obra],l.chave||'',compr(l),l.src==='app'?'Lançada no app':l.src==='ff'?'Físico-financeiro':'Planilha',ehMed(l)?'Medição':'Nota / despesa'])});
 const acF={},meds={name:'Medições',head:['Obra (ID)','Obra','Fornecedor','Nº da medição','Serviço medido','Período: de','Período: até','% executado','Pedido / contrato','Data do lançamento','Grupo','Valor (R$)','Acumulado do fornecedor na obra (R$)','Boletim no .zip'],
  widths:[12,30,28,14,36,13,13,12,20,14,14,16,22,46],types:['t','t','t','t','t','d','d','n','t','d','t','m','m','t'],
  rows:L.filter(ehMed).map(l=>{const k=l.obra+'|'+nz(l.forn),z=l.med||{};acF[k]=(acF[k]||0)+(+l.valor||0);return[l.obra,ob(l.obra).nome||'',l.forn||'',medNum(l),itemBase(l.item),z.ini||'',z.fim||'',z.pct==null?'':z.pct,z.ped||'',l.data,l.grupo||'',+l.valor||0,acF[k],compr(l)]})};
 const its={name:'Itens das notas',head:['Obra (ID)','Data','Nº nota','Fornecedor','Item da nota'],widths:[12,12,14,28,70],types:['t','d','t','t','t'],rows:[]};
 L.forEach(l=>String(l.itens||'').split(/\n+/).map(x=>x.trim()).filter(Boolean).forEach(x=>its.rows.push([l.obra,l.data,l.nf||'',l.forn||'',x])));
 const grp={name:'Gastos por grupo',head:['Obra (ID)','Obra',...GRUPOS,'Total gasto (R$)','Orçamento (R$)','Saldo (R$)'],widths:[12,30,...GRUPOS.map(()=>14),16,16,16],types:['t','t',...GRUPOS.map(()=>'m'),'m','m','m'],
  rows:obras.map(id=>{const o=ob(id),ls=L.filter(l=>l.obra===id),v=GRUPOS.map(g=>ls.filter(l=>(l.grupo||'Outros')===g).reduce((s,l)=>s+(+l.valor||0),0)),t=v.reduce((a,b)=>a+b,0);return[id,o.nome||'',...v,t,+o.orc||0,(+o.orc||0)-t]})};
 const hj=hojeR();
 const res={name:'Obras e orçamento',head:['Obra (ID)','Obra','Tipo','Local','Empresa','Início','Fim previsto','Prazo (dias)','Dias decorridos','Atraso (dias)','Orçamento (R$)','Gasto (R$)','Saldo (R$)','Consumo (%)','Avanço físico (%)','Esperado (%)','Situação','Fotos','Lançamentos','Notas e despesas (R$)','Medições (R$)'],
  widths:[12,30,14,28,22,12,12,10,12,10,16,16,16,12,14,12,16,8,12,18,16],types:['t','t','t','t','t','d','d','n','n','n','m','m','m','n','n','n','t','n','n','m','m'],
  rows:M.list.filter(x=>obras.includes(x.o.id)).map(({o,c})=>[o.id,o.nome,(TIPOS[o.tipo]||{}).nome||o.tipo,o.local||o.area||'',o.emp||'',o.ini,o.fim,dd(o.ini,o.fim),Math.max(0,Math.min(dd(o.ini,hj),dd(o.ini,o.fim)+(c.atraso||0))),c.atraso||0,+o.orc||0,Math.round(c.gasto*100)/100,Math.round(c.saldo*100)/100,Math.round(c.consumo*10)/10,c.avanco,c.esperado,c.status,FOT.filter(f=>f.obra===o.id).length,LANC.filter(l=>l.obra===o.id).length,somaV(LANC.filter(l=>l.obra===o.id&&!ehMed(l))),somaV(LANC.filter(l=>l.obra===o.id&&ehMed(l)))])};
 const totO=M.list.filter(x=>obras.includes(x.o.id)).reduce((s,x)=>s+(+x.o.orc||0),0),totG=L.reduce((s,l)=>s+(+l.valor||0),0);
 const prog={name:'Encontro de contas',head:['Indicador','Valor'],widths:[40,30],types:['t','t'],rows:[
  ['Programa',(PROG.nome||'PEA')+(P.ano?' '+P.ano:'')],['Ciclo',PROG.ini?fmt(PROG.ini)+' a '+fmt(PROG.fim):'—'],
  ['Orçamento PEA (informado pelo usuário)',PROG.total>0?brl(PROG.total):'não informado'],
  ['Orçamento das obras do relatório',brl(totO)],['Notas e despesas',brl(somaV(L.filter(l=>!ehMed(l))))],['Medições',brl(somaV(L.filter(ehMed)))],['Total gasto (notas + medições)',brl(totG)],['Saldo das obras (orçamento − gasto)',brl(totO-totG)],
  ...(PROG.total>0?[['Saldo do PEA (PEA − gasto de todas as obras)',brl(PROG.total-LANC.reduce((s,l)=>s+(+l.valor||0),0))]]:[]),
  ['Obras no relatório',String(obras.length)],['Lançamentos: notas e despesas',String(L.filter(l=>!ehMed(l)).length)],['Lançamentos: medições',String(L.filter(ehMed).length)],['Fotos',String(fotos.length)],['Gerado em',new Date().toLocaleString('pt-BR')]]};
 return xlsxBlob([prog,res,desp,meds,its,grp,fot]);

}

/* ---------- enviar (.zip com fotos + planilha) ---------- */
function abrirEnviar(obra){
 if(!OBRAS.length){toast('Cadastre uma obra primeiro.');return}
 const ops=OBRAS.map(o=>`<option value="${o.id}" ${obra===o.id?'selected':''}>${esc(o.id)} · ${esc(o.nome)}</option>`).join('');
 const env=JSON.parse(localStorage.getItem('hab_envio')||'{}');
 hxModal(`<h2>📤 Enviar relatório</h2><p class="mut">Gera um <b>.zip</b> com as fotos carimbadas e a <b>planilha</b> (fotos e anotações, despesas, obras e PEA). A planilha também vai dentro do .zip.</p>
 <div class="hx-f"><label class="w2">Obras<select id="en_ob" onchange="contarEnvio()"><option value="">Todas as obras</option>${ops}</select></label>
 <label class="w2">Período das fotos<select id="en_per" onchange="contarEnvio()"><option value="nao">Só fotos ainda não enviadas</option><option value="hoje">Fotos de hoje</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="todas">Todas as fotos</option></select></label>
 <label class="w2">E-mail do destinatário (opcional, para colar)<input id="en_mail" type="email" inputmode="email" value="${esc(env.email||'')}" placeholder="nome@empresa.com.br" oninput="setEnvCfg({email:this.value})"></label></div>
 <div class="hx-cnt" id="en_cnt"></div>
 <div class="hx-sh"><button class="btn hx-wa" onclick="enviar('share')">📲 WhatsApp / E-mail / Teams…</button><button class="btn sec" onclick="enviar('zip')">⬇ Baixar .zip</button><button class="btn sec" onclick="enviar('xlsx')">⬇ Só a planilha</button></div>
 <div class="mut" style="font-size:11.5px;margin-top:8px">No iPhone abre a folha de compartilhar: escolha WhatsApp ou Mail/Outlook. Se o app de e-mail não anexar a planilha, ela está dentro do .zip.</div>`);
 contarEnvio();
}
function selEnvio(){
 const ob=hv('en_ob'),per=hv('en_per')||'nao',hj=hojeR();
 const obras=ob?[ob]:OBRAS.map(o=>o.id);
 const fotos=FOT.filter(f=>obras.includes(f.obra)&&(per==='todas'||(per==='nao'?!f.env:per==='hoje'?f.data===hj:f.data>=addDays(hj,-(+per))))).sort((a,b)=>a.obra<b.obra?-1:a.obra>b.obra?1:(a.data+(a.hora||''))<(b.data+(b.hora||''))?-1:1);
 return{ob,obras,fotos};
}
function contarEnvio(){const {obras,fotos}=selEnvio(),e=$('en_cnt');if(e)e.innerHTML=`<b>${fotos.length}</b> foto(s) · <b>${LANC.filter(l=>obras.includes(l.obra)).length}</b> despesa(s) · ${obras.length} obra(s)`}
async function fotoBytes(f){
 if(f.file)return new Uint8Array(await f.file.arrayBuffer());
 if(f.src&&f.src.startsWith('data:image/svg'))return null;
 if(f.src&&f.src.startsWith('data:'))return bytesOf(f.src).b;
 try{return new Uint8Array(await (await fetch(f.src)).arrayBuffer())}catch(e){return null}
}
async function enviar(modo){
 const {ob,obras,fotos}=selEnvio();
 const tag=(ob?ob+'_':'')+hojeR(),pasta='Habitat_'+tag;
 toast('Preparando o relatório…');
 try{await resolverEnderecos()}catch(e){}
 const files=[];const usados=new Set();
 for(const f of fotos){const b=await fotoBytes(f);if(!b){f._zip='';continue}
  let nm=`fotos/${f.obra}/${nomeFoto(f)}`;while(usados.has(nm))nm=nm.replace(/\.jpg$/,'_b.jpg');usados.add(nm);f._zip=nm;files.push({name:pasta+'/'+nm,data:b})}
 const xl=planilhaEnvio(fotos,obras),xlName=`Relatorio_${tag}.xlsx`;
 files.unshift({name:pasta+'/'+xlName,data:new Uint8Array(await xl.arrayBuffer())});
 const zip=makeZip(files),zipName=pasta+'.zip';
 const xf=new File([xl],xlName,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),zf=new File([zip],zipName,{type:'application/zip'});
 const assunto='Relatório Habitat — '+(ob?ob+' · '+((OBRAS.find(o=>o.id===ob)||{}).nome||''):'todas as obras')+' — '+fmt(hojeR());
 const texto=`${assunto}\n\n${fotos.length} foto(s) com data, GPS, endereço e anotações + planilha (fotos, despesas, obras e PEA).\nA planilha também está dentro do .zip.`;
 const marcar=async()=>{if(!fotos.length||S.mode==='demo')return;if(confirm('Marcar estas '+fotos.length+' foto(s) como enviadas?')){const d=hojeR();fotos.forEach(f=>f.env=d);await persist();dirty();renderKeep()}};
 if(modo==='xlsx'){save(xl,xlName);return}
 if(modo==='share'&&navigator.share){
  const mail=hv('en_mail').trim();if(mail){try{await navigator.clipboard.writeText(mail);toast('E-mail copiado: cole no campo Para.')}catch(e){}}
  for(const fl of [[xf,zf],[zf]]){
   if(navigator.canShare&&!navigator.canShare({files:fl}))continue;
   try{await navigator.share({files:fl,title:assunto,text:texto});closeModal();await marcar();return}
   catch(e){if(e&&e.name==='AbortError')return}
  }
  toast('Este navegador não compartilha arquivos. Baixando o .zip.');
 }
 save(zf,zipName);closeModal();
 if(modo==='share'){const mail=hv('en_mail').trim();setTimeout(()=>{location.href=`mailto:${encodeURIComponent(mail)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto+'\n\n(anexe o arquivo '+zipName+' que acabou de ser baixado)')}`},700)}
 await marcar();
}

/* ---------- backup (.habitat) e importação ---------- */
const blobToData=b=>new Promise((r,j)=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.onerror=()=>j(fr.error);fr.readAsDataURL(b)});
async function dataToBlob(d){return await (await fetch(d)).blob()}
async function exportarBackup(){
 if(!REAL()||!OBRAS.length){toast('Não há dados para salvar.');return}
 toast('Gerando o backup…');
 const fot=[];for(const f of FOT){const o={...f};delete o.src;delete o.tsrc;delete o._zip;
  if(f.file)o.fileData=await blobToData(f.file);else if(f.src&&f.src.startsWith('data:'))o.fileData=f.src;else continue;
  if(f.base)o.baseData=await blobToData(f.base);delete o.file;delete o.base;delete o.thumb;fot.push(o)}
 const d={habitat_backup:1,gerado:new Date().toISOString(),snap:{v:3,loadedAt:S.loadedAt,src:S.src,prog:PROG,tipos:TIPOS,obras:OBRAS,att:ATT,lanc:LANC,oc:OC,melh:MELH,peas:PEAS,ff:FF,cart:CART,saps:SAPS},fot};
 const b=new Blob([JSON.stringify(d)],{type:'application/json'}),nm='Habitat_backup_'+hojeR()+'.habitat';
 const fl=new File([b],nm,{type:'application/json'});
 if(isMob()&&navigator.canShare&&navigator.canShare({files:[fl]})){try{await navigator.share({files:[fl],title:nm});return}catch(e){if(e&&e.name==='AbortError')return}}
 save(b,nm);
}
async function importarArquivos(files){
 const L=Array.from(files||[]);if(!L.length)return;
 const bk=L.filter(f=>/\.(habitat|json)$/i.test(f.name)),xs=L.filter(f=>/\.xlsx?$/i.test(f.name));
 if(bk.length){await importarBackup(bk[0]);return}
 if(xs.length){if(S.mode==='demo')applySeed();PEND.xl=xs;S.view='dados';render(true);setTimeout(()=>doLoad(),50)}
}
async function importarBackup(file){
 let d;try{d=JSON.parse(await file.text())}catch(e){toast('Arquivo inválido.');return}
 if(!d||!d.habitat_backup||!d.snap){toast('Este arquivo não é um backup do Habitat.');return}
 if((OBRAS.length&&REAL())&&!confirm('Substituir os dados deste aparelho pelos do arquivo ('+(d.snap.obras||[]).length+' obras, '+(d.fot||[]).length+' fotos)?'))return;
 toast('Importando…');
 loadSnap(d.snap);
 const fot=[];for(const f of d.fot||[]){const o={...f};
  try{const b=await dataToBlob(f.fileData);o.file=new File([b],nomeFoto(o),{type:b.type||'image/jpeg'});o.src=URL.createObjectURL(o.file);
   o.thumb=await miniatura(o.file).catch(()=>null);if(o.thumb)o.tsrc=URL.createObjectURL(o.thumb);
   if(f.baseData)o.base=await dataToBlob(f.baseData)}catch(e){continue}
  delete o.fileData;delete o.baseData;fot.push(o)}
 FOT=fot;S.mode='dados';S.hoje=hojeR();dirty();await persist();S.view='prog';render(true);
 toast('Dados importados: '+OBRAS.length+' obra(s), '+FOT.length+' foto(s).');
}
function cardBackup(){
 return`<div class="card hx-bk"><div class="ch"><h3>📦 Dados deste aparelho</h3><span class="hint">tudo fica só aqui; use o backup para trocar de celular ou passar para o computador</span></div>
 <div class="actrow"><button class="btn" onclick="exportarBackup()" ${REAL()&&OBRAS.length?'':'disabled'}>💾 Salvar backup (.habitat)</button>
 <label class="btn sec">📂 Importar backup ou planilhas<input type="file" hidden multiple accept=".habitat,.json,.xlsx,.xls,application/json" onchange="importarArquivos(this.files)"></label>
 <button class="btn sec" onclick="formObra()">➕ Nova obra</button>${!PEAS.length?'<button class="btn sec" onclick="formPea()">💰 Orçamento PEA</button>':''}
 ${S.mode==='demo'?'<button class="btn sec" onclick="sairDemo()">Sair da demonstração</button>':'<button class="btn sec" onclick="verDemo()">🧪 Ver demonstração</button>'}</div></div>`;
}
function vDados(){return cardBackup()+vDados0()}
function vObras(){return vObras0().replace('</div></div><div class="sec">',`</div><div class="hx-vb"><button class="btn" onclick="formObra()">➕ Nova obra</button></div></div><div class="sec">`)}
function acoesFicha(o){
 return`<div class="hx-qa"><button class="btn" onclick="S.tab='fot';renderKeep();setTimeout(()=>{const e=document.getElementById('fup');if(e)e.scrollIntoView({behavior:'smooth'})},60)">📷 Fotos</button>
 <button class="btn sec" onclick="S.tab='lanc';S.despOpen=true;renderKeep();setTimeout(()=>{const e=document.querySelector('.hx-add');if(e)e.scrollIntoView({behavior:'smooth'})},60)">💰 Lançar despesa</button>
 <button class="btn sec" onclick="abrirMedicao()">📏 Lançar medição</button>
 <button class="btn sec" onclick="formAvanco('${o.id}')">📈 Avanço</button>
 <button class="btn sec" onclick="abrirEnviar('${o.id}')">📤 Enviar</button>
 <button class="btn sec" onclick="formObra('${o.id}')">✏️ Editar</button></div>`;
}

/* ---------- Especialista: entende as novas ações ---------- */
window.addEventListener('online',()=>{resolverEnderecos().then(n=>{if(n)toast(n+' endereço(s) preenchido(s).')})});
