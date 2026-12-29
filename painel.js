/* ===================================================================
   Habitat — Informações consolidadas + "Enviar ao gestor" por link.
   Quem registra (ex.: arquiteto) toca em "Enviar ao gestor": o app gera
   um link com o estado das obras (obras, despesas, avanço, PEA e fotos
   em miniatura) comprimido DENTRO do próprio link (depois do #, que não
   vai para servidor nenhum). O gestor toca no link e cai no painel.
   Link mais recente de cada remetente sempre vale.
   =================================================================== */
(function(){
const css=`
.pn{max-width:980px;margin:0 auto}
.pn-h{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.pn-h h1{margin:0;font-size:22px;letter-spacing:-.3px}
.pn-src{display:inline-flex;align-items:center;gap:6px;background:#e8f1f5;color:#1f4f63;border-radius:20px;padding:3px 10px;font-size:12px;font-weight:600;margin-top:4px}
.pn-acts{display:flex;gap:8px;flex-wrap:wrap}
.pn-hero{position:relative;overflow:hidden;border-radius:20px;padding:18px;color:#fff;background:radial-gradient(120% 140% at 0% 0%,#2b6f88 0%,#1d3b4c 45%,#141c24 100%);box-shadow:0 12px 34px rgba(20,40,60,.28);display:grid;grid-template-columns:150px 1fr;gap:18px;align-items:center;margin-bottom:14px}
.pn-hero:after{content:"";position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(120,220,255,.18),transparent 70%);pointer-events:none}
.pn-don{width:150px;height:150px}
.pn-don circle.tr{stroke:rgba(255,255,255,.14)}
.pn-don circle.vl{transition:stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)}
.pn-don text{fill:#fff;font-family:inherit}
.pn-k{font-size:12px;opacity:.75;text-transform:uppercase;letter-spacing:.6px}
.pn-big{font-size:34px;font-weight:800;letter-spacing:-.8px;line-height:1.1;margin:2px 0 4px}
.pn-big.neg{color:#ffb4ab}
.pn-row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
.pn-row div{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:8px 10px}
.pn-row span{display:block;font-size:11px;opacity:.7}.pn-row b{font-size:15px}
.pn-st{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;border-radius:20px;padding:3px 10px;background:rgba(255,255,255,.12)}
.pn-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}
.pn-tile{background:#fff;border-radius:14px;box-shadow:var(--sh);padding:12px 14px}
.pn-tile span{display:block;color:var(--mut);font-size:11.5px}.pn-tile b{display:block;font-size:22px;letter-spacing:-.4px;margin:2px 0}.pn-tile small{color:var(--mut);font-size:11.5px}
.pn-g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.pn .card h3{margin:0 0 2px;font-size:15px}.pn .card .hint{display:block;margin-bottom:10px}
.pn-bar{margin:0 0 12px}.pn-bar:last-child{margin-bottom:0}
.pn-bl{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;font-size:12.5px;margin-bottom:4px}
.pn-bl b{font-weight:600;min-width:0;line-height:1.3}.pn-bl span{color:var(--mut);white-space:nowrap}
.pn-tk{position:relative;height:12px;border-radius:6px;background:#edf1f5;overflow:visible}
.pn-fl{position:absolute;left:0;top:0;bottom:0;border-radius:6px;animation:pnGrow .9s cubic-bezier(.2,.8,.2,1) both;transform-origin:left}
.pn-fl.g{background:var(--g)}.pn-fl.y{background:var(--y)}.pn-fl.r{background:var(--r)}.pn-fl.n{background:var(--n)}.pn-fl.a{background:var(--ac)}
.pn-mk{position:absolute;top:-4px;bottom:-4px;width:3px;border-radius:2px;background:#1f2933;box-shadow:0 0 0 2px #fff}
.pn-tag{font-size:11px;font-weight:700;padding:1px 7px;border-radius:10px;margin-left:6px}
.pn-tag.g{background:#e3f4ea;color:#14632f}.pn-tag.y{background:#fdf3d7;color:#7a5600}.pn-tag.r{background:#fde4e1;color:#9b1c13}.pn-tag.n{background:#eef0f3;color:#4b5563}
.pn-lg{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--mut);margin:-4px 0 8px}
.pn-lg i{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:5px}
.pn-ch{position:relative}.pn-ch svg{width:100%;height:auto;display:block;touch-action:pan-y}
.pn-tip{position:absolute;pointer-events:none;background:#1f2933;color:#fff;font-size:11.5px;border-radius:8px;padding:6px 8px;white-space:nowrap;transform:translate(-50%,-100%);display:none;z-index:3}
.pn-ls{list-style:none;margin:0;padding:0}
.pn-ls li{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--ln)}.pn-ls li:last-child{border:0}
.pn-ls .d{color:var(--mut);font-size:11.5px;min-width:44px}.pn-ls .t{flex:1;min-width:0}.pn-ls .t b{display:block;font-size:13px}.pn-ls .t span{color:var(--mut);font-size:11.5px}.pn-ls .v{font-weight:700;white-space:nowrap}
.pn-ph{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.pn-ph button{position:relative;padding:0;border:0;border-radius:10px;overflow:hidden;aspect-ratio:1;background:#e9edf2;cursor:pointer}
.pn-ph img{width:100%;height:100%;object-fit:cover;display:block}
.pn-ph em{position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.6);color:#fff;font-style:normal;font-size:10px;border-radius:6px;padding:1px 5px}
.pn-warn{background:#fff7e0;border:1px solid #f2d27a;color:#6b4e00;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:13px}
.pn-empty{text-align:center;padding:30px 16px}.pn-empty i{font-size:42px;font-style:normal;display:block}
.pn-paste textarea{width:100%;box-sizing:border-box;border:1px solid #cfd6de;border-radius:10px;padding:8px;font:inherit;font-size:12px}
.pn-sz{font-size:12px;color:var(--mut);margin:6px 0 2px}.pn-sz b{color:var(--tx)}
.pn-wa{background:linear-gradient(135deg,#25d366,#128c4a)!important}
.hx-mini-note{position:absolute;right:6px;top:6px;background:rgba(0,0,0,.55);color:#fff;font-size:10px;border-radius:6px;padding:2px 6px}
@keyframes pnGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media(max-width:700px){.pn-hero{grid-template-columns:1fr;text-align:center;justify-items:center;padding:18px 14px}.pn-row{width:100%}.pn-tiles{grid-template-columns:1fr 1fr}.pn-g2{grid-template-columns:1fr}.pn-ph{grid-template-columns:repeat(3,1fr)}.pn-big{font-size:32px}.pn-acts{width:100%}.pn-acts .btn{flex:1}}
@media(prefers-reduced-motion:reduce){.pn-fl{animation:none}.pn-don circle.vl{transition:none}}
@media print{.pn-acts{display:none}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* ---------- utilidades ---------- */
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function devId(){let d=LS.get('hab_dev','');if(!d){d=Math.random().toString(36).slice(2,9)+Date.now().toString(36);LS.set('hab_dev',d)}return d}
window.envCfg=()=>LS.get('hab_envio',{});
window.setEnvCfg=p=>LS.set('hab_envio',Object.assign(envCfg(),p));
const nomeGestor=()=>(envCfg().gestor||'').trim();
window.rotEnviarGestor=()=>'Enviar '+(nomeGestor()?'ao '+nomeGestor().split(' ')[0]:'ao gestor');
const isStandalone=()=>{try{return !!(matchMedia('(display-mode: standalone)').matches||navigator.standalone||parent.navigator.standalone||parent.matchMedia('(display-mode: standalone)').matches)}catch(e){return false}};
const b64u={
 enc(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},
 dec(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}};
async function deflate(u8){if(typeof CompressionStream==='undefined')return null;const cs=new CompressionStream('deflate-raw'),w=cs.writable.getWriter();w.write(u8);w.close();return new Uint8Array(await new Response(cs.readable).arrayBuffer())}
const cat=arrs=>{const n=arrs.reduce((s,a)=>s+a.length,0),o=new Uint8Array(n);let p=0;for(const a of arrs){o.set(a,p);p+=a.length}return o};
const baseUrl=()=>new URL('./',location.href).href;
const LINK_MAX=60000; // caracteres; acima disso o WhatsApp pode cortar a mensagem

/* ---------- miniaturas para o link ---------- */
const MINI=new Map();
async function miniLink(f){
 if(MINI.has(f.id))return MINI.get(f.id);
 let src=f.thumb||f.file;let blob=src;
 if(!blob&&f.src){try{blob=await (await fetch(f.src)).blob()}catch(e){return null}}
 if(!blob)return null;
 try{
  const im=await carregarImg(blob),k=Math.min(1,150/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.max(1,Math.round(im.naturalWidth*k)),h=Math.max(1,Math.round(im.naturalHeight*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.5));const u=new Uint8Array(await b.arrayBuffer());MINI.set(f.id,u);return u;
 }catch(e){return null}
}
function fotosPrioridade(){
 // 1ª: a foto mais recente de cada obra; depois as demais, da mais nova para a mais antiga
 const ord=FOT.filter(f=>f.src&&!/^data:image\/svg/.test(f.src)).sort((a,b)=>(b.data+(b.hora||''))>(a.data+(a.hora||''))?1:-1);
 const vistas=new Set(),pri=[],rest=[];
 for(const f of ord){if(!vistas.has(f.obra)){vistas.add(f.obra);pri.push(f)}else rest.push(f)}
 return pri.concat(rest);
}

/* ---------- montar o pacote / link ---------- */
async function montarLink(maxFotos){
 const meta={h:1,de:(envCfg().nome||'').trim(),dev:devId(),em:new Date().toISOString(),hoje:S.hoje,demo:S.mode==='demo'||undefined,
  prog:PROG,tipos:Object.fromEntries(Object.entries(TIPOS).filter(([k])=>OBRAS.some(o=>o.tipo===k))),peas:PEAS&&PEAS.length?PEAS:undefined,
  obras:OBRAS.filter(o=>!o._de),att:ATT,lanc:LANC.map(l=>{const o={...l};delete o._de;return o}),oc:OC,nf:FOT.length,fot:[]};
 const meus=new Set(meta.obras.map(o=>o.id));
 meta.att=meta.att.filter(a=>meus.has(a.obra));meta.lanc=meta.lanc.filter(l=>meus.has(l.obra));meta.oc=meta.oc.filter(x=>meus.has(x.obra));
 const enc=new TextEncoder();
 const pack=async()=>{const js=enc.encode(JSON.stringify(meta));const z=await deflate(js);const body=z||js;
  const hd=new Uint8Array([z?1:0,body.length&255,(body.length>>8)&255,(body.length>>16)&255,(body.length>>>24)&255]);
  return cat([hd,body,...imgs])};
 const imgs=[];
 const cand=fotosPrioridade().filter(f=>meus.has(f.obra));
 let bin=await pack();
 for(const f of cand){
  if(meta.fot.length>=maxFotos)break;
  const u=await miniLink(f);if(!u)continue;
  if((bin.length+u.length+160)*4/3+baseUrl().length+3>LINK_MAX*0.92)break;
  meta.fot.push({id:f.id,obra:f.obra,etapa:f.etapa,data:f.data,hora:f.hora,legenda:f.legenda,nota:f.nota,end:f.end,lat:f.lat,lon:f.lon,lanc:f.lanc,n:u.length});imgs.push(u);
  bin=await pack();
 }
 const url=baseUrl()+'#p='+b64u.enc(bin);
 return{url,meta,nFotos:meta.fot.length,nCand:cand.length};
}
async function lerLink(txt){
 const m=String(txt||'').match(/#p=([A-Za-z0-9_-]+)/);if(!m)return null;
 const u=b64u.dec(m[1]);const fl=u[0],len=u[1]|(u[2]<<8)|(u[3]<<16)|(u[4]<<24);
 let js=u.subarray(5,5+len);if(fl===1)js=await inflateRaw(js);
 const meta=JSON.parse(new TextDecoder().decode(js));if(!meta||meta.h!==1)return null;
 let p=5+len;
 for(const f of meta.fot||[]){const b=u.subarray(p,p+f.n);p+=f.n;f.srcData='data:image/jpeg;base64,'+btoa(String.fromCharCode.apply(null,b))}
 return meta;
}

/* ---------- receber (gestor) ---------- */
async function aplicarPacote(pk,origem){
 if(!pk){toast('Link do Habitat inválido ou incompleto.');return false}
 if(pk.dev===devId()){S.view='painel';render(true);toast('Este é o seu próprio link: mostrando os dados deste aparelho.');return true}
 const rec=LS.get('hab_recv',{}),ant=rec[pk.dev];
 if(ant&&ant.em>pk.em){S.view='painel';render(true);toast('Este link é mais antigo que o já recebido de '+(pk.de||'remetente')+'. Mantido o mais recente.');return true}
 if(S.mode==='demo'&&!pk.demo)applySeed();
 const ids=new Set(pk.obras.map(o=>o.id));OBRAS.filter(o=>o._de===pk.dev).forEach(o=>ids.add(o.id));
 const fora=x=>!ids.has(x.obra),tag=x=>({...x,_de:pk.dev});
 const fot=(pk.fot||[]).map(f=>{const o={...f,src:f.srcData,mini:1,_de:pk.dev,app:false};delete o.n;return o});
 if(!OBRAS.length){
  loadSnap({prog:Object.assign({},pk.prog,{_de:pk.dev}),tipos:pk.tipos,obras:pk.obras.map(o=>({...o,_de:pk.dev,_deNome:pk.de})),att:pk.att.map(tag),lanc:pk.lanc.map(tag),oc:(pk.oc||[]).map(tag),peas:pk.peas});
  FOT=fot;
 }else{
  OBRAS=OBRAS.filter(o=>!ids.has(o.id)).concat(pk.obras.map(o=>({...o,_de:pk.dev,_deNome:pk.de})));
  ATT=ATT.filter(fora).concat(pk.att.map(tag));LANC=LANC.filter(fora).concat(pk.lanc.map(tag));OC=OC.filter(fora).concat((pk.oc||[]).map(tag));
  FOT.filter(f=>!fora(f)).forEach(f=>{try{if(f.src&&f.src.startsWith('blob:'))URL.revokeObjectURL(f.src)}catch(e){}});
  FOT=FOT.filter(fora).concat(fot);
  Object.keys(pk.tipos||{}).forEach(k=>{if(!TIPOS[k])TIPOS[k]=pk.tipos[k]});
  const tot=Number(PROG.total)||0,pt=Number(pk.prog&&pk.prog.total)||0;
  if(pt&&(!tot||PROG._de===pk.dev||!PEAS.length&&PROG._de))PROG=Object.assign({},pk.prog,{_de:pk.dev});
  else if(pt&&tot!==pt)S.peaConf={de:pk.de,dev:pk.dev,prog:pk.prog};
 }
 if(S.mode==='demo'&&pk.demo)S.mode='dados';
 rec[pk.dev]={de:pk.de,em:pk.em,hoje:pk.hoje,nf:pk.nf,nObras:pk.obras.length};LS.set('hab_recv',rec);
 S.hoje=localISO(new Date());dirty();await persist();S.view='painel';render(true);$('content').scrollTop=0;
 toast('Painel atualizado'+(pk.de?' com os dados de '+pk.de:'')+'.');
 return true;
}
window.usarPeaRecebido=async function(){const c=S.peaConf;if(!c)return;PROG=Object.assign({},c.prog,{_de:c.dev});S.peaConf=null;dirty();await persist();renderKeep();toast('Orçamento PEA atualizado.')};
window.ignorarPeaRecebido=function(){S.peaConf=null;renderKeep()};
async function checarHash(h){
 h=h||location.hash;if(!/#p=/.test(h))return;
 let pk=null;try{pk=await lerLink(h)}catch(e){}
 const ok=await aplicarPacote(pk,'link');
 if(ok){S.ultLink=h.slice(h.indexOf('#p='));try{history.replaceState(null,'',location.pathname)}catch(e){}}
}
window.addEventListener('message',e=>{if(e.data&&e.data.habLink)checarHash(e.data.habLink)});
const _restore=restore;
window.restore=async function(){
 await _restore();
 if(OBRAS.length&&OBRAS.every(o=>o._de)&&S.view==='prog'){S.view='painel';render(true)}
 await checarHash();
};

/* "Salvar no meu app": no iPhone o link abre no Safari, que guarda separado do ícone */
window.salvarNoApp=async function(){
 const t=baseUrl()+(S.ultLink||'');
 try{await navigator.clipboard.writeText(t);hxModal(`<h2>📋 Copiado!</h2><p>Agora abra o ícone <b>Habitat</b> na tela de início e toque em <b>📋 Colar painel recebido</b>. Os dados ficam salvos no app.</p><p class="mut">Não é obrigatório: este link sempre abre o painel atualizado.</p><div class="hx-act"><span class="tsp"></span><button class="btn" onclick="closeModal()">Ok</button></div>`)}
 catch(e){hxModal(`<h2>📋 Copie o link</h2><p class="mut">Toque e segure no texto abaixo, escolha Copiar e depois cole no app Habitat (📋 Colar painel recebido).</p><div class="pn-paste"><textarea rows="4" readonly onclick="this.select()">${esc(t)}</textarea></div><div class="hx-act"><span class="tsp"></span><button class="btn" onclick="closeModal()">Ok</button></div>`)}
};
window.colarPainel=function(){
 hxModal(`<h2>📋 Colar painel recebido</h2><p class="mut">Cole o link que chegou pelo WhatsApp (ou que você copiou no Safari).</p>
 <div class="pn-paste"><textarea id="pn_cola" rows="4" placeholder="https://…/habitat/#p=…"></textarea></div>
 <div class="hx-act"><button class="btn sec" onclick="colarDaArea()">Colar da área de transferência</button><span class="tsp"></span><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="importarColado()">Importar</button></div>`);
};
window.colarDaArea=async function(){try{const t=await navigator.clipboard.readText();$('pn_cola').value=t;if(/#p=/.test(t))importarColado()}catch(e){toast('Toque e segure no campo e escolha Colar.')}};
window.importarColado=async function(){const t=hv('pn_cola');if(!/#p=/.test(t)){toast('Isso não parece um link do Habitat.');return}closeModal();let pk=null;try{pk=await lerLink(t)}catch(e){}if(await aplicarPacote(pk,'colado'))S.ultLink=t.slice(t.indexOf('#p='))};

/* ---------- enviar ao gestor (remetente) ---------- */
const ENV=window.HABENV={url:'',n:12};
window.abrirEnviarGestor=function(){
 if(!OBRAS.filter(o=>!o._de).length){toast('Cadastre uma obra primeiro.');return}
 const c=envCfg();
 hxModal(`<h2>📲 ${esc(rotEnviarGestor())}</h2><p class="mut">Gera um <b>link</b> com o painel completo até hoje (obras, despesas, avanço, saldo do PEA e fotos em miniatura). O gestor toca no link e vê tudo, sem instalar nada. O link mais novo sempre substitui o anterior.</p>
 <div class="hx-f"><label>Seu nome<input id="eg_nome" value="${esc(c.nome||'')}" placeholder="ex.: Max" oninput="setEnvCfg({nome:this.value})"></label>
 <label>Nome do gestor<input id="eg_gest" value="${esc(c.gestor||'')}" placeholder="ex.: Victor" oninput="setEnvCfg({gestor:this.value})"></label>
 <label class="w2">Fotos no link (miniaturas)<select id="eg_n" onchange="ENVcalc()"><option value="0">Nenhuma (link mais curto)</option><option value="6">Até 6</option><option value="12" selected>Até 12</option><option value="24">Até 24</option><option value="60">O máximo que couber</option></select></label></div>
 <div class="pn-sz" id="eg_sz">Calculando…</div>
 <div class="hx-sh"><button class="btn pn-wa" onclick="enviarGestor('share')">📲 Enviar pelo WhatsApp</button><button class="btn sec" onclick="enviarGestor('copiar')">📋 Copiar link</button><button class="btn sec" onclick="enviarGestor('abrir')">👁 Ver como o gestor</button></div>
 <div class="mut" style="font-size:11.5px;margin-top:8px">As fotos originais em alta continuam no 📤 Enviar relatório (.zip por e-mail). O link carrega os dados dentro dele mesmo: nada passa por servidor.</div>`);
 ENVcalc();
};
window.ENVcalc=async function(){
 const n=+hv('eg_n');ENV.n=n;const e=$('eg_sz');if(e)e.textContent='Calculando…';
 const r=await montarLink(n);ENV.url=r.url;ENV.r=r;
 if(e&&ENV.n===n)e.innerHTML=`Link com <b>${r.meta.obras.length}</b> obra(s), <b>${r.meta.lanc.length}</b> despesa(s), <b>${r.nFotos}</b> de ${r.nCand} foto(s) · tamanho <b>${Math.round(r.url.length/1000)} mil</b> caracteres${r.nFotos<Math.min(n,r.nCand)?' (as demais não couberam)':''}`;
};
function textoMsg(r){
 const M=model(),P=M.peia,L=M.list.filter(x=>!x.o._de),tot=L.reduce((s,x)=>s+x.o.orc,0);
 const av=tot?Math.round(L.reduce((s,x)=>s+x.c.avanco*x.o.orc,0)/tot):Math.round(L.reduce((s,x)=>s+x.c.avanco,0)/(L.length||1));
 const g=nomeGestor()?nomeGestor().split(' ')[0]+', ':'';
 return `📊 *Habitat · painel de ${fmt(S.hoje)}*\n${g}segue a posição das obras:\n`+
  (P.tot>0?`💰 Saldo do ${P.nome}: *${brl(P.saldo)}* de ${brl(P.tot)} (${pc(P.pctReal,1)} gasto)\n`:`💰 Gasto até hoje: *${brl(L.reduce((s,x)=>s+x.c.gasto,0))}*\n`)+
  `🏗️ ${L.length} obra(s) · avanço médio ${av}% · ${r.meta.lanc.length} despesa(s)\n\nToque para abrir o painel:\n${r.url}`+(envCfg().nome?`\n\n— ${envCfg().nome.trim()}`:'');
}
window.enviarGestor=async function(modo){
 const n=+hv('eg_n');if(!ENV.url||ENV.n!==n)await ENVcalc();
 const r=ENV.r,txt=textoMsg(r);
 if(modo==='abrir'){window.open(r.url,'_blank');return}
 if(modo==='copiar'){try{await navigator.clipboard.writeText(txt);toast('Mensagem com o link copiada. Cole no WhatsApp ou e-mail.')}catch(e){hxModal(`<h2>Copie a mensagem</h2><div class="pn-paste"><textarea rows="8" readonly onclick="this.select()">${esc(txt)}</textarea></div><div class="hx-act"><span class="tsp"></span><button class="btn" onclick="closeModal()">Ok</button></div>`)}return}
 if(navigator.share){try{await navigator.share({text:txt});closeModal();return}catch(e){if(e&&e.name==='AbortError')return}}
 if(txt.length<7000){location.href='https://wa.me/?text='+encodeURIComponent(txt);return}
 try{await navigator.clipboard.writeText(txt)}catch(e){}
 toast('Mensagem copiada: abra o WhatsApp e cole.');
};

/* ---------- gráficos ---------- */
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mLab=m=>{const k=+String(m).slice(5,7);return MES[k-1]||m};
function chLinha(P){
 const R=P.rows||[];if(R.length<2)return'';
 const W=340,H=190,m={l:44,r:12,t:14,b:24},iw=W-m.l-m.r,ih=H-m.t-m.b;
 const mx=Math.max(P.tot,...R.map(r=>r.cumPlan||0),...R.map(r=>r.cumReal||0))*1.05||1;
 const X=i=>m.l+i*iw/(R.length-1),Y=v=>m.t+ih-v/mx*ih;
 const pl=R.map((r,i)=>`${X(i).toFixed(1)},${Y(r.cumPlan).toFixed(1)}`).join(' ');
 const RR=R.map((r,i)=>[i,r.cumReal]).filter(z=>z[1]!=null);
 const rl=RR.map(([i,v])=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
 const ar=RR.length?`M${X(RR[0][0])},${Y(0)} L`+rl.split(' ').join(' L')+` L${X(RR[RR.length-1][0])},${Y(0)} Z`:'';
 const ticks=[0,.25,.5,.75,1].map(k=>mx/1.05*k);
 const lab=R.map((r,i)=>(R.length<=12||i%2===0)?`<text x="${X(i)}" y="${H-6}" text-anchor="middle" font-size="9" fill="#6b7785">${mLab(r.m)}</text>`:'').join('');
 const last=RR[RR.length-1];
 const hit=R.map((r,i)=>`<rect x="${X(i)-iw/(R.length-1)/2}" y="${m.t}" width="${iw/(R.length-1)}" height="${ih}" fill="transparent" data-i="${i}"/>`).join('');
 window._pnRows=R;
 return`<div class="pn-lg"><span><i style="background:var(--ac)"></i>Realizado</span><span><i style="background:repeating-linear-gradient(90deg,#8a94a6 0 4px,transparent 4px 7px)"></i>Planejado</span>${P.tot?`<span><i style="background:#d92d20;opacity:.6"></i>Teto ${esc(P.nome)}</span>`:''}</div>
 <div class="pn-ch" onpointermove="pnTip(event,this)" onpointerdown="pnTip(event,this)" onpointerleave="pnTipOff(this)"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Planejado e realizado acumulados">
 <defs><linearGradient id="pnA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6f8b" stop-opacity=".28"/><stop offset="1" stop-color="#1f6f8b" stop-opacity="0"/></linearGradient></defs>
 ${ticks.map(v=>`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e8ee"/><text x="${m.l-6}" y="${Y(v)+3}" text-anchor="end" font-size="9" fill="#6b7785">${brlK(v).replace('R$ ','')}</text>`).join('')}
 ${P.tot?`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(P.tot)}" y2="${Y(P.tot)}" stroke="#d92d20" stroke-opacity=".6" stroke-dasharray="2 3"/>`:''}
 <path d="${ar}" fill="url(#pnA)"/>
 <polyline points="${pl}" fill="none" stroke="#8a94a6" stroke-width="2" stroke-dasharray="4 3"/>
 <polyline points="${rl}" fill="none" stroke="#1f6f8b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
 ${last?`<circle cx="${X(last[0])}" cy="${Y(last[1])}" r="4.5" fill="#1f6f8b" stroke="#fff" stroke-width="2"/>`:''}
 <line id="pnX" x1="0" x2="0" y1="${m.t}" y2="${m.t+ih}" stroke="#1f2933" stroke-opacity="0"/>
 ${lab}${hit}</svg><div class="pn-tip"></div></div>`;
}
window.pnTip=function(e,box){
 const r=e.target.closest&&e.target.closest('rect[data-i]');const tip=box.querySelector('.pn-tip'),xl=box.querySelector('#pnX');if(!r){return}
 const d=_pnRows[+r.dataset.i],sv=box.querySelector('svg').getBoundingClientRect(),bx=box.getBoundingClientRect(),rr=r.getBoundingClientRect();
 const cx=rr.left+rr.width/2-bx.left;tip.style.left=Math.max(70,Math.min(bx.width-70,cx))+'px';tip.style.top=(rr.top-bx.top+8)+'px';
 tip.innerHTML=`<b>${mLab(d.m)} ${String(d.m).slice(0,4)}</b><br>Realizado: ${d.cumReal==null?'—':brl(d.cumReal)}<br>Planejado: ${brl(d.cumPlan)}`;tip.style.display='block';
 const vx=(+r.getAttribute('x'))+(+r.getAttribute('width'))/2;xl.setAttribute('x1',vx);xl.setAttribute('x2',vx);xl.setAttribute('stroke-opacity',.35);
};
window.pnTipOff=function(box){const t=box.querySelector('.pn-tip');if(t)t.style.display='none';const x=box.querySelector('#pnX');if(x)x.setAttribute('stroke-opacity',0)};
function donut(pct,cor){
 const r=60,C=2*Math.PI*r,p=Math.max(0,Math.min(100,pct||0));
 const col={g:'#4ade80',y:'#fbbf24',r:'#f87171',n:'#cbd5e1'}[cor]||'#7dd3fc';
 return`<svg class="pn-don" viewBox="0 0 150 150" role="img" aria-label="${pc(p,0)} do orçamento gasto"><circle class="tr" cx="75" cy="75" r="${r}" fill="none" stroke-width="14"/>
 <circle class="vl" cx="75" cy="75" r="${r}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C*(1-p/100)}" transform="rotate(-90 75 75)"/>
 <text x="75" y="72" text-anchor="middle" font-size="28" font-weight="800">${pc(pct,0)}</text><text x="75" y="92" text-anchor="middle" font-size="11" opacity=".75">gasto</text></svg>`;
}
const corCons=c=>c.consumo>100?'r':c.consumo>c.avanco+15&&c.avanco<100?'y':'g';
const nomeCor={g:'No trilho',y:'Atenção',r:'Em risco',n:'—'};

/* ---------- a tela ---------- */
function vPainel(){
 const rec=LS.get('hab_recv',{}),ult=Object.values(rec).sort((a,b)=>a.em<b.em?1:-1)[0];
 const recebido=OBRAS.some(o=>o._de);
 const acts=`<div class="pn-acts">${recebido&&!isStandalone()&&isMob()?'<button class="btn" onclick="salvarNoApp()">📋 Salvar no meu app</button>':''}${isStandalone()||!isMob()?'<button class="btn sec" onclick="colarPainel()">📋 Colar painel recebido</button>':''}${OBRAS.some(o=>!o._de)?`<button class="btn sec" onclick="abrirEnviarGestor()">📲 ${esc(rotEnviarGestor())}</button>`:''}${OBRAS.length?'<button class="btn sec" onclick="gerarPptx()">⬇ PowerPoint</button><button class="btn sec" onclick="escolherLogoApresentacao()" title="Imagem do logo para as apresentações (fica só neste aparelho)">🖼 Logo</button>':''}${OBRAS.length?'<button class="btn sec" onclick="go(\'prog\')">🔎 Painel completo</button>':''}</div>`;
 if(!OBRAS.length)return`<div class="pn"><div class="card pn-empty"><i>📊</i><h2>Informações consolidadas</h2><p class="mut">Aqui aparece o painel das obras: saldo do PEA, gastos, avanço e fotos.<br>Quem registra as obras toca em <b>📲 Enviar ao gestor</b> e manda o link. É só tocar no link.</p><div class="pn-acts" style="justify-content:center"><button class="btn" onclick="colarPainel()">📋 Colar painel recebido</button><button class="btn sec" onclick="formObra()">➕ Cadastrar uma obra</button><button class="btn sec" onclick="verDemo();setTimeout(()=>go('painel'),50)">🧪 Ver demonstração</button></div></div></div>`;
 const M=model(),P=M.peia,L=M.list,orcT=L.reduce((s,x)=>s+x.o.orc,0),gT=L.reduce((s,x)=>s+x.c.gasto,0);
 const av=orcT?Math.round(L.reduce((s,x)=>s+x.c.avanco*x.o.orc,0)/orcT):Math.round(L.reduce((s,x)=>s+x.c.avanco,0)/(L.length||1));
 const andam=L.filter(x=>x.c.status==='Em andamento').length,conc=L.filter(x=>x.c.status==='Concluída').length;
 const lanc=LANC.filter(l=>OBRAS.some(o=>o.id===l.obra)).slice().sort((a,b)=>(b.data||'')>(a.data||'')?1:-1);
 const ultD=lanc[0]&&lanc[0].data;
 const temPea=P.tot>0,pct=temPea?P.pctReal:(orcT?gT/orcT*100:0),saldo=temPea?P.saldo:orcT-gT,base=temPea?P.tot:orcT;
 const src=ult&&recebido?`<div class="pn-src">📲 Enviado por ${esc(ult.de||'remetente')} · ${new Date(ult.em).toLocaleDateString('pt-BR')} às ${new Date(ult.em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</div>`:`<div class="pn-src">📱 Dados deste aparelho · posição em ${fmt(S.hoje)}</div>`;
 let h=`<div class="pn"><div class="pn-h"><div><h1>Informações consolidadas</h1>${src}</div>${acts}</div>`;
 if(S.peaConf)h+=`<div class="pn-warn">💰 ${esc(S.peaConf.de||'O remetente')} informou o orçamento ${esc(S.peaConf.prog.nome||'PEA')} de <b>${brl(S.peaConf.prog.total)}</b>; neste aparelho está <b>${brl(PROG.total)}</b>. <div class="pn-acts" style="margin-top:8px"><button class="btn sm" onclick="usarPeaRecebido()">Usar o de ${esc(S.peaConf.de||'remetente')}</button><button class="btn sec sm" onclick="ignorarPeaRecebido()">Manter o meu</button></div></div>`;
 h+=`<div class="pn-hero">${donut(pct,temPea?P.cor:corCons({consumo:pct,avanco:av}))}<div style="min-width:0;width:100%">
  <div class="pn-k">${temPea?'Saldo real do '+esc(P.nome):'Saldo das obras'}</div><div class="pn-big ${saldo<0?'neg':''}">${brl(saldo)}</div>
  <span class="pn-st">${temPea?(P.cor==='r'?'🔴':P.cor==='y'?'🟡':'🟢')+' '+nomeCor[P.cor]:'ℹ️ Orçamento PEA não informado: saldo pelo orçamento das obras'}</span>
  <div class="pn-row"><div><span>${temPea?'Orçamento '+esc(P.nome):'Orçamento das obras'}</span><b>${brlK(base)}</b></div><div><span>Gasto até hoje</span><b>${brlK(temPea?P.real:gT)}</b></div><div><span>${temPea?'Projeção':'Obras'}</span><b>${temPea?brlK(P.proj):L.length}</b></div></div></div></div>`;
 h+=`<div class="pn-tiles"><div class="pn-tile"><span>Obras</span><b>${L.length}</b><small>${andam} em andamento · ${conc} concluída(s)</small></div>
  <div class="pn-tile"><span>Avanço físico médio</span><b>${av}%</b><small>ponderado pelo orçamento</small></div>
  <div class="pn-tile"><span>Despesas lançadas</span><b>${lanc.length}</b><small>${ultD?'última em '+fmt(ultD):'nenhuma ainda'}</small></div>
  <div class="pn-tile"><span>Fotos</span><b>${FOT.filter(f=>OBRAS.some(o=>o.id===f.obra)).length}</b><small>${recebido&&ult&&ult.nf?ult.nf+' no aparelho de '+esc(ult.de||'origem'):'com GPS e anotação'}</small></div></div>`;
 if(temPea&&P.rows&&P.rows.length>1)h+=`<div class="card"><h3>Planejado × realizado (acumulado)</h3><span class="hint">quanto do ${esc(P.nome)} já foi gasto, mês a mês · toque no gráfico para ver os valores</span>${chLinha(P)}</div>`;
 const Lall=L.slice().sort((a,b)=>b.o.orc-a.o.orc),Lg=S.pnAll?Lall:Lall.slice(0,6),mais=Lall.length>6?`<button class="btn sec sm" style="width:100%;margin-top:6px" onclick="S.pnAll=!S.pnAll;renderKeep()">${S.pnAll?'Mostrar só as 6 maiores':'Ver todas as '+Lall.length+' obras'}</button>`:'';
 const barG=Lg.map(x=>{const c=x.c,o=x.o,k=corCons(c),w=o.orc?Math.min(100,c.gasto/o.orc*100):0;return`<div class="pn-bar" onclick="go('ficha','${o.id}')" style="cursor:pointer"><div class="pn-bl"><b>${esc(o.id)} · ${esc(o.nome)}</b><span>${brlK(c.gasto)} de ${brlK(o.orc)}</span></div><div class="pn-tk"><div class="pn-fl ${k}" style="width:${w}%"></div></div><div class="pn-bl" style="margin-top:3px"><span>${pc(c.consumo,0)} do orçamento<span class="pn-tag ${k}">${k==='r'?'Estourou':k==='y'?'Gasto à frente do avanço':'Ok'}</span></span><span>saldo ${brlK(c.saldo)}</span></div></div>`}).join('');
 const barA=Lg.map(x=>{const c=x.c,o=x.o,k=c.cor||'n';return`<div class="pn-bar" onclick="go('ficha','${o.id}')" style="cursor:pointer"><div class="pn-bl"><b>${esc(o.id)} · ${esc(o.nome)}</b><span>${c.avanco}%${c.status==='Em andamento'?' · esperado '+c.esperado+'%':''}</span></div><div class="pn-tk"><div class="pn-fl ${k}" style="width:${Math.min(100,c.avanco)}%"></div>${c.status==='Em andamento'?`<div class="pn-mk" style="left:calc(${Math.min(100,c.esperado)}% - 1px)" title="esperado hoje"></div>`:''}</div><div class="pn-bl" style="margin-top:3px"><span>${esc(c.status)}<span class="pn-tag ${k}">${nomeCor[k]||'—'}</span></span><span>prazo ${fmt(o.fim)}</span></div></div>`}).join('');
 h+=`<div class="pn-g2"><div class="card"><h3>Gasto × orçamento por obra</h3><span class="hint">barra = quanto do orçamento da obra já foi gasto · toque para abrir a obra</span>${barG}${mais}</div>
  <div class="card"><h3>Avanço físico</h3><span class="hint">barra = avanço real · traço preto = onde deveria estar hoje</span>${barA}${mais}</div></div>`;
 const grp=new Map();lanc.forEach(l=>grp.set(l.grupo||'Outros',(grp.get(l.grupo||'Outros')||0)+Number(l.valor||0)));
 const G=[...grp.entries()].sort((a,b)=>b[1]-a[1]),gm=G.length?G[0][1]:1,gs=G.reduce((s,z)=>s+z[1],0);
 const ult6=lanc.slice(0,6).map(l=>`<li><span class="d">${fmtS?fmtS(l.data):fmt(l.data)}</span><span class="t"><b>${esc(l.forn||l.item||'Despesa')}</b><span>${ehMed(l)?'📏 Medição':'🧾 Nota'} · ${esc(l.obra)} · ${esc(l.grupo||'')}${l.item&&l.forn?' · '+esc(l.item):''}</span></span><span class="v">${brl(l.valor)}</span></li>`).join('');
 h+=`<div class="pn-g2"><div class="card"><h3>Para onde foi o dinheiro</h3><span class="hint">gastos por grupo · ${brl(gs)} no total</span>${somaTipos(lanc)}${G.length?G.map(([k,v])=>`<div class="pn-bar"><div class="pn-bl"><b>${esc(k)}</b><span>${brl(v)} · ${pc(gs?v/gs*100:0,0)}</span></div><div class="pn-tk"><div class="pn-fl a" style="width:${v/gm*100}%"></div></div></div>`).join(''):'<div class="empty">Nenhuma despesa ainda.</div>'}</div>
  <div class="card"><h3>Últimas despesas</h3><span class="hint">cada nota ou medição abate do saldo na hora</span>${ult6?`<ul class="pn-ls">${ult6}</ul>`:'<div class="empty">Nenhuma despesa ainda.</div>'}</div></div>`;
 const fts=FOT.filter(f=>OBRAS.some(o=>o.id===f.obra)&&f.src).sort((a,b)=>(b.data+(b.hora||''))>(a.data+(a.hora||''))?1:-1).slice(0,12);
 if(fts.length)h+=`<div class="card"><h3>Fotos recentes</h3><span class="hint">${recebido?'miniaturas enviadas no link · as originais vão no .zip por e-mail':'toque para ampliar'}</span><div class="pn-ph">${fts.map(f=>`<button onclick="openPhoto('${f.id}')"><img src="${f.tsrc||f.src}" alt="${esc(f.obra)}" loading="lazy"><em>${esc(f.obra)} · ${fmtS?fmtS(f.data):fmt(f.data)}</em></button>`).join('')}</div></div>`;
 return h+'</div>';
}

/* ---------- encaixe no app ---------- */
VIEWS.unshift(['painel','📊','Consolidado']);
const _viewHtml=viewHtml;
window.viewHtml=function(){if(!S.boot&&S.view==='painel')return vPainel();return _viewHtml()};
const _render=render;
window.render=function(full){_render(full);if(S.view==='painel')requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll('.pn-don circle.vl').forEach(c=>c.style.strokeDashoffset=c.dataset.off)))};
const _chrome=chrome;
window.chrome=function(){
 _chrome();const bar=$('demobar');if(!bar||S.mode==='demo')return;
 if(OBRAS.length&&OBRAS.every(o=>o._de)){const r=Object.values(LS.get('hab_recv',{})).sort((a,b)=>a.em<b.em?1:-1)[0];bar.innerHTML=bar.innerHTML.replace(/📱 <b>Dados neste aparelho<\/b>/,'📲 <b>Painel recebido'+(r&&r.de?' de '+esc(r.de):'')+'</b>')}
 const ln=[];
 if(OBRAS.length)ln.push(`<a onclick="go('painel')" style="cursor:pointer;text-decoration:underline">📊 Consolidado</a>`);
 if(OBRAS.some(o=>!o._de))ln.push(`<a onclick="abrirEnviarGestor()" style="cursor:pointer;text-decoration:underline">📲 ${esc(rotEnviarGestor())}</a>`);
 if(isStandalone())ln.push(`<a onclick="colarPainel()" style="cursor:pointer;text-decoration:underline">📋 Colar painel recebido</a>`);
 if(ln.length)bar.insertAdjacentHTML('beforeend',' · '+ln.join(' · '));
};
const _acoes=acoesFicha;
window.acoesFicha=function(o){return _acoes(o).replace('</div>',`<button class="btn sec" onclick="abrirEnviarGestor()">📲 ${esc(rotEnviarGestor())}</button><button class="btn sec" onclick="go('painel')">📊 Consolidado</button></div>`)};
const _vVazio=vVazio;
window.vVazio=function(){return _vVazio().replace('<button class="hx-big" onclick="verDemo()">',`<button class="hx-big" onclick="colarPainel()"><i>📲</i><b>Recebi um painel</b><span>Sou gestor: cole o link que chegou pelo WhatsApp (ou só toque no link).</span></button><button class="hx-big" onclick="verDemo()">`)};
})();
