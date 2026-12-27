/* ===================================================================
   Habitat — visão só do gestor.
   Quem só recebe o painel (todas as obras vieram pelo link do Max) vê uma
   tela limpa: sem busca, menus nem faixas; saldo do PEA no topo; gráficos
   e letras grandes; toque no gráfico abre em tela cheia; toque na obra
   abre o resumo dela. Quem registra (Max) continua com o app completo.
   =================================================================== */
(function(){
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}}};
window.isGestor=()=>!S.boot&&OBRAS.length>0&&OBRAS.every(o=>o._de)&&!S.gestorOff;
const W=()=>Math.max(300,Math.min(innerWidth,760)-2*14-2*16); // largura útil do card, em px reais
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mLab=m=>MES[+String(m).slice(5,7)-1]||m;
const kk=v=>brlK(v).replace('R$ ','');
const corCons=c=>c.consumo>100?'r':c.consumo>c.avanco+15&&c.avanco<100?'y':'g';
const NC={g:'No trilho',y:'Atenção',r:'Em risco',n:'Não iniciada'};
const IC={g:'🟢',y:'🟡',r:'🔴',n:'⚪'};

const css=`
body.hg #rail,body.hg #top,body.hg #demobar,body.hg #critbar{display:none!important}
body.hg #content{padding:0!important;background:#eef2f6}
.gv{max-width:760px;margin:0 auto;padding:calc(10px + env(safe-area-inset-top)) 14px calc(28px + env(safe-area-inset-bottom));font-size:15px;color:#1f2933}
.gv-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.gv-top .gv-logo{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#2b6f88,#141c24);color:#fff;display:grid;place-items:center;font-weight:800;font-size:18px;flex:none}
.gv-top b{display:block;font-size:17px;letter-spacing:-.2px}.gv-top small{display:block;color:#5b6775;font-size:13px}
.gv-top .gv-sp{flex:1}
.gv-mn{border:0;background:#fff;border-radius:12px;width:42px;height:42px;font-size:20px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.gv-hero{border-radius:22px;padding:20px 18px 18px;color:#fff;background:radial-gradient(130% 150% at 0% 0%,#2f7a95 0%,#1d3b4c 50%,#121a22 100%);box-shadow:0 14px 34px rgba(20,40,60,.3);margin-bottom:14px}
.gv-hero .gv-lbl{font-size:13px;letter-spacing:.8px;text-transform:uppercase;opacity:.8}
.gv-hero .gv-val{font-size:44px;font-weight:800;letter-spacing:-1.4px;line-height:1.05;margin:4px 0 12px}
.gv-hero .gv-val.neg{color:#ffb4ab}
.gv-pb{height:14px;border-radius:8px;background:rgba(255,255,255,.16);overflow:hidden}
.gv-pb i{display:block;height:100%;border-radius:8px;animation:gvG 1s cubic-bezier(.2,.8,.2,1) both;transform-origin:left}
.gv-pl{display:flex;justify-content:space-between;font-size:14px;margin-top:8px;opacity:.92}
.gv-chip{display:inline-flex;gap:6px;align-items:center;font-size:13.5px;font-weight:700;border-radius:20px;padding:4px 11px;background:rgba(255,255,255,.14);margin-top:12px}
.gv-k3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
.gv-k3 div{background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:10px}
.gv-k3 span{display:block;font-size:12px;opacity:.75}.gv-k3 b{font-size:22px;letter-spacing:-.4px}
.gv-c{background:#fff;border-radius:20px;box-shadow:0 2px 10px rgba(20,30,45,.06);padding:16px;margin-bottom:14px}
.gv-c h2{margin:0;font-size:19px;letter-spacing:-.3px}.gv-c .hn{color:#5b6775;font-size:13.5px;margin:3px 0 12px}
.gv-lgd{display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;color:#3d4853;margin-bottom:6px}
.gv-lgd i{display:inline-block;width:18px;height:4px;border-radius:2px;vertical-align:middle;margin-right:6px}
.gv-ch{position:relative;cursor:zoom-in}.gv-ch svg{display:block;width:100%;height:auto}
.gv-exp{border:0;font-size:12.5px;color:#1f6f8b;font-weight:700;background:#e8f1f5;border-radius:10px;padding:3px 9px}
.gv-ob{padding:12px 0;border-bottom:1px solid #e8edf2;cursor:pointer}.gv-ob:last-of-type{border-bottom:0}
.gv-on{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.gv-on b{font-size:15.5px;line-height:1.3}.gv-on em{font-style:normal;font-size:12.5px;font-weight:700;border-radius:10px;padding:2px 9px;white-space:nowrap}
.gv-on em.g{background:#e3f4ea;color:#14632f}.gv-on em.y{background:#fdf3d7;color:#7a5600}.gv-on em.r{background:#fde4e1;color:#9b1c13}.gv-on em.n{background:#eef0f3;color:#4b5563}
.gv-br{display:grid;grid-template-columns:62px 1fr 62px;gap:8px;align-items:center;margin-top:8px;font-size:13.5px}
.gv-br span{color:#5b6775}.gv-br strong{text-align:right;font-size:14.5px}
.gv-tk{position:relative;height:14px;border-radius:8px;background:#edf1f5}
.gv-tk i{position:absolute;left:0;top:0;bottom:0;border-radius:8px;animation:gvG .9s cubic-bezier(.2,.8,.2,1) both;transform-origin:left}
.gv-tk u{position:absolute;top:-4px;bottom:-4px;width:3px;border-radius:2px;background:#1f2933;box-shadow:0 0 0 2px #fff}
.g{--c:#1a9a52}.y{--c:#d99a00}.r{--c:#d92d20}.n{--c:#8a94a6}.a{--c:#1f6f8b}
.gv-tk i,.gv-pb i{background:var(--c)}
.gv-more{width:100%;margin-top:10px;border:1px solid #cfd6de;background:#fff;border-radius:12px;padding:11px;font:inherit;font-size:14.5px;font-weight:600}
.gv-gr{margin-bottom:12px}.gv-gr:last-child{margin-bottom:0}
.gv-gr .gv-t{display:flex;justify-content:space-between;font-size:14.5px;margin-bottom:5px}.gv-gr .gv-t span{color:#5b6775}
.gv-ph{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.gv-ph button{position:relative;padding:0;border:0;border-radius:12px;overflow:hidden;aspect-ratio:1;background:#e9edf2}
.gv-ph img{width:100%;height:100%;object-fit:cover;display:block}
.gv-ph em{position:absolute;left:5px;bottom:5px;background:rgba(0,0,0,.6);color:#fff;font-style:normal;font-size:11.5px;border-radius:7px;padding:1px 6px}
.gv-ft{text-align:center;margin-top:8px}.gv-ft a{color:#1f6f8b;font-size:14px;text-decoration:underline;cursor:pointer}
.gv-fs{position:fixed;inset:0;z-index:95;background:#0f161d;color:#fff;display:flex;flex-direction:column;padding:calc(12px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom))}
.gv-fs h3{margin:0;font-size:18px}.gv-fs .gv-x{position:absolute;right:12px;top:calc(10px + env(safe-area-inset-top));width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:22px}
.gv-fs .gv-bd{flex:1;min-height:0;overflow:auto;margin-top:10px}
.gv-fs svg{display:block;width:100%;height:auto;background:#fff;border-radius:16px}
.gv-fs table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14.5px;background:transparent}.gv-fs tr,.gv-fs td,.gv-fs th,.gv-fs tbody,.gv-fs thead{background:transparent!important;color:#e6edf3}
.gv-fs td,.gv-fs th{padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.12);text-align:right}.gv-fs th{color:#9fb0bf;font-weight:600}.gv-fs td:first-child,.gv-fs th:first-child{text-align:left}
.gv-fs .gv-cur td{background:rgba(125,211,252,.16)!important;font-weight:700}
.gv-sh{position:fixed;inset:0;z-index:94;background:rgba(12,18,24,.55);display:flex;align-items:flex-end}
.gv-sh .gv-pn{background:#fff;width:100%;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));animation:gvUp .25s ease-out}
.gv-sh .gv-gb{width:44px;height:5px;border-radius:3px;background:#d3d9e0;margin:0 auto 12px}
.gv-k2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}
.gv-k2 div{background:#f3f6f9;border-radius:14px;padding:10px 12px}.gv-k2 span{display:block;font-size:12.5px;color:#5b6775}.gv-k2 b{font-size:19px}
.gv-ls{list-style:none;padding:0;margin:6px 0 0}.gv-ls li{display:flex;gap:10px;padding:9px 0;border-bottom:1px solid #edf1f5;font-size:14.5px}.gv-ls li span:first-child{color:#5b6775;min-width:46px}.gv-ls li b{margin-left:auto;white-space:nowrap}
.gv-menu{position:fixed;inset:0;z-index:96}.gv-menu .gv-m{position:absolute;right:14px;top:calc(58px + env(safe-area-inset-top));background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.25);padding:6px;min-width:230px}
.gv-menu button{display:block;width:100%;text-align:left;border:0;background:none;font:inherit;font-size:15.5px;padding:12px 12px;border-radius:10px}.gv-menu button:active{background:#eef2f6}
@keyframes gvG{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes gvUp{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
@media(prefers-reduced-motion:reduce){.gv-pb i,.gv-tk i,.gv-sh .gv-pn{animation:none}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* ---------- gráfico de linha (texto em px reais) ---------- */
function linha(P,w,h,fs,escuro){
 const R=P.rows||[];if(R.length<2)return'';
 const m={l:fs*4.6,r:fs*1.2,t:fs*1.6,b:fs*2.2},iw=w-m.l-m.r,ih=h-m.t-m.b;
 const mx=Math.max(P.tot,...R.map(r=>r.cumPlan||0),...R.map(r=>r.cumReal||0))*1.06||1;
 const X=i=>m.l+i*iw/(R.length-1),Y=v=>m.t+ih-v/mx*ih;
 const RR=R.map((r,i)=>[i,r.cumReal]).filter(z=>z[1]!=null),last=RR[RR.length-1];
 const pl=R.map((r,i)=>`${X(i).toFixed(1)},${Y(r.cumPlan).toFixed(1)}`).join(' ');
 const rl=RR.map(([i,v])=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
 const ar=RR.length>1?`M${X(RR[0][0])},${Y(0)} L${rl.split(' ').join(' L')} L${X(last[0])},${Y(0)} Z`:'';
 const gr=[0,.5,1].map(k=>mx/1.06*k);const tx='#5b6775';
 const passo=Math.ceil(R.length/Math.max(4,Math.floor(iw/(fs*3.2))));
 return`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Gasto acumulado: planejado e realizado">
 <defs><linearGradient id="gvA${w}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6f8b" stop-opacity=".30"/><stop offset="1" stop-color="#1f6f8b" stop-opacity="0"/></linearGradient></defs>
 ${gr.map(v=>`<line x1="${m.l}" x2="${w-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6ebf0"/><text x="${m.l-6}" y="${Y(v)+fs*.35}" text-anchor="end" font-size="${fs}" fill="${tx}">${kk(v)}</text>`).join('')}
 ${P.tot?`<line x1="${m.l}" x2="${w-m.r}" y1="${Y(P.tot)}" y2="${Y(P.tot)}" stroke="#d92d20" stroke-width="1.5" stroke-dasharray="3 4" opacity=".75"/><text x="${w-m.r}" y="${Y(P.tot)-6}" text-anchor="end" font-size="${fs*.92}" fill="#b42318" font-weight="700">Teto ${esc(P.nome)} ${kk(P.tot)}</text>`:''}
 ${ar?`<path d="${ar}" fill="url(#gvA${w})"/>`:''}
 <polyline points="${pl}" fill="none" stroke="#8a94a6" stroke-width="2.5" stroke-dasharray="6 5"/>
 <polyline points="${rl}" fill="none" stroke="#1f6f8b" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
 ${last?`<circle cx="${X(last[0])}" cy="${Y(last[1])}" r="6" fill="#1f6f8b" stroke="#fff" stroke-width="2.5"/>
 <text x="${Math.min(X(last[0]),w-m.r-fs*3)}" y="${Y(last[1])-fs*.9}" text-anchor="middle" font-size="${fs*1.05}" font-weight="800" fill="#1f2933">${kk(last[1])}</text>`:''}
 ${R.map((r,i)=>i%passo===0||i===R.length-1?`<text x="${X(i)}" y="${h-fs*.6}" text-anchor="middle" font-size="${fs}" fill="${tx}">${mLab(r.m)}</text>`:'').join('')}
 </svg>`;
}
const legenda=P=>`<div class="gv-lgd"><span><i style="background:#1f6f8b"></i>Gasto real</span><span><i style="background:repeating-linear-gradient(90deg,#8a94a6 0 5px,transparent 5px 9px)"></i>Planejado</span></div>`;

window.gvTelaCheia=function(){
 const P=model().peia,R=P.rows||[],w=Math.min(innerWidth-28,900),h=Math.max(300,Math.min(innerHeight*.55,w*.75));
 const hm=String(S.hoje).slice(0,7);
 $('modal').innerHTML=`<div class="gv-fs"><h3>Gasto mês a mês · ${esc(P.nome)}</h3><button class="gv-x" onclick="closeModal()" aria-label="Fechar">✕</button><div class="gv-bd">
 ${legenda(P).replace('gv-lgd','gv-lgd" style="color:#dbe4ec')}${linha(P,w,h,15)}
 <table><thead><tr><th>Mês</th><th>Planejado</th><th>Gasto real</th><th>No mês</th></tr></thead><tbody>${R.map(r=>`<tr class="${r.m===hm?'gv-cur':''}"><td>${mLab(r.m)}/${String(r.m).slice(2,4)}</td><td>${kk(r.cumPlan)}</td><td>${r.cumReal==null?'—':kk(r.cumReal)}</td><td>${r.cumReal==null?'—':kk(r.real)}</td></tr>`).join('')}</tbody></table>
 <p style="color:#9fb0bf;font-size:13px;margin-top:10px">Dica: gire o celular para ver o gráfico maior.</p></div></div>`;
 $('modal').style.display='block';
};
addEventListener('resize',()=>{if(document.querySelector('.gv-fs'))gvTelaCheia()});

/* ---------- resumo de uma obra (folha de baixo) ---------- */
window.gvObra=function(id){
 const x=model().list.find(z=>z.o.id===id);if(!x)return;const {o,c}=x,k=corCons(c);
 const L=LANC.filter(l=>l.obra===id).sort((a,b)=>(b.data||'')>(a.data||'')?1:-1);
 const F=FOT.filter(f=>f.obra===id&&f.src).sort((a,b)=>(b.data+(b.hora||''))>(a.data+(a.hora||''))?1:-1).slice(0,6);
 $('modal').innerHTML=`<div class="gv-sh" onclick="if(event.target===this)closeModal()"><div class="gv-pn"><div class="gv-gb"></div>
 <div class="gv-on"><b style="font-size:18px">${esc(o.nome)}</b><em class="${c.cor||'n'}">${IC[c.cor]||''} ${NC[c.cor]||c.status}</em></div>
 <div style="color:#5b6775;font-size:13.5px;margin-top:3px">${esc(o.id)} · ${esc(c.status)} · prazo ${fmt(o.fim)}</div>
 <div class="gv-k2"><div><span>Gasto</span><b>${brl(c.gasto)}</b></div><div><span>Orçamento</span><b>${brl(o.orc)}</b></div><div><span>Saldo da obra</span><b style="color:${c.saldo<0?'#b42318':'inherit'}">${brl(c.saldo)}</b></div><div><span>Avanço físico</span><b>${c.avanco}%</b>${c.status==='Em andamento'?`<span>esperado ${c.esperado}%</span>`:''}</div></div>
 <div class="gv-br ${k}"><span>Gasto</span><div class="gv-tk"><i style="width:${Math.min(100,c.consumo)}%"></i></div><strong>${pc(c.consumo,0)}</strong></div>
 <div class="gv-br ${c.cor||'n'}"><span>Avanço</span><div class="gv-tk"><i style="width:${Math.min(100,c.avanco)}%"></i>${c.status==='Em andamento'?`<u style="left:calc(${Math.min(100,c.esperado)}% - 1px)"></u>`:''}</div><strong>${c.avanco}%</strong></div>
 ${L.length?`<h3 style="margin:16px 0 0;font-size:16px">Despesas (${L.length})</h3>${somaTipos(L)}<ul class="gv-ls">${L.slice(0,8).map(l=>`<li><span>${fmtS(l.data)}</span><span>${esc(l.forn||l.item||'Despesa')}${ehMed(l)?`<br><small style="color:#5b6775">📏 medição ${esc(medNum(l))}</small>`:''}</span><b>${brl(l.valor)}</b></li>`).join('')}</ul>`:''}
 ${F.length?`<h3 style="margin:16px 0 8px;font-size:16px">Fotos</h3><div class="gv-ph">${F.map(f=>`<button onclick="openPhoto('${f.id}')"><img src="${f.tsrc||f.src}" alt=""><em>${fmtS(f.data)}</em></button>`).join('')}</div>`:''}
 <button class="gv-more" onclick="closeModal()">Fechar</button></div></div>`;
 $('modal').style.display='block';
};

window.gvMenu=function(){
 const ul=Object.values(LS.get('hab_recv',{})).sort((a,b)=>a.em<b.em?1:-1)[0];
 const app=(()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone||parent.navigator.standalone}catch(e){return false}})();
 $('modal').innerHTML=`<div class="gv-menu" onclick="if(event.target===this)closeModal()"><div class="gv-m">
 ${!app&&isMob()?'<button onclick="closeModal();salvarNoApp()">📋 Salvar no meu app</button>':''}
 <button onclick="closeModal();colarPainel()">📥 Colar link recebido</button>
 <button onclick="closeModal();S.gestorOff=true;go('prog')">🔎 Ver painel completo</button>
 </div></div>`;$('modal').style.display='block';
};

/* ---------- a tela do gestor ---------- */
function vGestor(){
 const M=model(),P=M.peia,L=M.list,w=W();
 const ul=Object.values(LS.get('hab_recv',{})).sort((a,b)=>a.em<b.em?1:-1)[0];
 const quando=ul?`${new Date(ul.em).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})} às ${new Date(ul.em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'';
 const orcT=L.reduce((s,x)=>s+x.o.orc,0),gT=L.reduce((s,x)=>s+x.c.gasto,0);
 const av=orcT?Math.round(L.reduce((s,x)=>s+x.c.avanco*x.o.orc,0)/orcT):0;
 const temPea=P.tot>0,base=temPea?P.tot:orcT,gasto=temPea?P.real:gT,saldo=base-gasto,pct=base?gasto/base*100:0,cor=temPea?P.cor:corCons({consumo:pct,avanco:av});
 const nl=LANC.filter(l=>OBRAS.some(o=>o.id===l.obra)).length;
 let h=`<div class="gv"><div class="gv-top"><div class="gv-logo">H</div><div><b>Obras · Habitat</b><small>${ul?`Atualizado por ${esc(ul.de||'remetente')} · ${quando}`:'Painel do gestor'}</small></div><span class="gv-sp"></span><button class="gv-mn" onclick="gvMenu()" aria-label="Mais opções">⋯</button></div>
 <div class="gv-hero"><div class="gv-lbl">${temPea?'Saldo do '+esc(P.nome):'Saldo das obras'}</div><div class="gv-val ${saldo<0?'neg':''}">${brl(saldo)}</div>
  <div class="gv-pb ${cor==='n'?'a':cor}"><i style="width:${Math.min(100,pct)}%"></i></div>
  <div class="gv-pl"><span><b>${pc(pct,0)}</b> gasto · ${brlK(gasto)}</span><span>de ${brlK(base)}</span></div>
  <div class="gv-chip">${temPea?IC[cor]+' '+NC[cor]:'ℹ️ PEA não informado'}${temPea&&P.proj?` · projeção ${brlK(P.proj)}`:''}</div>
  <div class="gv-k3"><div><span>Obras</span><b>${L.length}</b></div><div><span>Avanço médio</span><b>${av}%</b></div><div><span>Despesas</span><b>${nl}</b></div></div></div>`;
 if(temPea&&P.rows&&P.rows.length>1)h+=`<div class="gv-c"><div class="gv-on"><h2>Gasto mês a mês</h2><button class="gv-exp" onclick="gvTelaCheia()">⤢ Ampliar</button></div><div class="hn">Linha azul = quanto já saiu do ${esc(P.nome)}. Tracejado = o que estava planejado.</div>${legenda(P)}<div class="gv-ch" onclick="gvTelaCheia()">${linha(P,w,Math.round(w*.72),13)}</div></div>`;
 const Lall=L.slice().sort((a,b)=>({r:0,y:1,g:2,n:3}[a.c.cor]-{r:0,y:1,g:2,n:3}[b.c.cor])||b.o.orc-a.o.orc),Lg=S.gvAll?Lall:Lall.slice(0,5);
 h+=`<div class="gv-c"><h2>Obras</h2><div class="hn">As que pedem atenção aparecem primeiro. Toque numa obra para ver o resumo.</div>
 ${Lg.map(({o,c})=>{const k=corCons(c);return`<div class="gv-ob" onclick="gvObra('${o.id}')"><div class="gv-on"><b>${esc(o.nome)}</b><em class="${c.cor||'n'}">${IC[c.cor]||''} ${NC[c.cor]||'—'}</em></div>
  <div class="gv-br ${k}"><span>Gasto</span><div class="gv-tk"><i style="width:${Math.min(100,c.consumo)}%"></i></div><strong>${pc(c.consumo,0)}</strong></div>
  <div class="gv-br ${c.cor||'n'}"><span>Avanço</span><div class="gv-tk"><i style="width:${Math.min(100,c.avanco)}%"></i>${c.status==='Em andamento'?`<u style="left:calc(${Math.min(100,c.esperado)}% - 1px)"></u>`:''}</div><strong>${c.avanco}%</strong></div></div>`}).join('')}
 ${Lall.length>5?`<button class="gv-more" onclick="S.gvAll=!S.gvAll;renderKeep()">${S.gvAll?'Mostrar menos':'Ver todas as '+Lall.length+' obras'}</button>`:''}
 <div class="hn" style="margin:10px 0 0">Traço preto = onde o avanço deveria estar hoje.</div></div>`;
 const g=new Map();LANC.filter(l=>OBRAS.some(o=>o.id===l.obra)).forEach(l=>g.set(l.grupo||'Outros',(g.get(l.grupo||'Outros')||0)+Number(l.valor||0)));
 const G=[...g.entries()].sort((a,b)=>b[1]-a[1]),gm=G.length?G[0][1]:1,gs=G.reduce((s,z)=>s+z[1],0);
 if(G.length)h+=`<div class="gv-c"><h2>Para onde foi o dinheiro</h2><div class="hn">${brl(gs)} em despesas lançadas</div>${somaTipos(LANC.filter(l=>OBRAS.some(o=>o.id===l.obra)))}${G.map(([k,v])=>`<div class="gv-gr"><div class="gv-t"><b>${esc(k)}</b><span>${brlK(v)} · ${pc(gs?v/gs*100:0,0)}</span></div><div class="gv-tk a"><i style="width:${v/gm*100}%"></i></div></div>`).join('')}</div>`;
 const F=FOT.filter(f=>OBRAS.some(o=>o.id===f.obra)&&f.src).sort((a,b)=>(b.data+(b.hora||''))>(a.data+(a.hora||''))?1:-1).slice(0,9);
 if(F.length)h+=`<div class="gv-c"><h2>Fotos recentes</h2><div class="hn">Toque para ampliar</div><div class="gv-ph">${F.map(f=>`<button onclick="openPhoto('${f.id}')"><img src="${f.tsrc||f.src}" alt="${esc(f.obra)}" loading="lazy"><em>${esc(f.obra)} · ${fmtS(f.data)}</em></button>`).join('')}</div></div>`;
 return h+`<div class="gv-ft"><a onclick="S.gestorOff=true;go('prog')">Ver painel completo</a></div></div>`;
}

/* ---------- encaixe ---------- */
const _vh=viewHtml;
window.viewHtml=function(){if(isGestor()&&(S.view==='painel'||S.view==='prog'))return vGestor();return _vh()};
let ultimo=null;
const _r=render;
window.render=function(full){
 _r(full);
 const on=isGestor()&&(S.view==='painel'||S.view==='prog');
 document.body.classList.toggle('hg',on);
 if(on!==ultimo){ultimo=on;try{parent.postMessage({habGestor:on},'*')}catch(e){}}
 if(!on&&S.gestorOff&&OBRAS.every(o=>o._de)){const t=$('demobar');if(t&&!t.querySelector('.gv-vt'))t.insertAdjacentHTML('afterbegin','<a class="gv-vt" onclick="S.gestorOff=false;go(\'painel\')" style="cursor:pointer;font-weight:700;margin-right:8px">← Voltar à visão do gestor</a>')}
};
})();
