/* Post-it Intel · module inside the Next Pattern Intelligence site
   The site's router calls PostIt.show(element, route): 'host' (inside the Studio) · 'join-<id>' (phones) · 'wall-<id>' (big screen) · 'view-<id>' (public page).
   In the interface each question is a "wall"; in the code and database it is still a "canvas".
   One canvas = one question. Names show only on private canvases; public canvases never show names. */
(function(){
const CFG=window.NPI_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS=['c1','c2','c3','c4','c5'],CNAMES={c1:'Yellow',c2:'Coral',c3:'Teal',c4:'Blue',c5:'Lilac'};
let app=null,embedded=true;let store=null,caps={},unsubs=[],timers=[];
const stop=()=>{unsubs.forEach(u=>{try{u&&u()}catch(e){}});unsubs=[];timers.forEach(clearInterval);timers=[]};
const toast=t=>{const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2000)};
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('npi-'+k);localStorage.setItem('npi-'+k,v)}catch(e){return null}};
const brand=`<a class="brand" href="#home"><svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="13" fill="#FBFBFA" stroke="#E3E6EA" stroke-width="2"/><path fill="#454545" d="M10.5 45V19h4.9l8.7 14.5V19h4.6v26h-4.8L15.1 30.3V45h-4.6z"/><path fill="#E98973" d="M31.4 45V19h8.7c4.8 0 7.9 3 7.9 7.6c0 4.5-3.1 7.6-7.9 7.6h-4V45h-4.7zm4.7-15h3.7c2.2 0 3.6-1.3 3.6-3.4c0-2.1-1.4-3.4-3.6-3.4h-3.7V30z"/><path fill="#658EA9" d="M50 45V19h4.8v26H50z"/></svg><span>Post-it Intel<small>Next Pattern Intelligence</small></span></a>`;
const base=()=>(CFG.publicUrl||location.href.split('#')[0]);
const link=(kind,id)=>base()+'#'+kind+'-'+id;
const shown=(c,notes)=>notes.filter(n=>!(c.hidden||[]).includes(n.key));
const showNames=c=>c.visibility!=='public';
const hash=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967295};
const rnd=(key,salt)=>hash(key+'|'+salt);
function qrSVG(text){if(!window.qrcode)return '';const q=qrcode(0,'M');q.addData(text);q.make();const n=q.getModuleCount();let p='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))p+=`M${x} ${y}h1v1h-1z`;return `<svg viewBox="-2 -2 ${n+4} ${n+4}" role="img" aria-label="QR code to join this wall"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" fill="#fff"/><path d="${p}" fill="#262626"/></svg>`}
const noteHTML=(n,names)=>`<div class="note ${COLS.includes(n.colour)?n.colour:'c1'}" data-k="${esc(n.key)}">${esc(n.text)}${names&&n.name?`<span class="by">${esc(n.name)}</span>`:''}</div>`;
const msg=(t,sub='')=>{app.innerHTML=`<div class="centre"><h2>${esc(t)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div>`};

/* =============== JOIN (phones): write, and swipe left for the canvas =============== */
function join(id){let c=null,notes=[],col=pref('col')||'c1',limit=40,mineOnly=false,ts=+(pref('ts')||1);
 app.innerHTML=`<div class="join" id="jn"><div class="jtop"><div class="jtabs" role="tablist" aria-label="Views"><button role="tab" id="tW" aria-selected="true" aria-controls="pW">Write</button><button role="tab" id="tL" aria-selected="false" aria-controls="pL">Wall <span id="cnt"></span></button></div>
 <div class="tsz" role="group" aria-label="Text size"><button type="button" id="tsm" aria-label="Smaller text">A−</button><button type="button" id="tsp" aria-label="Larger text">A+</button></div></div>
 <div class="swipe" id="sw"><section id="pW" role="tabpanel" aria-labelledby="tW"><form class="write" id="wf" autocomplete="off"><p class="small" id="lbl" style="margin:0"></p><h1 class="wq" id="q"></h1>
  <div id="open"><div class="sticky ${col}" id="stk" style="display:flex;min-height:clamp(140px,32dvh,320px)"><textarea id="txt" maxlength="280" placeholder="Type your note" aria-label="Your note"></textarea></div></div>
  <div class="cols" role="group" aria-label="Note colour" id="cols">${COLS.map(k=>`<button type="button" class="${k}" data-c="${k}" aria-pressed="${k===col}" aria-label="${CNAMES[k]}"></button>`).join('')}</div>
  <div class="who"><input type="text" id="nm" maxlength="40" placeholder="Your name (optional)" aria-label="Your name, optional" autocomplete="name"><label class="check"><input type="checkbox" id="an">Stay anonymous</label></div>
  <button class="btn solid post" id="postBtn">Post</button><p class="disc" id="disc"></p></form>
  <div class="centre" id="closedMsg" hidden><h2>Posting is closed</h2><p>Thank you for taking part. Swipe left to see the wall.</p></div></section>
 <section id="pL" role="tabpanel" aria-labelledby="tL"><div class="listwrap"><div class="list" id="lst"><div class="lhead"><span class="small" id="lc" aria-live="polite"></span><button type="button" class="btn quiet" id="mine" aria-pressed="false" style="min-height:40px;padding:6px 14px">Mine</button></div><div class="lgrid" id="lg"></div><div id="sent" style="height:1px"></div></div><button type="button" class="more" id="more" hidden>More below ↓</button></div></section></div></div>`;
 const jn=$('#jn'),sw=$('#sw'),txt=$('#txt'),nm=$('#nm'),an=$('#an'),lst=$('#lst');
 const applyTs=()=>{document.documentElement.style.setProperty('--ts',ts);jn.classList.toggle('big',ts>=1.5);pref('ts',ts);requestAnimationFrame(()=>checkMore&&checkMore())};
 $('#tsm').onclick=()=>{ts=Math.max(1,+(ts-.25).toFixed(2));applyTs()};$('#tsp').onclick=()=>{ts=Math.min(1.75,+(ts+.25).toFixed(2));applyTs()};
 nm.value=pref('name')||'';an.checked=pref('anon')==='1';nm.disabled=an.checked;
 an.onchange=()=>{nm.disabled=an.checked;pref('anon',an.checked?'1':'0')};nm.oninput=()=>pref('name',nm.value);
 $('#cols').querySelectorAll('button').forEach(b=>b.onclick=()=>{col=b.dataset.c;pref('col',col);$('#stk').className='sticky '+col;$('#cols').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 txt.onfocus=()=>jn.classList.add('typing');txt.onblur=()=>jn.classList.remove('typing');
 const go=i=>sw.children[i].scrollIntoView({behavior:'smooth',inline:'start',block:'nearest'});
 $('#tW').onclick=()=>go(0);$('#tL').onclick=()=>go(1);
 sw.addEventListener('scroll',()=>{const i=Math.round(sw.scrollLeft/sw.clientWidth);$('#tW').setAttribute('aria-selected',i===0);$('#tL').setAttribute('aria-selected',i===1)},{passive:true});
 $('#wf').onsubmit=async e=>{e.preventDefault();const t=txt.value.trim();if(!t){txt.focus();return}const b=$('#postBtn');b.disabled=true;
  try{await store.addNote(id,{text:t,name:an.checked?'':nm.value.trim(),colour:col});txt.value='';toast('Posted');txt.focus()}catch(err){toast(err.message||'Could not post. Try again.')}b.disabled=false};
 $('#mine').onclick=()=>{mineOnly=!mineOnly;$('#mine').setAttribute('aria-pressed',mineOnly);$('#mine').classList.toggle('on',mineOnly);limit=40;paintList()};
 const moreBtn=$('#more');var checkMore;checkMore=()=>{moreBtn.hidden=lst.scrollTop+lst.clientHeight>=lst.scrollHeight-40};
 lst.addEventListener('scroll',checkMore,{passive:true});applyTs();const roL=new ResizeObserver(checkMore);roL.observe(lst);unsubs.push(()=>roL.disconnect());moreBtn.onclick=()=>lst.scrollBy({top:lst.clientHeight*.8,behavior:'smooth'});
 const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){limit+=40;paintList()}},{root:lst});io.observe($('#sent'));unsubs.push(()=>io.disconnect());
 function paintTop(){if(!c){msg('This wall was not found','Check the link or scan the code again.');return}
  $('#lbl').textContent=c.label||'';$('#q').textContent=c.question;$('#wf').hidden=false;
  $('#open').hidden=!c.open;$('#cols').hidden=!c.open;document.querySelector('.who').hidden=!c.open;$('#postBtn').hidden=!c.open;$('#disc').hidden=!c.open;$('#closedMsg').hidden=c.open;
  $('#disc').textContent=showNames(c)?'Your name is optional. If you give it, it appears with your note on this session\'s screen. Notes may be summarised with AI; names are never sent to the AI.':'This wall is public, so names are never shown. Notes may be summarised with AI; names are never sent to the AI.'}
 function paintList(){if(!c)return;let ns=shown(c,notes).slice().reverse();if(mineOnly)ns=ns.filter(n=>n.mine);$('#cnt').textContent='('+shown(c,notes).length+')';
  const names=showNames(c);let html='';
  if(c.mode==='grouped'&&c.themes&&!mineOnly){const by=Object.fromEntries(ns.map(n=>[n.key,n]));let count=0;
   c.themes.themes.forEach(t=>{const tn=t.noteIds.map(k=>by[k]).filter(Boolean);if(!tn.length||count>=limit)return;const part=tn.slice(0,limit-count);count+=part.length;html+=`<div class="theme"><h3>${esc(t.name)}</h3><p>${esc(t.summary)}</p></div>`+part.map(n=>noteHTML(n,names)).join('')});
   const placed=new Set(c.themes.themes.flatMap(t=>t.noteIds));const rest=ns.filter(n=>!placed.has(n.key));if(rest.length&&count<limit)html+=`<div class="theme"><h3>New since grouping</h3></div>`+rest.slice(0,limit-count).map(n=>noteHTML(n,names)).join('');
   $('#lc').textContent=`${ns.length} notes, grouped by theme`}
  else{html=ns.slice(0,limit).map(n=>noteHTML(n,names)).join('');$('#lc').textContent=ns.length?`Showing ${Math.min(limit,ns.length)} of ${ns.length}${mineOnly?' of yours':''} · newest first`:(mineOnly?'You have not posted yet':'No notes yet')}
  $('#lg').innerHTML=html;checkMore()}
 unsubs.push(store.watchCanvas(id,x=>{c=x;paintTop();paintList()}));
 unsubs.push(store.watchNotes(id,ns=>{notes=ns;paintList()}));
}

