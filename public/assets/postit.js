/* Next Pattern Sense · module inside the Next Pattern Intelligence site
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
const brand=`<a class="brand" href="#home"><svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="13" fill="#FBFBFA" stroke="#E3E6EA" stroke-width="2"/><path fill="#454545" d="M10.5 45V19h4.9l8.7 14.5V19h4.6v26h-4.8L15.1 30.3V45h-4.6z"/><path fill="#E98973" d="M31.4 45V19h8.7c4.8 0 7.9 3 7.9 7.6c0 4.5-3.1 7.6-7.9 7.6h-4V45h-4.7zm4.7-15h3.7c2.2 0 3.6-1.3 3.6-3.4c0-2.1-1.4-3.4-3.6-3.4h-3.7V30z"/><path fill="#658EA9" d="M50 45V19h4.8v26H50z"/></svg><span>Next Pattern <span class="pk">Sense</span><small>Next Pattern Intelligence</small></span></a>`;
const base=()=>(CFG.publicUrl||location.href.split('#')[0]);
const link=(kind,id)=>base()+'#'+kind+'-'+id;
// moderation: notes posted to a checked wall wait for a host; the person who posted sees theirs, marked as waiting
const moderated=c=>!!c&&(c.moderate!=null?!!c.moderate:c.visibility==='public');
const shown=(c,notes)=>notes.filter(n=>!(c.hidden||[]).includes(n.key)&&(!n.pending||n.mine));
const CUR={};   // the latest copy of each wall, so posting knows whether a note must wait
const showNames=c=>c.visibility!=='public';
const hash=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967295};
const rnd=(key,salt)=>hash(key+'|'+salt);
function qrSVG(text){if(!window.qrcode)return '';const q=qrcode(0,'M');q.addData(text);q.make();const n=q.getModuleCount();let p='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))p+=`M${x} ${y}h1v1h-1z`;return `<svg viewBox="-2 -2 ${n+4} ${n+4}" role="img" aria-label="QR code to join this wall"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" fill="#fff"/><path d="${p}" fill="#262626"/></svg>`}
const noteHTML=(n,names,c,edit)=>`<div class="note ${COLS.includes(n.colour)?n.colour:'c1'}${n.pending?' pend':''}" data-k="${esc(n.key)}">${n.pending?'<span class="pendtag">Waiting for approval</span>':''}${esc(n.text)}${names&&n.name?`<span class="by">${esc(n.name)}</span>`:''}${edit?`<button type="button" class="nedit" data-edit="${esc(n.key)}" aria-label="Edit this note">Edit</button>`:''}</div>`;
/* who may edit: the note's author (same phone or browser) and hosts */
const canEdit=(c,n)=>!!c&&(caps.host||n.mine);
// double-click or double-tap a note: it opens large to read; "Edit" when it's yours (or you host)
function peek(c,n,onEdit){if(!n)return;document.querySelectorAll('.peek').forEach(x=>x.remove());const ed=canEdit(c,n)&&onEdit;
 const el=document.createElement('div');el.className='peek';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Note');
 el.innerHTML=`<div class="peek-in"><div class="note ${COLS.includes(n.colour)?n.colour:'c1'} peek-note">${esc(n.text)}${showNames(c)&&n.name?`<span class="by">${esc(n.name)}</span>`:''}</div><div class="peek-acts">${ed?'<button type="button" class="btn solid" data-pe>Edit</button>':''}<button type="button" class="btn" data-px>Close</button></div></div>`;
 const close=()=>{el.remove();removeEventListener('keydown',key)},key=e=>{if(e.key==='Escape'){e.stopPropagation();close()}};
 el.onclick=e=>{if(e.target===el||e.target.closest('[data-px]'))close();else if(e.target.closest('[data-pe]')){close();onEdit()}};
 addEventListener('keydown',key);document.body.appendChild(el);el.querySelector('[data-px]').focus()}
const editOpts=(id,n)=>({text:n.text,colour:n.colour,zone:n.zone,
 onSave:p=>store.updateNote(id,n.key,{text:p.text,colour:p.colour,zone:p.zone}),
 onDelete:()=>store.deleteNote(id,n.key)});
/* walls end after 30 days unless the host chose "no expiry" */
const isEnded=c=>!!(c&&c.expiresAt&&Date.parse(c.expiresAt)<Date.now());
const isOpen=c=>!!c&&c.open&&!isEnded(c);
const statusPill=c=>isEnded(c)?'<span class="pill closed">Session ended</span>':c.open?'<span class="pill open"><i></i>Posting open</span>':'<span class="pill closed">Posting closed</span>';
const msg=(t,sub='')=>{app.innerHTML=`<div class="centre"><h2>${esc(t)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div>`};

