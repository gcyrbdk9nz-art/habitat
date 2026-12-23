/* ===================================================================
   Habitat — atualização automática do gestor.
   Max liga uma vez e manda UM link fixo ao gestor. Depois disso, cada
   coisa que o Max salva sobe sozinha (criptografada) e o gestor só abre
   o app ou o link: o painel já aparece atualizado, sem tocar em nada.
   Servidor: servidor/habitat-sync-worker.js (Cloudflare, gratuito).
   A chave fica só no link (depois do #); o servidor guarda dados cifrados.
   =================================================================== */
(function(){
const K=window.HABPK;if(!K)return;
const {LS,b64u}=K;
const SRV=()=>(LS.get('hab_sync_url','')||window.HAB_SYNC_URL||'').replace(/\/+$/,'');
const rnd=n=>b64u.enc(crypto.getRandomValues(new Uint8Array(n)));
const sala=()=>LS.get('hab_sala',null);            // remetente: {id,key,tok,ult,erro}
const salas=()=>LS.get('hab_salas',[]);            // gestor: [{id,key}]
const linkFixo=s=>K.baseUrl()+'#s='+s.id+'.'+s.key;

async function chave(k,uso){return crypto.subtle.importKey('raw',b64u.dec(k),'AES-GCM',false,[uso])}
async function cifrar(bin,k){const iv=crypto.getRandomValues(new Uint8Array(12));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await chave(k,'encrypt'),bin));const o=new Uint8Array(12+c.length);o.set(iv);o.set(c,12);return o}
async function decifrar(u,k){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},await chave(k,'decrypt'),u.subarray(12)))}

/* ---------- remetente: sobe sozinho a cada alteração ---------- */
let tSub=null,subindo=false,pend=false;
async function subir(){
 const s=sala();if(!s||!SRV()||S.mode==='demo'&&!LS.get('hab_sync_demo',false))return;
 if(!OBRAS.some(o=>!o._de))return;
 if(subindo){pend=true;return}subindo=true;
 try{
  const r=await K.montarLink(40,4e6);
  const body=await cifrar(r.bin,s.key);
  const res=await fetch(SRV()+'/s/'+s.id,{method:'PUT',headers:{'X-Hab-Token':s.tok,'Content-Type':'application/octet-stream'},body});
  if(!res.ok)throw new Error('servidor respondeu '+res.status);
  LS.set('hab_sala',Object.assign(sala()||s,{ult:new Date().toISOString(),erro:'',nf:r.nFotos}));
 }catch(e){LS.set('hab_sala',Object.assign(sala()||s,{erro:String(e&&e.message||e)}))}
 finally{subindo=false;atualizaStatus();if(pend){pend=false;agendar(3000)}}
}
function agendar(ms){if(!sala()||!SRV())return;clearTimeout(tSub);tSub=setTimeout(()=>{if(navigator.onLine!==false)subir()},ms==null?8000:ms)}
window.addEventListener('online',()=>agendar(1500));
const _persist=persist;
window.persist=async function(force){const r=await _persist(force);if(sala()&&!S._aplicandoSync)agendar();return r};
window.habSubirAgora=subir;