/* =============== WALL (full-screen viewer, no posting) =============== */
function wall(id){let c=null,notes=[],drag=null,page=0;
 app.innerHTML=`<div class="wallpage" id="wp"><div class="whead"><div><p class="small" id="wl" style="margin:0 0 4px"></p><h1 id="wq"></h1><div class="wmeta"><span id="ws"></span><span class="small" id="wc"></span></div></div>
 <div class="wside"><button class="btn quiet" id="fs" type="button">Full screen</button><div class="qrbox"><span id="wqr"></span>Scan to add your note</div></div></div><div class="board" id="pboard" aria-live="off"></div></div>`;
 const board=$('#pboard');if(caps.host)board.classList.add('hostable');
 $('#wqr').innerHTML=qrSVG(link('join',id));
 $('#fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#wp').requestFullscreen()}catch(e){toast('Full screen is not available here; use the browser\'s own full-screen key')}};
 document.addEventListener('fullscreenchange',()=>{const f=$('#fs');if(f)f.textContent=document.fullscreenElement?'Exit full screen':'Full screen'});
 const grid=(n,W,H)=>{ /* a loose grid sized to the number of notes, so they spread over the whole wall */
  const N=Math.max(n,6),cols=Math.max(1,Math.min(Math.ceil(Math.sqrt(N*W/H*.72)),Math.floor((W-16)/(208*.55)))),rows=Math.max(1,Math.ceil(N/cols));
  const s=Math.min(1,(W-16)/cols/208,(H-16)/rows/150);
  if(s>=.55)return {s,cols,rows,cap:cols*rows};
  const pc=Math.max(1,Math.floor((W-16)/(208*.55))),pr=Math.max(1,Math.floor((H-16)/(150*.55)));return {s:.55,cols:pc,rows:pr,cap:pc*pr}};
 function layout(){if(!c)return;const W=board.clientWidth,H=board.clientHeight,vis=shown(c,notes),names=showNames(c),themes=c.mode==='grouped'&&c.themes?c.themes.themes:null;
  $('#wl').textContent=c.label||'';$('#wq').textContent=c.question;$('#ws').innerHTML=c.open?'<span class="pill open"><i></i>Posting open</span>':'<span class="pill closed">Posting closed</span>';$('#wc').textContent=vis.length+(vis.length===1?' note':' notes');
  const pos={};let heads='',pager='';
  if(themes){const ts=themes.map(t=>({...t,ns:t.noteIds.filter(k=>vis.some(n=>n.key===k))})).filter(t=>t.ns.length);const placed=new Set(ts.flatMap(t=>t.ns));const rest=vis.filter(n=>!placed.has(n.key)).map(n=>n.key);if(rest.length)ts.push({name:'New since grouping',summary:'',ns:rest});
   const n=Math.max(1,ts.length),cw=(W-16)/n,maxN=Math.max(...ts.map(t=>t.ns.length),1),s=Math.max(.5,Math.min(1,(cw-12)/184,(H-110)/(maxN*124))),cap=Math.max(1,Math.floor((H-110)/(124*s)));
   ts.forEach((t,i)=>{const x0=8+i*cw;heads+=`<div class="colhead" style="left:${x0}px;width:${cw}px"><b>${esc(t.name)}</b><span>${esc(t.summary)}${t.ns.length>cap?` · +${t.ns.length-cap} more`:''}</span></div>`;t.ns.slice(0,cap).forEach((k,j)=>pos[k]={x:x0+6+(rnd(k,'gx')-.5)*10,y:100+j*124*s,s,r:(rnd(k,'r')-.5)*4})})}
  else{const g=grid(vis.length,W,H),pages=Math.max(1,Math.ceil(vis.length/g.cap));if(page>=pages)page=0;const paging=pages>1;
   const list=paging?vis.slice(page*g.cap,(page+1)*g.cap):vis;let i=0;
   /* organic scatter: each note gets a cell in a loose grid (cells filled in a shuffled order), then drifts and tilts by a fixed amount taken from its own id */
   const cw=(W-16)/g.cols,ch=(H-16)/g.rows,order=[...Array(g.cap).keys()].sort((p,q)=>rnd(id,p)-rnd(id,q));
   list.forEach(n=>{const L=!paging&&(c.layout||{})[n.key],tilt=(rnd(n.key,'r')-.5)*9,sz=g.s*(.94+rnd(n.key,'s')*.12);
    if(L)pos[n.key]={x:L.x*(W-184*sz),y:L.y*(H-128*sz),s:sz,r:tilt};
    else{const cell=order[i%g.cap],col=cell%g.cols,row=Math.floor(cell/g.cols),fw=Math.max(0,cw-184*sz),fh=Math.max(0,ch-128*sz);
     pos[n.key]={x:8+col*cw+fw*(.15+rnd(n.key,'x')*.7)+(rnd(n.key,'jx')-.5)*cw*.18,y:8+row*ch+fh*(.15+rnd(n.key,'y')*.7)+(rnd(n.key,'jy')-.5)*ch*.18,s:sz,r:tilt};i++}});
   Object.values(pos).forEach(p=>{p.x=Math.max(4,Math.min(p.x,W-184*p.s-8));p.y=Math.max(4,Math.min(p.y,H-140*p.s-8))});
   if(paging)pager=`<div class="pager">Page ${page+1} of ${pages} · changes every 8 seconds</div>`}
  const keep=new Set();board.querySelectorAll('.colhead,.takeaways,.empty-wall,.pager').forEach(e=>e.remove());
  vis.forEach((n,i)=>{if(!pos[n.key])return;let el=board.querySelector(`.note[data-k="${CSS.escape(n.key)}"]`);
   if(!el){board.insertAdjacentHTML('beforeend',noteHTML(n,names));el=board.lastElementChild}
   keep.add(n.key);if(drag&&drag.k===n.key)return;const p=pos[n.key];el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.scale=p.s;el.style.rotate=(p.r??(rnd(n.key,'r')-.5)*4)+'deg';el.style.zIndex=1+Math.floor(rnd(n.key,'z')*20)});
  board.querySelectorAll('.note').forEach(el=>{if(!keep.has(el.dataset.k))el.remove()});
  board.insertAdjacentHTML('afterbegin',heads+pager);
  if(!vis.length)board.insertAdjacentHTML('beforeend',`<div class="empty-wall"><div><h2>Waiting for the first note</h2><p>Scan the code to add yours.</p></div></div>`);
  if(c.showTakeaways&&c.summary)board.insertAdjacentHTML('beforeend',`<div class="takeaways"><h3>What the room is saying</h3><p>${esc(c.summary.summary)}</p><ul>${c.summary.takeaways.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`)}
 const ro=new ResizeObserver(layout);ro.observe(board);unsubs.push(()=>ro.disconnect());
 timers.push(setInterval(()=>{page++;layout()},8000));
 if(caps.host){board.addEventListener('pointerdown',e=>{const el=e.target.closest('.note');if(!el||!c||c.mode==='grouped')return;const r=el.getBoundingClientRect();drag={el,k:el.dataset.k,dx:e.clientX-r.left,dy:e.clientY-r.top};el.classList.add('drag');el.setPointerCapture(e.pointerId)});
  board.addEventListener('pointermove',e=>{if(!drag)return;const b=board.getBoundingClientRect();drag.el.style.left=(e.clientX-drag.dx-b.left)+'px';drag.el.style.top=(e.clientY-drag.dy-b.top)+'px'});
  board.addEventListener('pointerup',async e=>{if(!drag)return;const b=board.getBoundingClientRect(),d=drag,s=+d.el.style.scale||1;drag=null;d.el.classList.remove('drag');
   const L={...(c.layout||{})};L[d.k]={x:Math.max(0,Math.min(1,(e.clientX-d.dx-b.left)/(b.width-184*s))),y:Math.max(0,Math.min(1,(e.clientY-d.dy-b.top)/(b.height-120*s)))};
   try{await store.saveCanvas(id,{layout:L})}catch(err){toast('Could not save the position')}})}
 unsubs.push(store.watchCanvas(id,x=>{c=x;if(!c){msg('This wall was not found');return}layout()}));
 unsubs.push(store.watchNotes(id,ns=>{notes=ns;layout()}));
}