/* =============== JOIN: phones get the posting screen; desktops get the wall with a side panel =============== */
const WIDE=matchMedia('(min-width: 900px)');
function join(id){if(WIDE.matches)return joinDesktop(id);joinPhone(id);const f=()=>{if(WIDE.matches)window.PostIt.show(app,curRoute)};WIDE.addEventListener('change',f);unsubs.push(()=>WIDE.removeEventListener('change',f))}
const IC={back:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
/* the wall's template and, in step-by-step sessions, the zone the room is on */
const tplOf=c=>NPITemplates.get(c&&c.template);
const stepOf=c=>{const T=tplOf(c);if(T.mode!=='steps'||!T.steps)return null;const i=Math.max(0,Math.min(T.steps.length-1,c.step||0));return {i,n:T.steps.length,z:T.zones.find(z=>z.k===T.steps[i])}};
function compOpts(c){const T=tplOf(c),st=stepOf(c),anon={anonymousOnly:!!caps.practice};
 if(st)return {...anon,eyebrow:`Step ${st.i+1} of ${st.n}`,question:st.z.q,sub:c.question,live:isOpen(c)?'open':'closed',zones:null,fixedZone:true,zone:st.z.k,zoneName:st.z.n,legend:T.legend||null,namesShown:showNames(c)};
 return {...anon,eyebrow:c.label||(T.zones?T.name:'Next Pattern Sense'),question:c.question,sub:T.zones?'':'One idea per note, as many as you like.',live:isOpen(c)?'open':'closed',
  zones:T.zones?T.zones.map(({k,n,q})=>({k,n,q})):null,fixedZone:false,legend:T.legend||null,namesShown:showNames(c)}}
const postTo=(id,spot)=>async p=>{const wait=moderated(CUR[id])&&!caps.host;const key=await store.addNote(id,{text:p.text,name:p.name,colour:p.colour,zone:p.zone||null,pending:wait});
 if(wait)setTimeout(()=>toast('Sent. It shows on the wall once a host approves it.'),400);
 const done=spot.done;spot.done=null;if(key&&spot.xy){const {x,y}=spot.xy;spot.xy=null;try{await store.moveNote(id,key,x,y,p.zone||null)}catch(e){}}if(key&&done)done()};
const tsCtl=()=>`<div class="tsz" role="group" aria-label="Text size"><button type="button" data-ts="-" aria-label="Smaller text">A−</button><button type="button" data-ts="+" aria-label="Larger text">A+</button></div>`;
const wireTs=(root,after)=>root.querySelectorAll('[data-ts]').forEach(b=>b.onclick=()=>{NPISticky.setTextSize(NPISticky.textSize()+(b.dataset.ts==='+'?.25:-.25));after&&after()});

/* desktop and laptop: the live wall fills the screen; the posting form slides in from the right */
function joinDesktop(id){let c=null;const spot={xy:null};NPISticky.setTextSize(NPISticky.textSize());
 app.innerHTML=`<div class="dj"><div class="djtop"><a class="btn quiet" href="${BACK.href}" id="djback">← ${BACK.label}</a><div class="djq"><p class="small" id="dl" style="margin:0"></p><h1 id="dq"></h1><p class="small" id="dsub" style="margin:4px 0 0"></p></div>
  <div class="djmeta"><span id="ds"></span><span class="small" id="dc"></span>${tsCtl()}<button class="btn quiet" id="djpr" type="button">Print</button><button class="btn solid" id="djadd" type="button">+ Add a note</button></div></div>
  <div class="djstage" id="djstage"><div class="board" id="pboard"></div></div><p class="small djhint" id="djhint"></p></div>`;
 $('#djback').onclick=e=>{e.preventDefault();goBack(BACK.href.slice(1))};wireTs(app);
 let B=null;const P=NPISticky.panel($('#djstage'),{onPost:postTo(id,spot),onToggle:o=>{$('#djadd').hidden=o;B&&B.setInset(o?Math.min(424,$('#djstage').clientWidth*.45):0)}});
 $('#djadd').onclick=()=>isOpen(c)&&P.open(compOpts(c));
 $('#djpr').onclick=()=>B&&B.print();
 B=mountBoard($('#pboard'),id,(x,vis)=>{const first=!c;c=x;if(!c){$('#dq').textContent='This wall was not found';return}const st=stepOf(c);
  $('#dl').textContent=st?`Step ${st.i+1} of ${st.n} · ${st.z.n}`:(c.label||'');$('#dq').textContent=st?st.z.q:c.question;$('#dsub').textContent=st?c.question:'';
  $('#ds').innerHTML=statusPill(c);$('#dc').textContent=vis.length+(vis.length===1?' note':' notes');
  $('#djadd').disabled=!isOpen(c);if(!isOpen(c)&&P.isOpen)P.close();P.update(compOpts(c));if(first&&isOpen(c))P.open(compOpts(c));
  $('#djhint').textContent=(c.allowMove!==false&&c.mode!=='grouped')?'Drag notes to move them; everyone sees the change. Drag empty space to move around, Ctrl + scroll or pinch to zoom.':'Drag empty space to move around, Ctrl + scroll or pinch to zoom.'},
  {wheelPan:true,onOpen:k=>{const n=B.note(k);peek(c,n,()=>P.edit(editOpts(id,n),compOpts(c)))},onAdd:(z,x,y,d)=>{if(!isOpen(c))return;const st=stepOf(c);if(st&&z&&z!==st.z.k){NPISticky.toast('This session is on '+st.z.n+' right now');return}spot.xy=x!=null?{x,y}:null;spot.done=d&&d.done;P.open(Object.assign(compOpts(c),z&&!st?{zone:z}:{}))}});
 requestAnimationFrame(()=>{if(P.isOpen)B.setInset(Math.min(424,$('#djstage').clientWidth*.45))});
}

/* phones: three views, swipe between them: Write (one sticky) · Wall (all notes as a list) · Canvas (the whole board) */
function joinPhone(id){let c=null,notes=[],limit=40,mineOnly=false,B=null;NPISticky.setTextSize(NPISticky.textSize());
 app.innerHTML=`<div class="join" id="jn"><div class="jtop"><a class="jback" href="${BACK.href}" id="jback" aria-label="Back">${IC.back}</a><div class="jtabs" role="tablist" aria-label="Views"><button role="tab" id="tW" aria-selected="true" aria-controls="pW">Write</button><button role="tab" id="tL" aria-selected="false" aria-controls="pL">Wall <span class="badge" id="cnt"></span></button><button role="tab" id="tC" aria-selected="false" aria-controls="pC">Canvas</button></div>${tsCtl()}</div>
 <div class="swipe" id="sw"><section id="pW" role="tabpanel" aria-labelledby="tW"><div id="openForm" class="pwrap"></div>
  <div class="centre" id="closedMsg" hidden><h2>Posting is closed</h2><p>Thank you for taking part. Swipe to see the wall.</p></div></section>
 <section id="pL" role="tabpanel" aria-labelledby="tL"><div class="listwrap"><div class="list" id="lst"><div class="lhead"><span class="small" id="lc" aria-live="polite"></span><button type="button" class="btn quiet" id="mine" aria-pressed="false" style="min-height:40px;padding:6px 14px">Mine</button></div><div class="lgrid" id="lg"></div><div id="sent" style="height:1px"></div></div><button type="button" class="more" id="more" hidden>More below ↓</button></div></section>
 <section id="pC" role="tabpanel" aria-labelledby="tC"><div class="board pcb" id="pcb"></div></section></div></div>`;
 const jn=$('#jn'),sw=$('#sw'),lst=$('#lst');$('#jback').onclick=e=>{e.preventDefault();goBack(BACK.href.slice(1))};
 const spotP={xy:null},postP=postTo(id,spotP);
 const comp=NPISticky.composer($('#openForm'),{onPost:async p=>{const back=!!spotP.done;await postP(p);if(back)setTimeout(()=>go(2),350)}});
 const txt=$('#openForm textarea');
 const applyTs=()=>{jn.classList.toggle('big',NPISticky.textSize()>=1.5);requestAnimationFrame(()=>checkMore&&checkMore())};wireTs(jn,applyTs);
 let tyT;txt.addEventListener('focus',()=>{clearTimeout(tyT);jn.classList.add('typing')});txt.addEventListener('blur',()=>{tyT=setTimeout(()=>jn.classList.remove('typing'),300)});
 const tabs=['tW','tL','tC'],go=i=>sw.children[i].scrollIntoView({behavior:'smooth',inline:'start',block:'nearest'});
 tabs.forEach((t,i)=>$('#'+t).onclick=()=>go(i));
 sw.addEventListener('scroll',()=>{const i=Math.round(sw.scrollLeft/sw.clientWidth);tabs.forEach((t,j)=>$('#'+t).setAttribute('aria-selected',i===j));if(i===2&&B&&!paintTop.fitted){paintTop.fitted=1;B.fit()}},{passive:true});
 const startEdit=k=>{const n=notes.find(x=>x.key===k);if(!n||!canEdit(c,n))return;go(0);comp.edit(editOpts(id,n))};
 $('#mine').onclick=()=>{mineOnly=!mineOnly;$('#mine').setAttribute('aria-pressed',mineOnly);$('#mine').classList.toggle('on',mineOnly);limit=40;paintList()};
 $('#lg').addEventListener('click',e=>{const b=e.target.closest('[data-edit]');if(b)startEdit(b.dataset.edit)});
 const moreBtn=$('#more');var checkMore;checkMore=()=>{moreBtn.hidden=lst.scrollTop+lst.clientHeight>=lst.scrollHeight-40};
 lst.addEventListener('scroll',checkMore,{passive:true});applyTs();const roL=new ResizeObserver(checkMore);roL.observe(lst);unsubs.push(()=>roL.disconnect());moreBtn.onclick=()=>lst.scrollBy({top:lst.clientHeight*.8,behavior:'smooth'});
 const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){limit+=40;paintList()}},{root:lst});io.observe($('#sent'));unsubs.push(()=>io.disconnect());
 B=mountBoard($('#pcb'),id,null,{onAdd:(z,x,y,d)=>{if(!c||!isOpen(c))return;const st=stepOf(c);if(!st&&z)comp.update({zone:z});spotP.xy=x!=null?{x,y}:null;spotP.done=d&&d.done;go(0);comp.focus()},onOpen:k=>peek(c,notes.find(n=>n.key===k),()=>startEdit(k))});
 function paintTop(){if(!c){msg('This wall was not found','Check the link or scan the code again.');return}
  comp.update(compOpts(c));$('#openForm').hidden=!isOpen(c);$('#closedMsg').hidden=isOpen(c);$('#closedMsg h2').textContent=isEnded(c)?'This session has ended':'Posting is closed'}
 function paintList(){if(!c)return;let ns=shown(c,notes).slice().reverse();if(mineOnly)ns=ns.filter(n=>n.mine);$('#cnt').textContent=shown(c,notes).length;
  $('#lg').innerHTML=listHTML(c,ns.slice(0,limit),showNames(c),mineOnly);
  $('#lc').textContent=ns.length?`${Math.min(limit,ns.length)} of ${ns.length}${mineOnly?' of yours':''}`:(mineOnly?'You have not posted yet':'No notes yet');checkMore()}
 unsubs.push(store.watchCanvas(id,x=>{CUR[id]=x;c=x;paintTop();paintList()}));
 unsubs.push(store.watchNotes(id,ns=>{notes=ns;paintList()}));
}
/* the Wall list: grouped by field or layer on canvases, by theme after AI grouping, newest first otherwise */
function listHTML(c,ns,names,mineOnly){const T=tplOf(c),card=n=>noteHTML(n,names,c,canEdit(c,n));
 const head=(t,p)=>`<div class="theme"><h3>${esc(t)}</h3>${p?`<p>${esc(p)}</p>`:''}</div>`;
 const themes=c.mode==='grouped'&&c.themes&&!mineOnly?c.themes.themes:null;
 const zoneOrder=T.zones?(T.steps||T.zones.map(z=>z.k)):null;
 const byTheme=(list,ths)=>{const by=Object.fromEntries(list.map(n=>[n.key,n]));let h='';const placed=new Set();
  ths.forEach(t=>{const tn=t.noteIds.map(k=>by[k]).filter(Boolean);tn.forEach(n=>placed.add(n.key));if(tn.length)h+=head(t.name,t.summary)+tn.map(card).join('')});
  const rest=list.filter(n=>!placed.has(n.key));if(rest.length)h+=head(ths.length?'New since grouping':'')+rest.map(card).join('');return h};
 if(zoneOrder){let h='';zoneOrder.forEach(k=>{const z=T.zones.find(x=>x.k===k),list=ns.filter(n=>n.zone===k);if(!list.length)return;
   h+=`<div class="zhead"><h3>${esc(z.n)}</h3><p>${esc(z.q)}</p></div>`+(themes?byTheme(list,themes.filter(t=>!t.zone||t.zone===k)):list.map(card).join(''))});
  const other=ns.filter(n=>!zoneOrder.includes(n.zone));if(other.length)h+=`<div class="zhead"><h3>Not placed yet</h3></div>`+other.map(card).join('');return h}
 return themes?byTheme(ns,themes):ns.map(card).join('')}