function statusTxt(){
 const s=sala();if(!s)return'';
 if(s.erro)return`⚠️ Não enviou: ${esc(s.erro)}. Tenta de novo sozinho quando houver internet.`;
 return s.ult?`✅ Última atualização enviada em ${new Date(s.ult).toLocaleDateString('pt-BR')} às ${new Date(s.ult).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'Enviando a primeira atualização…';
}
function atualizaStatus(){const e=document.getElementById('sy_st');if(e)e.innerHTML=statusTxt()}

window.ligarAuto=async function(){
 if(!SRV()){toast('Servidor de atualização ainda não configurado.');return}
 if(!sala())LS.set('hab_sala',{id:rnd(16),key:rnd(32),tok:rnd(24)});
 renderAutoBox();await subir();renderAutoBox();
 mandarLinkFixo();
};
window.desligarAuto=function(){if(!confirm('Desligar a atualização automática? O gestor continua vendo a última versão enviada.'))return;LS.set('hab_sala',null);renderAutoBox()};
window.mandarLinkFixo=async function(){
 const s=sala();if(!s)return;const c=envCfg(),g=(c.gestor||'').trim().split(' ')[0];
 const txt=`📊 *Habitat · painel das obras*\n${g?g+', ':''}este é o seu link do painel. Ele se atualiza sozinho: é só abrir quando quiser ver saldo do PEA, gastos, avanço e fotos.\n\n${linkFixo(s)}\n\nDica: no iPhone, toque em Compartilhar > Adicionar à Tela de Início para virar um ícone.`+(c.nome?`\n\n— ${c.nome.trim()}`:'');
 if(navigator.share){try{await navigator.share({text:txt});return}catch(e){if(e&&e.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(txt);toast('Mensagem com o link fixo copiada. Cole no WhatsApp.')}catch(e){location.href='https://wa.me/?text='+encodeURIComponent(txt)}
};
function autoBox(){
 if(!SRV())return'';
 const s=sala();
 return`<div class="sy-box" id="sy_box"><b>🔄 Atualização automática</b>${s?' <span class="sy-on">ligada</span>':''}
 <p class="mut" style="margin:4px 0 8px">${s?'O gestor recebeu um link fixo. Tudo o que você salvar chega sozinho no painel dele, sem mandar nada de novo.':'Mande o link <b>uma vez só</b>. Depois disso, tudo o que você salvar aparece sozinho no painel do gestor.'}</p>
 ${s?`<div class="mut" id="sy_st" style="margin-bottom:8px">${statusTxt()}</div><div class="hx-sh"><button class="btn pn-wa" onclick="mandarLinkFixo()">📲 Mandar o link fixo de novo</button><button class="btn sec" onclick="habSubirAgora()">⟳ Enviar agora</button><button class="btn sec" onclick="desligarAuto()">Desligar</button></div>`
 :`<div class="hx-sh"><button class="btn pn-wa" onclick="ligarAuto()">🔄 Ligar e mandar o link fixo</button></div>`}
 <div class="mut" style="font-size:11px;margin-top:6px">Os dados sobem criptografados; só quem tem o link consegue abrir.</div></div>
 ${s?'':'<div class="sy-ou">ou mande uma vez só, como antes:</div>'}`;
}
function renderAutoBox(){const e=document.getElementById('sy_box');if(e){const w=document.createElement('div');w.innerHTML=autoBox();e.replaceWith(...w.childNodes)}}
const _abrir=abrirEnviarGestor;
window.abrirEnviarGestor=function(){_abrir();const p=document.querySelector('.hx-mb > p.mut');if(p&&SRV())p.insertAdjacentHTML('afterend',autoBox())};

/* ---------- gestor: busca sozinho ao abrir ---------- */
let buscando=false;
async function buscar(silencioso){
 const L=salas();if(!L.length||!SRV()||buscando)return 0;buscando=true;let n=0;
 try{for(const s of L){
  try{
   const r=await fetch(SRV()+'/s/'+s.id,{cache:'no-store'});if(!r.ok)continue;
   const bin=await decifrar(new Uint8Array(await r.arrayBuffer()),s.key);
   const pk=await K.lerBin(bin);if(!pk)continue;
   const rec=LS.get('hab_recv',{}),ant=rec[pk.dev];if(silencioso&&ant&&ant.em>=pk.em)continue;
   S._aplicandoSync=true;try{await K.aplicarPacote(pk,'auto',silencioso)}finally{S._aplicandoSync=false}
   rec[pk.dev]=Object.assign(LS.get('hab_recv',{})[pk.dev]||{},{auto:1});LS.set('hab_recv',rec);n++;
  }catch(e){}
 }}finally{buscando=false}
 LS.set('hab_sync_vis',new Date().toISOString());
 return n;
}
window.habBuscarAgora=async function(){const n=await buscar(false);if(!n)toast('Painel já está em dia.')};
function addSala(id,key){const L=salas().filter(s=>s.id!==id);L.push({id,key});LS.set('hab_salas',L)}
async function checarSala(h){
 const m=String(h||'').match(/#s=([A-Za-z0-9_-]{16,64})\.([A-Za-z0-9_-]{40,50})/);if(!m)return false;
 if(sala()&&sala().id===m[1]){S.view='painel';render(true);toast('Este é o seu próprio link fixo.');return true}
 addSala(m[1],m[2]);S.ultLink='#s='+m[1]+'.'+m[2];
 try{history.replaceState(null,'',location.pathname)}catch(e){}
 const n=await buscar(false);
 if(!n){S.view='painel';render(true);toast(SRV()?'Link salvo. O painel aparece assim que o remetente enviar a primeira atualização.':'Servidor de atualização não configurado.')}
 return true;
}
window.addEventListener('message',e=>{if(e.data&&e.data.habLink&&/#s=/.test(e.data.habLink))checarSala(e.data.habLink)});
const _restore=restore;
window.restore=async function(){
 await _restore();
 if(/#s=/.test(location.hash)){await checarSala(location.hash);return}
 if(salas().length)await buscar(true);
};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&salas().length)buscar(true)});
setInterval(()=>{if(document.visibilityState==='visible'&&salas().length)buscar(true)},5*60*1000);

/* colar no app instalado aceita também o link fixo */
const _imp=importarColado;
window.importarColado=async function(){const t=hv('pn_cola');if(/#s=/.test(t)){closeModal();await checarSala(t);return}return _imp()};
const _colarArea=colarDaArea;
window.colarDaArea=async function(){try{const t=await navigator.clipboard.readText();$('pn_cola').value=t;if(/#[ps]=/.test(t))importarColado()}catch(e){toast('Toque e segure no campo e escolha Colar.')}};

/* selo no painel */
const _render=render;
window.render=function(full){
 _render(full);
 if(S.view==='painel'&&salas().length){const src=document.querySelector('.pn-src');if(src&&!src.dataset.sy){src.dataset.sy=1;src.insertAdjacentHTML('afterend',` <button class="btn sec sm sy-ref" onclick="habBuscarAgora()" title="Buscar agora">🔄 Atualiza sozinho</button>`)}}
};

const st=document.createElement('style');st.textContent=`.sy-box{border:1px solid #bfe5cc;background:#f1fbf4;border-radius:14px;padding:12px;margin:8px 0 10px}.sy-on{background:#1a9a52;color:#fff;border-radius:10px;padding:1px 8px;font-size:11px;font-weight:700;margin-left:4px}.sy-ou{font-size:12px;color:var(--mut);margin:6px 0 2px;font-weight:600}.sy-ref{margin:6px 0 0 6px;font-size:12px}`;document.head.appendChild(st);
})();