/* =============== PUBLIC VIEW (read-only, never names) =============== */
function view(id){let c=null,notes=[];
 const paint=()=>{if(!c){msg('This wall was not found');return}if(c.visibility!=='public'&&!caps.host){msg('This wall is private');return}
  const vis=shown(c,notes),by=Object.fromEntries(vis.map(n=>[n.key,n]));
  let body='';if(c.themes){c.themes.themes.forEach(t=>{const ns=t.noteIds.map(k=>by[k]).filter(Boolean);if(ns.length)body+=`<h2 style="font-size:22px;margin-top:22px">${esc(t.name)}</h2><p style="margin:0">${esc(t.summary)}</p><div class="vgrid">${ns.map(n=>noteHTML(n,false)).join('')}</div>`})}
  else body=`<div class="vgrid">${vis.map(n=>noteHTML(n,false)).join('')}</div>`;
  app.innerHTML=`${c.visibility!=='public'?'<div class="notice">Preview for hosts: this wall is private, so this page is not visible to anyone else.</div>':''}<div class="pview">${brand}<p class="small" style="margin:24px 0 4px">${esc(c.label||'')}</p><h1 style="font-size:clamp(30px,4vw,46px)">${esc(c.question)}</h1><p class="small">${vis.length} notes · names are never shown</p>
  ${c.summary?`<div class="panel" style="margin:18px 0"><h2 style="font-size:20px">What people said</h2><p>${esc(c.summary.summary)}</p><ul>${c.summary.takeaways.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:''}${body}</div>`};
 unsubs.push(store.watchCanvas(id,x=>{c=x;paint()}));unsubs.push(store.watchNotes(id,ns=>{notes=ns;paint()}));
}

/* =============== HOST =============== */
function host(){let list=[],cur=null,c=null,notes=[],uC=null,uN=null,busy='';
 if(!caps.host){app.innerHTML=`<div class="host"><header>${brand}<a class="btn quiet" href="#home" style="margin-left:auto">Back</a></header><main style="grid-template-columns:minmax(0,520px);justify-content:center"><div class="panel"><h2>Host sign-in</h2>${store.mode==='api'?`<p>For Next Pattern Intel hosts only.</p><form id="lg" class="field" style="gap:10px"><label for="em">Username or email</label><input id="em" autocomplete="username" autocapitalize="none" spellcheck="false" required><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required><button class="btn solid">Sign in</button></form>`:'<p>In this preview, hosting is open to the owner and editors of this page only. On the live site, hosts sign in here with a username and password.</p><p>To take part in a session, scan the QR code shown in the room.</p>'}</div></main></div>`;
  const lg=$('#lg');if(lg)lg.onsubmit=async e=>{e.preventDefault();try{await store.login($('#em').value,$('#pw').value);caps=await store.init();dispatchEvent(new Event('hashchange'))}catch(err){toast(err.message||'Sign-in failed')}};return}
 app.innerHTML=`<div class="host">${store.label?`<div class="notice" style="border-radius:12px;margin-bottom:14px">${esc(store.label)}</div>`:''}
 <div class="hmain"><aside><div class="panel"><h2 style="font-size:22px">Post-it walls</h2><div class="cvlist" id="cvl"></div>
 <form id="nc" class="field" style="gap:10px"><label for="nq">New wall: the question</label><textarea id="nq" rows="3" maxlength="200" required placeholder="e.g. What slows your team down most?"></textarea><label for="nl">Session name <span class="small">(optional)</span></label><input id="nl" maxlength="80" placeholder="e.g. Operational reality, 1-hour session"><button class="btn solid">Create wall</button></form></div></aside><section id="pane"></section></div></div>`;
 $('#nc').onsubmit=async e=>{e.preventDefault();const q=$('#nq').value.trim();if(!q)return;try{const id=await store.createCanvas(q,$('#nl').value.trim());$('#nq').value='';$('#nl').value='';pick(id)}catch(err){toast(err.message||'Could not create the wall')}};
 const paintList=()=>{$('#cvl').innerHTML=list.length?list.map(x=>`<button data-id="${esc(x.id)}" aria-current="${x.id===cur}"><b>${esc(x.question)}</b><span class="small">${x.open?'Open':'Closed'} · ${x.visibility==='public'?'Public':'Private'}${x.label?' · '+esc(x.label):''}</span></button>`).join(''):'<p class="small">No walls yet. Create one below.</p>';
  $('#cvl').querySelectorAll('button').forEach(b=>b.onclick=()=>pick(b.dataset.id))};
 unsubs.push(store.watchCanvases(xs=>{list=xs;if(!cur&&xs[0])pick(xs[0].id);paintList()}));
 function pick(id){cur=id;paintList();uC&&uC();uN&&uN();uC=store.watchCanvas(id,x=>{c=x;paint()});uN=store.watchNotes(id,ns=>{notes=ns;paint()});unsubs.push(uC,uN)}
 const save=async p=>{try{await store.saveCanvas(cur,p)}catch(err){toast(err.message||'Could not save')}};
 async function copy(t,m){try{await navigator.clipboard.writeText(t);toast(m)}catch(e){toast('Copying is blocked here')}}
 function paint(){const P=$('#pane');if(!c){P.innerHTML='';return}const hid=c.hidden||[],vis=shown(c,notes),people=new Map();
  notes.forEach(n=>{const p=people.get(n.by)||{names:new Set(),count:0};p.count++;if(n.name)p.names.add(n.name);people.set(n.by,p)});
  const named=[...people.values()].filter(p=>p.names.size),anon=people.size-named.length,th=c.themes,sm=c.summary,newSince=r=>r?vis.length-r.count:0;
  P.innerHTML=`<div class="panel" style="margin-bottom:18px"><p class="small" style="margin:0 0 4px">${esc(c.label||'No session name')}</p><h2 style="font-size:28px">${esc(c.question)}</h2>
   <div class="controls" style="margin-top:10px"><span class="pill ${c.open?'open':'closed'}">${c.open?'<i></i>Posting open':'Posting closed'}</span><span class="pill ${c.visibility==='public'?'pub':'priv'}">${c.visibility==='public'?'Public: names hidden':'Private: names shown'}</span>
   <span style="flex:1"></span><button class="btn ${c.open?'':'solid'}" id="hOpen">${c.open?'Close posting':'Open posting'}</button><button class="btn quiet" id="hVis">${c.visibility==='public'?'Make private':'Make public'}</button></div></div>
  <div class="grid2"><div class="panel"><h3>Share</h3><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div style="width:150px">${qrSVG(link('join',c.id))}</div><p class="small" style="margin:0;flex:1 1 180px">People scan this to post from their phone. The same code shows on the wall.</p></div>
   <div class="links"><div class="link"><b>Join link</b><button class="btn quiet" data-copy="${esc(link('join',c.id))}">Copy</button><a class="btn quiet" href="#join-${esc(c.id)}" target="_blank" rel="noopener">Open</a><code>${esc(link('join',c.id))}</code></div>
   <div class="link"><b>Wall</b><a class="btn solid" href="#wall-${esc(c.id)}" target="_blank" rel="noopener">Open full-screen wall</a><code>${esc(link('wall',c.id))}</code></div>
   ${c.visibility==='public'?`<div class="link"><b>Public page</b><button class="btn quiet" data-copy="${esc(link('view',c.id))}">Copy</button><a class="btn quiet" href="#view-${esc(c.id)}" target="_blank" rel="noopener">Open</a><code>${esc(link('view',c.id))}</code></div>`:`<p class="small" style="margin:0">Make the wall public to get a shareable page. Names are never shown there.</p>`}</div></div>
   <div class="panel"><h3>Who is taking part</h3><p style="margin:0"><b style="color:var(--ink);font-size:28px">${people.size}</b> ${people.size===1?'person has':'people have'} posted <b style="color:var(--ink)">${notes.length}</b> ${notes.length===1?'note':'notes'}.</p>
   <div class="people">${named.map(p=>`<span>${esc([...p.names].join(' / '))} · ${p.count}</span>`).join('')}${anon?`<span>Anonymous · ${anon} ${anon===1?'person':'people'}</span>`:''}</div><p class="small" style="margin-top:10px">Only hosts see this.</p></div></div>
  <div class="grid2"><div class="panel"><h3>AI theme generation</h3><p class="small" style="margin-top:-2px">Groups the notes into themes. The wall can then arrange itself by theme.</p>
   <div class="controls"><button class="btn solid" id="aiT" ${vis.length<3||busy||!caps.ai?'disabled':''}>${busy==='themes'?'<span class="spin"></span> Grouping':th?'Regroup':'Generate themes'}</button><button class="btn ${c.mode==='grouped'?'on':'quiet'}" id="hMode" ${th?'':'disabled'}>${c.mode==='grouped'?'Wall: by theme':'Wall: free layout'}</button></div>
   ${th?`<p class="small">Grouped ${th.count} notes${newSince(th)>0?` · ${newSince(th)} new since`:''}</p><div class="res">${th.themes.map(t=>`<div class="t"><b>${esc(t.name)}</b> <span class="small">${t.noteIds.length} ${t.noteIds.length===1?'note':'notes'}</span><div>${esc(t.summary)}</div></div>`).join('')}</div>`:''}</div>
   <div class="panel"><h3>AI synthesis</h3><p class="small" style="margin-top:-2px">A short summary, key takeaways and notable notes. Names are never sent to the AI.</p>
   <div class="controls"><button class="btn solid" id="aiS" ${vis.length<3||busy||!caps.ai?'disabled':''}>${busy==='summary'?'<span class="spin"></span> Writing':sm?'Rewrite':'Write synthesis'}</button><button class="btn ${c.showTakeaways?'on':'quiet'}" id="hTk" ${sm?'':'disabled'}>${c.showTakeaways?'On the wall':'Show on wall'}</button></div>
   ${!caps.ai?'<p class="small">AI is not connected in this preview.</p>':vis.length<3?'<p class="small">Needs at least 3 notes.</p>':''}
   ${sm?`<p class="small">Written from ${sm.count} notes${newSince(sm)>0?` · ${newSince(sm)} new since`:''}</p><div class="res"><div class="t">${esc(sm.summary)}</div><div class="t"><b>Key takeaways</b><ul style="margin:6px 0 0;padding-left:1.1em">${sm.takeaways.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>${sm.quotes.length?`<div class="t"><b>Notable notes</b><ul style="margin:6px 0 0;padding-left:1.1em">${sm.quotes.map(k=>notes.find(n=>n.key===k)).filter(Boolean).map(n=>`<li>“${esc(n.text)}”</li>`).join('')}</ul></div>`:''}</div>`:''}</div></div>
  <div class="panel"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center"><h3 style="margin:0">Notes (${notes.length})</h3><div class="controls"><button class="btn quiet" id="xCsv">Copy as CSV</button><button class="btn quiet" id="xJson">Copy as JSON</button></div></div>
   <div style="overflow-x:auto;margin-top:8px"><table class="stack"><thead><tr><th>Note</th><th>Name</th><th>Time</th><th></th></tr></thead><tbody>${notes.slice().reverse().map(n=>`<tr style="${hid.includes(n.key)?'opacity:.45':''}"><td>${esc(n.text)}</td><td>${esc(n.name||'Anonymous')}</td><td class="small">${esc(String(n.at||'').replace('T',' ').slice(11,16))}</td><td><button class="btn quiet" data-hide="${esc(n.key)}" style="min-height:36px;padding:4px 12px">${hid.includes(n.key)?'Show':'Hide'}</button></td></tr>`).join('')||'<tr><td colspan="4" class="small">No notes yet. Open the join link on your phone to add one.</td></tr>'}</tbody></table></div></div>`;
  $('#hOpen').onclick=()=>save({open:!c.open});
  $('#hVis').onclick=()=>save({visibility:c.visibility==='public'?'private':'public'});
  $('#hMode').onclick=()=>save({mode:c.mode==='grouped'?'free':'grouped'});
  $('#hTk').onclick=()=>save({showTakeaways:!c.showTakeaways});
  P.querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>{const k=b.dataset.hide;save({hidden:hid.includes(k)?hid.filter(x=>x!==k):[...hid,k]})});
  P.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>copy(b.dataset.copy,'Link copied'));
  const themeOf=k=>((th&&th.themes.find(t=>t.noteIds.includes(k)))||{}).name||'';
  const rows=()=>notes.map(n=>({text:n.text,name:n.name||'',colour:n.colour,theme:themeOf(n.key),hidden:hid.includes(n.key),createdAt:n.at}));
  $('#xJson').onclick=()=>copy(JSON.stringify({question:c.question,session:c.label,visibility:c.visibility,themes:th,synthesis:sm,notes:rows()},null,2),'JSON copied');
  $('#xCsv').onclick=()=>{const q=v=>'"'+String(v).replace(/"/g,'""')+'"';copy(['text,name,theme,hidden,createdAt',...rows().map(r=>[r.text,r.name,r.theme,r.hidden,r.createdAt].map(q).join(','))].join('\n'),'CSV copied')};
  const run=async kind=>{busy=kind;paint();try{const use=shown(c,notes);const res=await Promise.race([store.ai(kind,c,use),new Promise((_,rej)=>setTimeout(()=>rej(new Error('The AI took too long. Try again.')),120000))]);
   await save(kind==='themes'?{themes:res,mode:'grouped'}:{summary:res});toast(kind==='themes'?'Themes ready; the wall is grouped by theme':'Synthesis ready')}catch(err){toast(err.message||'The AI could not run. Try again.')}busy='';paint()};
  $('#aiT').onclick=()=>run('themes');$('#aiS').onclick=()=>run('summary')}
}


/* =============== exports for the site's router =============== */
const ready=(async()=>{store=await NPIStore.open();caps=await store.init();return caps})();
window.PostIt={ready,
 get caps(){return caps},get store(){return store},
 async login(u,p){await store.login(u,p);caps=await store.init();return caps},
 async logout(){if(store.logout)await store.logout();caps=await store.init();return caps},
 show(el,h){stop();app=el;document.documentElement.style.removeProperty('--ts');
  if(store.mode==='artifact'&&!caps.signedIn){msg('Sign in to claude.ai to use this preview');return}
  if(h.startsWith('join-'))return join(h.slice(5));if(h.startsWith('wall-'))return wall(h.slice(5));if(h.startsWith('view-'))return view(h.slice(5));if(h==='host')return host()},
 stop};
})();