/* =============== BOARD: the live wall, shared by the room screen and the desktop view =============== */
/* Notes land in an organic scatter. When the wall allows it, anyone can drag a note; the new place is shared with everyone. */
function mountBoard(el,id,onCanvas,opts={}){ /* returns the board, so screens can adjust it */let c=null,notes=[],moves={};
 const movable=()=>!!c&&c.mode!=='grouped'&&(caps.host||c.allowMove!==false);
 const B=NPIBoard.create(el,{noteHTML:n=>noteHTML(n,c&&showNames(c)),movable,wheelPan:!!opts.wheelPan,onAdd:opts.onAdd,onOpen:opts.onOpen,canAdd:()=>!!c&&isOpen(c),pad:!caps.practice,
  onMove:(k,x,y,z,sz)=>store.moveNote(id,k,x,y,z,sz).catch(err=>{toast(err.message||'Could not move the note');throw err})});
 unsubs.push(()=>B.destroy());
 const paint=()=>{if(!c)return;const vis=shown(c,notes),T=tplOf(c),st=stepOf(c);onCanvas&&onCanvas(c,vis);
  const mv={};Object.entries(moves||{}).forEach(([k,v])=>{if(v&&(v.x>2||v.y>2))mv[k]=v});   // older walls saved 0-1 fractions: ignore those
  B.render({notes:vis,moves:mv,template:T.zones?T:null,step:st?st.i:null,seed:id,themes:c.mode==='grouped'&&c.themes?c.themes.themes:null,
   overlay:(!vis.length?`<div class="empty-wall"><div><h2>Waiting for the first note</h2><p>Notes appear here as people post them.</p></div></div>`:'')+
    (c.showTakeaways&&c.summary?`<div class="takeaways"><h3>What the room is saying</h3><p>${esc(c.summary.summary)}</p><ul>${c.summary.takeaways.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:'')})};
 unsubs.push(store.watchCanvas(id,x=>{CUR[id]=x;const was=c&&c.marking;c=x;if(!c){el.innerHTML='<div class="empty-wall"><h2>This wall was not found</h2></div>';onCanvas&&onCanvas(null,[]);return}paint();if(B.refreshMarks&&was!==c.marking)B.refreshMarks()}));
 unsubs.push(store.watchNotes(id,ns=>{notes=ns;paint()}));
 unsubs.push(store.watchMoves(id,m=>{moves=m||{};B.reconcile(moves);paint()}));
 // markings (pen, text, arrows): everyone sees them; hosts draw, and participants too when the host allows it on a private wall
 let MK=null;if(window.NPIMarks&&store.watchMarks){MK=NPIMarks.attach(B,{store,id,canDraw:()=>!!c&&!isEnded(c)&&(!!caps.host||!!caps.practice||(!!c.marking&&c.visibility!=='public')),isHost:()=>!!caps.host||!!caps.practice});
  unsubs.push(store.watchMarks(id,ms=>MK.set(ms)));unsubs.push(()=>MK.destroy())}
 const refreshMarks=()=>MK&&MK.refresh();
 B.note=k=>notes.find(n=>n.key===k);B.wall=()=>c;B.print=o=>c&&window.NPIPrint&&NPIPrint.wall(c,shown(c,notes).filter(n=>!n.pending),Object.assign({moves,marks:MK&&pref('mk-show')!=='0'?MK.list():[]},o||{}));
 B.refreshMarks=refreshMarks;
 return B;
}
const goBack=fallback=>{if(history.length>1)history.back();else location.hash=fallback};

/* =============== WALL (the room's screen: viewer only) =============== */
function wall(id){
 app.innerHTML=`<div class="wallpage" id="wp"><div class="whead"><div><a class="btn quiet back" id="wback" href="#studio">← Back</a><p class="small" id="wl" style="margin:8px 0 4px"></p><h1 id="wq"></h1><div class="wmeta"><span id="ws"></span><span class="small" id="wc"></span><span class="wsteps" id="wsteps" hidden><button class="btn quiet" data-step="-1" type="button">‹ Previous step</button><button class="btn solid" data-step="1" type="button">Next step ›</button></span></div></div>
 <div class="wside"><div class="wbtns"><button class="btn quiet" id="wqrb" type="button">QR code</button><button class="btn quiet" id="fs" type="button">Full screen</button><button class="btn quiet" id="wpr" type="button">Print</button><button class="btn solid" id="wadd" type="button">+ Add a note</button></div><div class="qrbox"><span id="wqr"></span>Scan to add your note<b class="code" id="wcode"></b></div></div></div><div class="wstage" id="wstage"><div class="board" id="pboard" aria-live="off"></div></div>
 <div class="qrpop" id="qrpop" role="dialog" aria-modal="true" aria-label="Join this wall" hidden><div class="qrcard"><button type="button" class="cclose" id="qrx" aria-label="Close">✕</button><div id="qrbig"></div><p>Scan to add your note</p><b class="code" id="qrcode2"></b></div></div></div>`;
 $('#qrbig').innerHTML=qrSVG(link('join',id));
 const qp=$('#qrpop');$('#wqrb').onclick=()=>{qp.hidden=false;$('#qrx').focus()};$('#qrx').onclick=()=>qp.hidden=true;qp.onclick=e=>{if(e.target===qp)qp.hidden=true};
 if(!(document.fullscreenEnabled&&$('#wp').requestFullscreen))$('#fs').hidden=true;
 let wB=null;const spotW={xy:null};const WP=NPISticky.panel($('#wstage'),{onPost:postTo(id,spotW),onToggle:o=>{$('#wadd').hidden=o;wB&&wB.setInset(o&&WIDE.matches?Math.min(424,$('#wstage').clientWidth*.45):0)}});
 $('#wadd').onclick=()=>{const c=wB&&wB.wall();if(isOpen(c))WP.open(compOpts(c));else toast('Posting is closed')};
 $('#wqr').innerHTML=qrSVG(link('join',id));
 $('#wpr').onclick=()=>wB&&wB.print();
 $('#wback').onclick=e=>{e.preventDefault();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});goBack('studio')};
 const esc_=e=>{if(e.key!=='Escape'||document.fullscreenElement)return;if(!$('#qrpop').hidden){$('#qrpop').hidden=true;return}if(WP.isOpen||document.querySelector('.namepop:not([hidden])'))return;goBack('studio')};addEventListener('keydown',esc_);unsubs.push(()=>removeEventListener('keydown',esc_));
 $('#fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#wp').requestFullscreen()}catch(e){toast('Full screen is not available here; use the browser\'s own full-screen key')}};
 const fsc=()=>{const f=$('#fs');if(f)f.textContent=document.fullscreenElement?'Exit full screen':'Full screen'};document.addEventListener('fullscreenchange',fsc);unsubs.push(()=>document.removeEventListener('fullscreenchange',fsc));
 let cur=null;const stepBtns=$('#wsteps');
 if(stepBtns)stepBtns.onclick=e=>{const b=e.target.closest('[data-step]');if(!b||!cur)return;const st=stepOf(cur);store.saveCanvas(id,{step:Math.max(0,Math.min(st.n-1,st.i+(+b.dataset.step)))}).catch(err=>toast(err.message||'Could not change step'))};
 wB=mountBoard($('#pboard'),id,(c,vis)=>{if(!c)return;cur=c;WP.update(compOpts(c));$('#wadd').disabled=!isOpen(c);const st=stepOf(c);$('#wl').textContent=st?`Step ${st.i+1} of ${st.n} · ${st.z.n}`:(c.label||'');$('#wq').textContent=st?st.z.q:c.question;
  if(stepBtns){stepBtns.hidden=!st||!caps.host;if(st){stepBtns.querySelector('[data-step="-1"]').disabled=st.i===0;stepBtns.querySelector('[data-step="1"]').disabled=st.i===st.n-1}}$('#ws').innerHTML=statusPill(c);$('#wc').textContent=vis.length+(vis.length===1?' note':' notes');$('#wcode').textContent=c.code?'or enter code '+c.code:'';$('#qrcode2').textContent=c.code||''},{wheelPan:true,onOpen:k=>{const n=wB.note(k),c=wB.wall();peek(c,n,()=>WP.edit(editOpts(id,n),compOpts(c)))},onAdd:(z,x,y,d)=>{const c=wB.wall();if(!isOpen(c))return;const st=stepOf(c);spotW.xy=x!=null?{x,y}:null;spotW.done=d&&d.done;WP.open(Object.assign(compOpts(c),z&&!st?{zone:z}:{}))}});
}

/* =============== PUBLIC VIEW (never names): anyone with the page can read it and, while posting is open, add a note.
   On a checked wall (public walls by default) new notes wait for a host before anyone else sees them. =============== */
function view(id){let c=null,notes=[],VP=null;
 app.innerHTML=`<div id="vnote"></div><div class="pview"><a class="btn quiet" href="#postit" id="vback">← Next Pattern Sense</a><div id="vhead"></div><div id="vbody"></div></div>`;
 const spot={xy:null};
 const paint=()=>{if(!c){app.querySelector('.pview').innerHTML='<p class="small" style="padding:40px 0">This wall was not found.</p>';return}
  // private walls: the page works for anyone who has its long link (like the join link); names are never shown here
  if(!VP)VP=NPISticky.panel(document.body,{onPost:postTo(id,spot),onToggle:o=>{const b=$('#vadd');if(b)b.hidden=o}});
  VP.update(compOpts(c));
  const vis=shown(c,notes),live=vis.filter(n=>!n.pending),mine=vis.filter(n=>n.pending),by=Object.fromEntries(live.map(n=>[n.key,n]));
  $('#vnote').innerHTML=c.visibility!=='public'&&caps.host?'<div class="notice">This wall is private: only people with this page’s link can see it. Names are never shown here.</div>':'';
  $('#vhead').innerHTML=`<p class="small" style="margin:24px 0 4px">${esc(c.label||'')}</p><h1 style="font-size:clamp(30px,4vw,46px)">${esc(c.question)}</h1>
   <div class="vbar"><p class="small" style="margin:0">${statusPill(c)} ${live.length} ${live.length===1?'note':'notes'} · names are never shown${moderated(c)?' · notes are checked before they show':''}</p>
   <div class="controls">${isOpen(c)?'<button class="btn solid" id="vadd" type="button">+ Add a note</button>':''}<button class="btn quiet" id="vprint" type="button">Print</button></div></div>`;
  if($('#vadd'))$('#vadd').onclick=()=>VP.open(compOpts(c));
  $('#vprint').onclick=()=>window.NPIPrint&&NPIPrint.wall(c,live,{});
  let body=mine.length?`<div class="panel vmine"><h3 style="font-size:18px">Your notes waiting for approval</h3><div class="vgrid">${mine.map(n=>noteHTML(n,false)).join('')}</div></div>`:'';
  if(c.themes){const used=new Set();c.themes.themes.forEach(t=>{const ns=t.noteIds.map(k=>by[k]).filter(Boolean);ns.forEach(n=>used.add(n.key));if(ns.length)body+=`<h2 style="font-size:22px;margin-top:22px">${esc(t.name)}</h2><p style="margin:0">${esc(t.summary)}</p><div class="vgrid">${ns.map(n=>noteHTML(n,false)).join('')}</div>`});
   const rest=live.filter(n=>!used.has(n.key));if(rest.length)body+=`<h2 style="font-size:22px;margin-top:22px">New since the themes</h2><div class="vgrid">${rest.map(n=>noteHTML(n,false)).join('')}</div>`}
  else body+=`<div class="vgrid">${live.map(n=>noteHTML(n,false)).join('')}</div>`;
  $('#vbody').innerHTML=`${c.summary?`<div class="panel" style="margin:18px 0"><h2 style="font-size:20px">What people said</h2><p>${esc(c.summary.summary)}</p><ul>${c.summary.takeaways.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:''}${body}`};
 unsubs.push(store.watchCanvas(id,x=>{CUR[id]=x;c=x;paint()}));unsubs.push(store.watchNotes(id,ns=>{notes=ns;paint()}));
 unsubs.push(()=>{if(VP){VP.close&&VP.close();document.querySelectorAll('body>.cpanel').forEach(p=>p.remove());VP=null}});
}

/* =============== HOST =============== */
function host(kind){kind=kind||'walls';const canv=kind==='canvases',ofKind=x=>canv?(x.template&&x.template!=='blank'):(!x.template||x.template==='blank');
 let list=[],cur=pref('cur-'+kind)||null,c=null,notes=[],uC=null,uN=null,busy='',hostEd=null,armed={k:'',t:0};
 const isArmed=k=>armed.k===k+':'+cur&&Date.now()-armed.t<4000;
 const sw=(id,on,t,sub)=>`<button type="button" class="swr" role="switch" id="${id}" aria-checked="${!!on}"><span><b>${t}</b><small>${esc(sub)}</small></span><i aria-hidden="true"></i></button>`;
 if(!caps.host){app.innerHTML=`<div class="host"><header>${brand}<a class="btn quiet" href="#home" style="margin-left:auto">Back</a></header><main style="grid-template-columns:minmax(0,520px);justify-content:center"><div class="panel"><h2>Host sign-in</h2>${store.mode==='api'?`<p>For Next Pattern Intel hosts only.</p><form id="lg" class="field" style="gap:10px"><label for="em">Username or email</label><input id="em" autocomplete="username" autocapitalize="none" spellcheck="false" required><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required><button class="btn solid">Sign in</button></form>`:'<p>In this preview, hosting is open to the owner and editors of this page only. On the live site, hosts sign in here with a username and password.</p><p>To take part in a session, scan the QR code shown in the room.</p>'}</div></main></div>`;
  const lg=$('#lg');if(lg)lg.onsubmit=async e=>{e.preventDefault();try{await store.login($('#em').value,$('#pw').value);caps=await store.init();dispatchEvent(new Event('hashchange'))}catch(err){toast(err.message||'Sign-in failed')}};return}
 app.innerHTML=`<div class="host">${store.label?`<div class="notice" style="border-radius:12px;margin-bottom:14px">${esc(store.label)}</div>`:''}
 <div class="wtop panel"><div class="wpick"><label for="wsel">${canv?'Canvas session':'Wall'}</label><select id="wsel"><option>Loading…</option></select><span class="small" id="wcount"></span></div><button class="btn solid" type="button" id="nwb" aria-expanded="false">${canv?'+ New canvas session':'+ New wall'}</button>
 <form id="nc" class="field wnew" style="gap:10px" hidden>${canv?`<label for="nt">Canvas</label><select id="nt">${NPITemplates.list.filter(t=>t.id!=='blank').map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>`:'<input type="hidden" id="nt" value="blank">'}<p class="small" id="ntab" style="margin:0"></p><label for="nq" id="nql">The question</label><textarea id="nq" rows="3" maxlength="200" required placeholder="e.g. What slows your team down most?"></textarea><label for="nl">Session name <span class="small">(optional)</span></label><input id="nl" maxlength="80" placeholder="e.g. Operational reality, 1-hour session">${canv?'<label for="ncase">Case file <span class="small">(optional: the session appears in it and on the client’s private link)</span></label><select id="ncase"><option value="">None</option></select>':''}<label class="keepck"><input type="checkbox" id="nk"> Keep until I delete it <span class="small">(otherwise the wall ends after 30 days)</span></label><div class="controls"><button class="btn solid">Create wall</button><button class="btn quiet" type="button" id="ncx">Cancel</button></div></form></div><div class="wlist" id="wlist" role="listbox" aria-label="${canv?'Canvas sessions':'Walls'}"></div><section id="pane"></section></div>`;
 if(canv&&window.NPICases&&NPICases.openCases)NPICases.openCases().then(cs=>{const s=$('#ncase');if(s)s.innerHTML='<option value="">None</option>'+cs.map(x=>`<option value="${esc(x.id)}">${esc(x.org||'Anonymised case')}</option>`).join('')}).catch(()=>{});
 const tAbout=()=>{const T=NPITemplates.get($('#nt').value);$('#ntab').textContent=T.about;$('#nql').textContent=T.id==='blank'?'The question':'Title for this session';$('#nq').placeholder=T.id==='blank'?'e.g. What slows your team down most?':'e.g. '+T.name+': client services team'};$('#nt').onchange=tAbout;tAbout();
 $('#nc').onsubmit=async e=>{e.preventDefault();const q=$('#nq').value.trim();if(!q)return;try{const id=await store.createCanvas(q,$('#nl').value.trim(),$('#nt').value,{keep:$('#nk').checked});const cs=$('#ncase')&&$('#ncase').value;if(cs&&window.NPICases)await NPICases.linkWall(cs,id).catch(()=>{});showNew(false);$('#nq').value='';$('#nl').value='';pick(id)}catch(err){toast(err.message||'Could not create the wall')}};
 // the wall picker at the top: every wall in one list; the chosen wall's panels follow below
 const showNew=on=>{$('#nc').hidden=!on;$('#nwb').setAttribute('aria-expanded',on);$('#nwb').textContent=on?'Close':(canv?'+ New canvas session':'+ New wall');if(on)$('#nq').focus()};
 $('#nwb').onclick=()=>showNew($('#nc').hidden);$('#ncx').onclick=()=>showNew(false);
 const paintList=()=>{const sel=$('#wsel');if(!sel)return;
  sel.innerHTML=list.length?list.map(x=>`<option value="${esc(x.id)}" ${x.id===cur?'selected':''}>${esc(x.question)} · ${x.open?'Open':'Closed'} · ${x.visibility==='public'?'Public':'Private'}${x.template&&x.template!=='blank'?' · '+esc(NPITemplates.get(x.template).name):''}</option>`).join(''):'<option value="">No walls yet</option>';
  sel.disabled=!list.length;$('#wcount').textContent=list.length?list.length+(canv?(list.length===1?' session':' sessions'):(list.length===1?' wall':' walls')):(canv?'Create your first canvas session':'Create your first wall');
  sel.onchange=()=>sel.value&&pick(sel.value);
  // every wall as a row: click to manage it here, double-click to open its board
  const wl=$('#wlist');if(wl){wl.hidden=list.length<2;wl.innerHTML=list.map(x=>`<button type="button" role="option" class="wrow${x.id===cur?' on':''}" data-w="${esc(x.id)}" aria-selected="${x.id===cur}" title="Click to manage · double-click to open the board"><b>${esc(x.question)}</b><span>${esc(x.code||'')} · ${x.open?'Open':'Closed'} · ${x.visibility==='public'?'Public':'Private'}${x.template&&x.template!=='blank'?' · '+esc(NPITemplates.get(x.template).name):''}</span></button>`).join('');
   wl.querySelectorAll('[data-w]').forEach(b=>{b.onclick=()=>{if(b.dataset.w!==cur)pick(b.dataset.w)};b.ondblclick=()=>window.open('#wall-'+b.dataset.w,'_blank','noopener')})}};
 unsubs.push(store.watchCanvases(xs=>{list=xs.filter(ofKind);if(!list.length)showNew(true);if((!cur||!list.some(x=>x.id===cur))&&list[0])pick(list[0].id);else if(cur&&!uC&&list.some(x=>x.id===cur))pick(cur);paintList()}));
 function pick(id){cur=id;pref('cur-'+kind,id);paintList();uC&&uC();uN&&uN();uC=store.watchCanvas(id,x=>{CUR[id]=x;c=x;paint()});uN=store.watchNotes(id,ns=>{notes=ns;paint()});unsubs.push(uC,uN)}
 const save=async p=>{try{await store.saveCanvas(cur,p)}catch(err){toast(err.message||'Could not save')}};
 async function copy(t,m){try{await navigator.clipboard.writeText(t);toast(m)}catch(e){toast('Copying is blocked here')}}
 function paint(){const P=$('#pane');if(!c){P.innerHTML='';return}if(!c.code&&!paint.coding){paint.coding=1;save({code:'NPI-'+String(1000+Math.floor(Math.random()*9000))}).finally(()=>paint.coding=0)}const hid=c.hidden||[],waiting=notes.filter(n=>n.pending&&!hid.includes(n.key)),posted=notes.filter(n=>!n.pending||hid.includes(n.key)),vis=shown(c,notes).filter(n=>!n.pending),people=new Map();
  notes.forEach(n=>{const p=people.get(n.by)||{names:new Set(),count:0};p.count++;if(n.name)p.names.add(n.name);people.set(n.by,p)});
  const named=[...people.values()].filter(p=>p.names.size),anon=people.size-named.length,th=c.themes,sm=c.summary,newSince=r=>r?vis.length-r.count:0;
  P.innerHTML=`<div class="panel" style="margin-bottom:18px">${c.label?`<p class="small" style="margin:0 0 4px">${esc(c.label)}</p>`:''}<h2 style="font-size:28px">${esc(c.question)}</h2>
   <p style="margin:8px 0 0">${statusPill(c)}</p>
   <div class="switches">${sw('hOpen',c.open,'Posting open',c.open?'People can add notes now':'Nobody can add notes')}${sw('hVis',c.visibility==='public','Public',c.visibility==='public'?'A Community Signal: listed on Next Pattern Sense for anyone to answer. Names are never shown.':'Only people with the code or link can join. Names show.')}${sw('hMove',c.allowMove!==false,'People can move notes',c.allowMove!==false?'Anyone can drag notes on the wall':'Only hosts move notes')}${sw('hMod',moderated(c),'Check notes before they show',moderated(c)?'New notes wait for a host to approve them':'Notes show as soon as they are posted')}${c.visibility!=='public'?sw('hMark',!!c.marking,'People can mark up the board',c.marking?'Anyone in the session can draw, type and add arrows':'Only hosts draw, type and add arrows'):''}${sw('hKeep',!c.expiresAt,'No expiry',c.expiresAt?(isEnded(c)?'Ended on ':'Ends on ')+new Date(c.expiresAt).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'Kept until you delete it')}</div>
   <p class="small" style="margin:10px 0 0">Canvas: <b>${esc(tplOf(c).name)}</b></p>
   ${stepOf(c)?(st=>`<div class="stepbar"><div><span class="small">Step ${st.i+1} of ${st.n}</span><b>${esc(st.z.n)}</b><span>${esc(st.z.q)}</span></div><button class="btn quiet" id="hPrev" ${st.i===0?'disabled':''}>‹ Previous</button><button class="btn solid" id="hNext" ${st.i===st.n-1?'disabled':''}>Next step ›</button></div>`)(stepOf(c)):''}</div>
  <div class="grid2"><div class="panel"><h3>Share</h3><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div class="qrw">${qrSVG(link('join',c.id))}</div><div style="flex:1 1 180px"><p class="small" style="margin:0 0 6px">Phones scan the QR code. People at a computer go to Next Pattern Sense and type the code:</p><p class="bigcode">${esc(c.code||'')}</p><p class="small" style="margin:0">${c.visibility==='public'?'Public: also listed under Community Signals.':'Private: only people with the code or link can join.'}</p></div></div>
   <div class="links"><div class="link"><b>Join link</b><button class="btn quiet" data-copy="${esc(link('join',c.id))}">Copy</button><a class="btn quiet" href="#join-${esc(c.id)}" target="_blank" rel="noopener">Open</a><code>${esc(link('join',c.id))}</code></div>
   <div class="link"><b>Wall</b><a class="btn solid" href="#wall-${esc(c.id)}" target="_blank" rel="noopener">Open full-screen wall</a><code>${esc(link('wall',c.id))}</code></div>
   <div class="link"><b>${c.visibility==='public'?'Public page':'Shareable page'}</b><button class="btn quiet" data-copy="${esc(link('view',c.id))}">Copy</button><a class="btn quiet" href="#view-${esc(c.id)}" target="_blank" rel="noopener">Open</a><code>${esc(link('view',c.id))}</code></div><p class="small" style="margin:0">${c.visibility==='public'?'Also listed under Community Signals.':'Not listed anywhere: only people with the link can open it.'} Names are never shown on this page.</p></div></div>
   <div class="panel"><h3>Who is taking part</h3><p style="margin:0"><b style="color:var(--ink);font-size:28px">${people.size}</b> ${people.size===1?'person has':'people have'} posted <b style="color:var(--ink)">${notes.length}</b> ${notes.length===1?'note':'notes'}.</p>
   <div class="people">${named.map(p=>`<span>${esc([...p.names].join(' / '))} · ${p.count}</span>`).join('')}${anon?`<span>Anonymous · ${anon} ${anon===1?'person':'people'}</span>`:''}</div><p class="small" style="margin-top:10px">Only hosts see this.</p></div></div>
  <div class="grid2"><div class="panel"><h3>AI theme generation</h3><p class="small" style="margin-top:-2px">Groups the notes into themes. The wall can then arrange itself by theme.</p>
   <div class="controls"><button class="btn solid" id="aiT" ${vis.length<3||busy||!caps.ai?'disabled':''}>${busy==='themes'?'<span class="spin"></span> Grouping':th?'Regroup':'Generate themes'}</button>${th?`<button class="btn ${c.mode==='grouped'?'on':'quiet'}" id="hMode">${c.mode==='grouped'?'Wall: by theme':'Wall: free layout'}</button>`:''}</div>
   ${th?`<p class="small">Grouped ${th.count} notes${newSince(th)>0?` · ${newSince(th)} new since`:''}</p><div class="res">${th.themes.map(t=>`<div class="t"><b>${esc(t.name)}</b> <span class="small">${t.noteIds.length} ${t.noteIds.length===1?'note':'notes'}</span><div>${esc(t.summary)}</div></div>`).join('')}</div>`:''}</div>
   <div class="panel"><h3>AI synthesis</h3><p class="small" style="margin-top:-2px">A short summary, key takeaways and notable notes. Names are never sent to the AI.</p>
   <div class="controls"><button class="btn solid" id="aiS" ${vis.length<3||busy||!caps.ai?'disabled':''}>${busy==='summary'?'<span class="spin"></span> Writing':sm?'Rewrite':'Write synthesis'}</button>${sm?`<button class="btn ${c.showTakeaways?'on':'quiet'}" id="hTk">${c.showTakeaways?'On the wall':'Show on wall'}</button>`:''}</div>
   ${!caps.ai?'<p class="small">AI is not connected in this preview.</p>':vis.length<3?'<p class="small">Needs at least 3 notes.</p>':''}
   ${sm?`<p class="small">Written from ${sm.count} notes${newSince(sm)>0?` · ${newSince(sm)} new since`:''}</p><div class="res"><div class="t">${esc(sm.summary)}</div><div class="t"><b>Key takeaways</b><ul style="margin:6px 0 0;padding-left:1.1em">${sm.takeaways.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>${sm.quotes.length?`<div class="t"><b>Notable notes</b><ul style="margin:6px 0 0;padding-left:1.1em">${sm.quotes.map(k=>notes.find(n=>n.key===k)).filter(Boolean).map(n=>`<li>“${esc(n.text)}”</li>`).join('')}</ul></div>`:''}</div>`:''}</div></div>
  ${waiting.length?`<div class="panel waitp"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center"><h3 style="margin:0">Waiting for approval (${waiting.length})</h3><div class="controls"><button class="btn solid" id="apAll">Approve all</button></div></div><p class="small" style="margin:6px 0 10px">Only hosts see these. Approve what belongs on the wall; hide the rest.</p>
   <div class="ncards">${waiting.map(n=>`<div class="ncard ${COLS.includes(n.colour)?n.colour:'c1'}"><p>${esc(n.text)}</p><div class="nmeta"><span>${esc(n.name||'Anonymous')} · ${esc(String(n.at||'').replace('T',' ').slice(11,16))}</span><span><button class="btn solid" data-appr="${esc(n.key)}">Approve</button><button class="btn quiet" data-hide="${esc(n.key)}">Hide</button></span></div></div>`).join('')}</div></div>`:''}
  <div class="panel"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center"><h3 style="margin:0">Notes (${posted.length})</h3><div class="controls"><button class="btn quiet" id="hPrint">Print</button><button class="btn quiet" id="xCsv">Copy as CSV</button><button class="btn quiet" id="xJson">Copy as JSON</button></div></div>
   <div class="ncards">${posted.slice().reverse().map(n=>`<div class="ncard ${COLS.includes(n.colour)?n.colour:'c1'} ${hid.includes(n.key)?'hid':''}"><p>${esc(n.text)}</p><div class="nmeta"><span>${esc(n.name||'Anonymous')} · ${esc(String(n.at||'').replace('T',' ').slice(11,16))}${tplOf(c).zones&&n.zone?' · '+esc((tplOf(c).zones.find(z=>z.k===n.zone)||{}).n||''):''}</span><span><button class="btn quiet" data-hedit="${esc(n.key)}">Edit</button><button class="btn quiet" data-hide="${esc(n.key)}">${hid.includes(n.key)?'Show':'Hide'}</button></span></div></div>`).join('')||'<p class="small">No notes yet. Open the join link on your phone to add one.</p>'}</div></div>
  <div class="panel wdanger"><h3>Clear or delete</h3><p class="small" style="margin:-2px 0 12px">For a ${canv?'session':'wall'} you no longer need. Neither can be undone.</p>
   <div class="wdrow"><div><b>Clear the ${canv?'session':'wall'}</b><span>Removes every note, drawing, arrow and AI result. The question, code and settings stay, so you can run it again.</span></div><button type="button" class="btn quiet${isArmed('clear')?' armed':''}" id="hClear">${isArmed('clear')?'Tap again to confirm':'Clear the '+(canv?'session':'wall')}</button></div>
   <div class="wdrow"><div><b>Delete the ${canv?'session':'wall'}</b><span>Removes the ${canv?'session':'wall'} and everything on it for good, and takes it out of any case file. Its join link and code stop working.</span></div><button type="button" class="btn wdel${isArmed('del')?' armed':''}" id="hDel">${isArmed('del')?'Tap again to confirm':'Delete the '+(canv?'session':'wall')}</button></div></div>`;
  // two taps: the first arms the button for four seconds (kept across the pane's refreshes)
  const arm=(k,b,label,go)=>{b.onclick=async()=>{if(!isArmed(k)){armed={k:k+':'+cur,t:Date.now()};b.textContent='Tap again to confirm';b.classList.add('armed');setTimeout(()=>{const x=$(b.id==='hClear'?'#hClear':'#hDel');if(x&&!isArmed(k)&&!x.disabled){x.textContent=label;x.classList.remove('armed')}},4100);return}
   armed={k:'',t:0};b.disabled=true;b.textContent='Working…';try{await go()}catch(err){toast(err.message||'That did not work');b.disabled=false;b.textContent=label;b.classList.remove('armed')}}};
  const wn=canv?'session':'wall';
  arm('clear',$('#hClear'),'Clear the '+wn,async()=>{await store.clearCanvas(cur);toast(canv?'Session cleared':'Wall cleared');if(store.mode==='local')paint()});
  arm('del',$('#hDel'),'Delete the '+wn,async()=>{const id=cur;uC&&uC();uN&&uN();uC=uN=null;await store.deleteCanvas(id);delete CUR[id];cur=null;c=null;pref('cur-'+kind,'');list=list.filter(x=>x.id!==id);paint();paintList();if(list[0])pick(list[0].id);else showNew(true);toast(canv?'Session deleted':'Wall deleted')});
  $('#hOpen').onclick=()=>save({open:!c.open});
  $('#hMod').onclick=()=>save({moderate:!moderated(c)});
  $('#hPrint').onclick=()=>{let done=false,un=null;un=store.watchMoves(cur,m=>{if(done)return;done=true;setTimeout(()=>un&&un(),0);const mv={};Object.entries(m||{}).forEach(([k,v])=>{if(v&&(v.x>2||v.y>2))mv[k]=v});NPIPrint.wall(c,vis,{moves:mv})})};
  P.querySelectorAll('[data-appr]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await store.approveNote(cur,b.dataset.appr)}catch(e){toast(e.message||'Could not approve')}});
  if($('#apAll'))$('#apAll').onclick=async()=>{const ks=waiting.map(n=>n.key);for(const k of ks){try{await store.approveNote(cur,k)}catch(e){}}toast(ks.length+(ks.length===1?' note':' notes')+' approved')};
  $('#hVis').onclick=()=>save(c.visibility==='public'?{visibility:'private'}:{visibility:'public',marking:false});
  $('#hMove').onclick=()=>save({allowMove:c.allowMove===false});
  if($('#hMark'))$('#hMark').onclick=()=>save({marking:!c.marking});
  $('#hKeep').onclick=()=>save({expiresAt:c.expiresAt?null:new Date(Date.now()+30*864e5).toISOString()});
  if($('#hNext')){const st=stepOf(c);$('#hNext').onclick=()=>save({step:st.i+1});$('#hPrev').onclick=()=>save({step:st.i-1})}
  if($('#hMode'))$('#hMode').onclick=()=>save({mode:c.mode==='grouped'?'free':'grouped'});
  if($('#hTk'))$('#hTk').onclick=()=>save({showTakeaways:!c.showTakeaways});
  P.querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>{const k=b.dataset.hide;save({hidden:hid.includes(k)?hid.filter(x=>x!==k):[...hid,k]})});
  P.querySelectorAll('[data-hedit]').forEach(b=>b.onclick=()=>{const n=notes.find(x=>x.key===b.dataset.hedit);if(!n)return;if(!hostEd){hostEd=NPISticky.panel(document.body,{})}const eo=editOpts(cur,n);hostEd.update(compOpts(c));hostEd.edit({...eo,onSave:async p=>{await eo.onSave(p);setTimeout(()=>hostEd.close(),300)},onDelete:async()=>{await eo.onDelete();setTimeout(()=>hostEd.close(),300)}},compOpts(c))});
  P.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>copy(b.dataset.copy,'Link copied'));
  const themeOf=k=>((th&&th.themes.find(t=>t.noteIds.includes(k)))||{}).name||'';
  const rows=()=>notes.map(n=>({text:n.text,name:n.name||'',colour:n.colour,theme:themeOf(n.key),hidden:hid.includes(n.key),createdAt:n.at}));
  $('#xJson').onclick=()=>copy(JSON.stringify({question:c.question,session:c.label,visibility:c.visibility,themes:th,synthesis:sm,notes:rows()},null,2),'JSON copied');
  $('#xCsv').onclick=()=>{const q=v=>'"'+String(v).replace(/"/g,'""')+'"';copy(['text,name,theme,hidden,createdAt',...rows().map(r=>[r.text,r.name,r.theme,r.hidden,r.createdAt].map(q).join(','))].join('\n'),'CSV copied')};
  const run=async kind=>{busy=kind;paint();try{const use=shown(c,notes);const res=await Promise.race([store.ai(kind,c,use),new Promise((_,rej)=>setTimeout(()=>rej(new Error('The AI took too long. Try again.')),120000))]);
   await save(kind==='themes'?{themes:res,mode:'grouped'}:{summary:res});toast(kind==='themes'?'Themes ready; the wall is grouped by theme':'Synthesis ready')}catch(err){toast(err.message||'The AI could not run. Try again.')}busy='';paint()};
  $('#aiT').onclick=()=>run('themes');$('#aiS').onclick=()=>run('summary')}
}



/* =============== DOORS on the Next Pattern Sense page: join by code, public walls, host sign-in =============== */
function doors(){app.innerHTML=`<div class="doors">
 <div class="panel"><h3>Join a session</h3><p>Type the code shown under the QR code in the room.</p><form id="dj" class="joincode"><input id="dcode" placeholder="NPI-4821" aria-label="Session code" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button class="btn solid">Join</button></form><p class="small" id="derr" role="alert"></p></div>
 <div class="panel"><h3>Community Signals</h3><p>Public questions anyone can answer. Notes are checked before they show, and names are never shown.</p><div id="dpub" class="publist"><p class="small">Loading…</p></div></div>
 <div class="panel"><h3>Hosting a session?</h3><p>Valentin and Oksana create and run walls in Next Pattern Studio.</p><a class="btn" href="#studio">Host sign-in</a></div></div>`;
 $('#dj').onsubmit=async e=>{e.preventDefault();$('#derr').textContent='';const id=await store.findByCode($('#dcode').value);if(id)location.hash='join-'+id;else $('#derr').textContent='No session found with that code. Check it and try again.'};
 unsubs.push(store.watchPublic(xs=>{const el=$('#dpub');if(!el)return;xs=(xs||[]).filter(x=>!isEnded(x)).sort((p,q)=>String(q.createdAt).localeCompare(String(p.createdAt)));
  el.innerHTML=xs.length?xs.slice(0,12).map(x=>`<a href="#view-${esc(x.id)}"><b>${esc(x.question)}</b><span class="small">${esc(x.label||'')}${x.label?' · ':''}${x.open?'Open now':'Closed'}</span></a>`).join(''):'<p class="small">No open questions right now.</p>'}));
}

/* =============== exports for the site's router =============== */
const ready=(async()=>{store=mainStore=await NPIStore.open();caps=mainCaps=await store.init();if(window.NPITemplates&&NPITemplates.load)await NPITemplates.load(store);return caps})();
const isBare=h=>h.startsWith('wall-')||((h.startsWith('join-')||h.startsWith('try-'))&&!WIDE.matches);
/* practice canvases (Canvas page): the same three views, kept in this browser only */
let BACK={href:'#postit',label:'Next Pattern Sense'},mainStore=null,mainCaps=null,pStore=null,curRoute='';
const practiceStore=()=>pStore||(pStore=NPIStore.practice());
async function practiceWall(tid){await practiceSweep();const ps=practiceStore(),T=NPITemplates.get(tid);let ids={};try{ids=JSON.parse(pref('practice-ids')||'{}')}catch(e){}
 if(!ids[tid]){ids[tid]=await ps.createCanvas(T.name,'Your canvas · only on this device',tid,{keep:true});pref('practice-ids',JSON.stringify(ids))}return ids[tid]}
// a practice canvas is the visitor's own: it lives only in this browser. Unless they keep it, it is cleared after 30 days without use.
const PDAYS=30,pIds=()=>{try{return JSON.parse(pref('practice-ids')||'{}')}catch(e){return {}}},pMeta=()=>{try{return JSON.parse(pref('practice-meta')||'{}')}catch(e){return {}}};
const practiceInfo=tid=>{const m=pMeta()[tid]||{};return {keep:!!m.keep,t:m.t||Date.now(),until:(m.t||Date.now())+PDAYS*864e5,q:m.q||'',step:m.step||0}};
const practiceSet=(tid,patch)=>{const m=pMeta();m[tid]={...(m[tid]||{t:Date.now()}),...patch};pref('practice-meta',JSON.stringify(m))};
const practiceTouch=tid=>practiceSet(tid,{t:Date.now()});
async function practiceSweep(){const ps=practiceStore(),ids=pIds(),m=pMeta(),now=Date.now();let ch=false;
 for(const [tid,id] of Object.entries(ids)){const x=m[tid]||{};if(x.keep)continue;if(!x.t){m[tid]={...x,t:now};ch=true;continue}
  if(now-x.t>PDAYS*864e5){try{await ps.deleteCanvas(id)}catch(e){}delete ids[tid];delete m[tid];ch=true}}
 if(ch){pref('practice-ids',JSON.stringify(ids));pref('practice-meta',JSON.stringify(m))}}
async function practiceClear(tid){const ids=pIds();if(ids[tid]){try{await practiceStore().clearCanvas(ids[tid])}catch(e){}}const m=pMeta();m[tid]={t:Date.now()};pref('practice-meta',JSON.stringify(m))}
async function practice(tid){practiceTouch(tid);store=practiceStore();caps={host:false,ai:false,signedIn:true,practice:true};const T=NPITemplates.get(tid);BACK=T&&T.public?{href:'#canvas-'+tid,label:T.name}:{href:'#canvas',label:'Canvases'};join(await practiceWall(tid))}
window.PostIt={ready,isBare,practiceStore,practiceWall,practiceInfo,practiceSet,practiceTouch,practiceSweep,practiceClear,
 get caps(){return caps},get store(){return store},get main(){return mainStore},get mainCaps(){return mainCaps},
 async login(u,p){store=mainStore;await store.login(u,p);caps=mainCaps=await store.init();return caps},
 async logout(){store=mainStore;if(store.logout)await store.logout();caps=mainCaps=await store.init();return caps},
 show(el,h){stop();app=el;curRoute=h;document.documentElement.style.removeProperty('--ts');
  if(mainStore){store=mainStore;caps=mainCaps}BACK={href:'#postit',label:'Next Pattern Sense'};
  document.body.classList.toggle('bare',isBare(h));
  if(h.startsWith('try-'))return practice(h.slice(4));
  if(store.mode==='artifact'&&!caps.signedIn){msg('Sign in to claude.ai to use this preview');return}
  
  if(h.startsWith('join-'))return join(h.slice(5));if(h.startsWith('wall-'))return wall(h.slice(5));if(h.startsWith('view-'))return view(h.slice(5));if(h==='host')return host('walls');if(h==='host-canvases')return host('canvases');if(h==='doors')return doors()},
 stop};
})();
