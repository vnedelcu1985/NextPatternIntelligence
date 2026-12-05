/* Next Pattern Intelligence · shared sticky and posting form.
   One place for the sticky look, colours, text size, "Posting as" name and the Post button.
   Used by Next Pattern Sticky (phones, desktop panel) and the Next Pattern Canvas.

   NPISticky.composer(el, options)  -> form drawn inside el (phone: full screen)
   NPISticky.panel(container, options) -> form in a panel that slides in from the right
                                          (full screen on phones), with open()/close()
   options:
     eyebrow, question, sub      header text (plain text)
     live                        'open' | 'closed' | ''   (shows a Live / Closed pill)
     zones   [{k,n,q}]           show a "Where does this belong?" choice
     zone                        chosen zone key
     fixedZone                   true: zone is set by the board or the step; no choice shown
     legend  {c2:'Friction',...} colours with meanings (only these colours are offered)
     anonymousOnly               true: no "Posting as" line (the canvas)
     namesShown                  false on public walls (changes the privacy line)
     closable                    show a close button
     onPost  async ({text,colour,zone,name}) -> may throw Error(message)
     onClose ()
*/
(function () {
  const COLS = ['c1', 'c2', 'c3', 'c4', 'c5'];
  const CNAMES = { c1: 'Yellow', c2: 'Coral', c3: 'Teal', c4: 'Blue', c5: 'Lilac' };
  const MAXN = 280;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('npi-' + k); localStorage.setItem('npi-' + k, v); } catch (e) { return null; } };
  const IC = {
    send: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    pen: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };
  let toastT;
  function toast(t) {
    let el = document.getElementById('npiToast');
    if (!el) { el = document.createElement('div'); el.id = 'npiToast'; el.className = 'stoast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }
  const textSize = () => +(pref('ts') || 1);
  function setTextSize(v) { v = Math.max(1, Math.min(1.75, +v.toFixed(2))); pref('ts', v); document.documentElement.style.setProperty('--ts', v); return v; }

  function composer(el, o) {
    o = Object.assign({ live: '', zones: null, legend: null }, o);
    let allowed = COLS, col = COLS.includes(pref('col')) ? pref('col') : 'c1', legendKey = null;
    let zone = o.zone || '';
    const uid = 'c' + Math.random().toString(36).slice(2, 7);
    el.innerHTML = `<div class="comp" id="${uid}">
      ${o.closable ? `<button type="button" class="cclose" aria-label="Close">${IC.x}</button>` : ''}
      <div class="chead"><div class="eyebrow"><span class="ceb"></span><span class="clive"></span></div><h2 class="cq"></h2><p class="csub"></p></div>
      <div class="zline"><span class="plab">Goes in</span><button type="button" class="zbtn" aria-haspopup="dialog"><b class="zname"></b><span class="zcar" aria-hidden="true">▾</span></button></div>
      <div class="editbar" hidden><span>Editing your note</span><button type="button" class="ecancel">Cancel</button></div>
      <div class="sticky ${col}"><textarea maxlength="${MAXN}" placeholder="Write one thought…" aria-label="Your note"></textarea>
        <span class="clegend" hidden></span><div class="sbar"><span class="cslot"></span><span class="ccount">0/${MAXN}</span></div></div>

      <button type="button" class="asline">Posting as <b class="asname"></b><span class="aschg">${IC.pen} Change</span></button>
      <div class="postbar"><button type="button" class="btn solid post">Post note ${IC.send}</button><button type="button" class="edel" hidden>Delete note</button><p class="disc"></p></div>
      <div class="namepop zpop" role="dialog" aria-modal="true" aria-label="Where does this belong?" hidden><div class="npbox"><h3>Where does this belong?</h3><div class="zlist" role="radiogroup"></div></div></div>
      <div class="namepop" role="dialog" aria-modal="true" aria-label="Your name" hidden><div class="npbox"><h3>Your name</h3><input type="text" maxlength="40" autocomplete="given-name" placeholder="First name">
        <p class="small">Optional. It shows with your notes on private walls and hosts always see it. It is never sent to the AI.</p>
        <div class="npbtns"><button type="button" class="btn solid npsave">Use this name</button><button type="button" class="btn quiet npanon">Post anonymously</button></div></div></div>
    </div>`;
    const root = el.querySelector('#' + uid), q = s => root.querySelector(s);
    const txt = q('textarea'), stk = q('.sticky'), btn = q('.post');
    const paintName = () => { const n = (pref('name') || '').trim(); if (q('.asname')) q('.asname').textContent = n || 'Anonymous'; };
    const count = () => { const n = txt.value.length; q('.ccount').textContent = n + '/' + MAXN; q('.ccount').classList.toggle('near', n > MAXN - 30); btn.classList.toggle('ready', !!txt.value.trim() && (!o.zones || o.fixedZone || !!zone)); };
    const setCol = k => {
      col = k; if (!o.legend) pref('col', k); stk.classList.remove(...COLS); stk.classList.add(k);
      root.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === k));
      q('.clegend').textContent = o.legend ? o.legend[k] : '';
    };
    function paintCols() {
      const key = o.legend ? JSON.stringify(o.legend) : ''; if (key === legendKey) return; legendKey = key;
      allowed = o.legend ? Object.keys(o.legend) : COLS; if (!allowed.includes(col)) col = allowed[0];
      q('.cslot').innerHTML = `<div class="cols" role="group" aria-label="${o.legend ? 'Type of note' : 'Note colour'}">${allowed.map(k => `<button type="button" class="${k}" data-c="${k}" aria-label="${esc(o.legend ? o.legend[k] : CNAMES[k])}" title="${esc(o.legend ? o.legend[k] : CNAMES[k])}"></button>`).join('')}</div>`;
      q('.clegend').hidden = !o.legend;
      root.querySelectorAll('[data-c]').forEach(b => b.onclick = () => setCol(b.dataset.c));
      setCol(col);
    }
    function head() {
      paintCols();
      q('.ceb').textContent = o.eyebrow || '';
      q('.clive').innerHTML = o.live === 'open' ? '<span class="pill open"><i></i>Live</span>' : o.live === 'closed' ? '<span class="pill closed">Closed</span>' : '';
      q('.cq').textContent = o.question || '';
      const z = o.zones && o.zones.find(x => x.k === zone);
      const sub = o.fixedZone ? (o.sub || '') : (z ? z.q : o.sub || '');
      q('.csub').textContent = sub; q('.csub').hidden = !sub;
      q('.asline').hidden = !!o.anonymousOnly;
      q('.disc').innerHTML = IC.lock + ' ' + (o.anonymousOnly ? 'Notes are anonymous.' : o.namesShown === false ? 'Public wall: names are never shown. Names are never sent to the AI.' : 'Your name shows on this wall only if you set one. Names are never sent to the AI.');
      const zl = q('.zline'), zb = q('.zbtn'); zl.hidden = !o.zones && !o.fixedZone;
      zb.disabled = !!o.fixedZone; zl.classList.toggle('fixed', !!o.fixedZone);
      q('.zname').textContent = o.fixedZone ? (o.zoneName || '') : (z ? z.n : 'Choose…');
      zb.classList.toggle('zempty', !o.fixedZone && !z);
      if (o.zones && !o.fixedZone) q('.zlist').innerHTML = o.zones.map(x => `<button type="button" role="radio" data-z="${esc(x.k)}" aria-checked="${x.k === zone}"><b>${esc(x.n)}</b>${x.q ? `<span>${esc(x.q)}</span>` : ''}</button>`).join('');
      count();
    }
    const zpop = q('.zpop'), zl0 = q('.zline');
    q('.zbtn').onclick = () => { zpop.hidden = false; const c = zpop.querySelector('[aria-checked=true]') || zpop.querySelector('button'); c && c.focus(); };
    zpop.onclick = e => { const b = e.target.closest('[data-z]'); if (b) { zone = b.dataset.z; zl0.classList.remove('need'); zpop.hidden = true; head(); txt.focus({ preventScroll: true }); } else if (e.target === zpop) zpop.hidden = true; };
    zpop.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); zpop.hidden = true; q('.zbtn').focus(); } };
    // keep the keyboard open when tapping colours or chips while typing
    root.addEventListener('pointerdown', e => { if (document.activeElement === txt && e.target.closest('[data-c],[data-z],.post')) e.preventDefault(); });
    txt.addEventListener('input', count);
    txt.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); post(); } });
    if (q('.asline')) {
      const pop = q('.namepop:not(.zpop)'), inp = pop.querySelector('input');
      const close = () => { pop.hidden = true; q('.asline').focus(); };
      q('.asline').onclick = () => { inp.value = pref('name') || ''; pop.hidden = false; inp.focus(); };
      pop.querySelector('.npsave').onclick = () => { pref('name', inp.value.trim()); paintName(); close(); };
      pop.querySelector('.npanon').onclick = () => { pref('name', ''); paintName(); close(); };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pop.querySelector('.npsave').click(); } if (e.key === 'Escape') close(); };
      pop.onclick = e => { if (e.target === pop) close(); };
    }
    if (q('.cclose')) q('.cclose').onclick = () => o.onClose && o.onClose();
    async function post() {
      const t = txt.value.trim();
      if (!t) { txt.focus(); return; }
      if (o.zones && !o.fixedZone && !zone) { q('.zline').classList.add('need'); toast('Choose where it belongs'); q('.zbtn').click(); return; }
      btn.disabled = true;
      if (editing) {
        try { await editing.onSave({ text: t, colour: col, zone: zone || null }); toast('Saved'); endEdit(); } catch (err) { toast((err && err.message) || 'Could not save. Try again.'); }
        btn.disabled = false; return;
      }
      try {
        await o.onPost({ text: t, colour: col, zone: zone || null, name: o.anonymousOnly ? '' : (pref('name') || '').trim() });
        stk.classList.add('sent');
        setTimeout(() => { txt.value = ''; count(); stk.classList.remove('sent'); stk.classList.add('fresh'); setTimeout(() => stk.classList.remove('fresh'), 400); txt.focus({ preventScroll: true }); }, 260);
        toast('Posted');
      } catch (err) { toast((err && err.message) || 'Could not post. Try again.'); }
      btn.disabled = false;
    }
    btn.onclick = post;
    // ----- editing a note (its author or a host) -----
    let editing = null, delArm = 0;
    function endEdit() {
      editing = null; root.classList.remove('editing'); q('.editbar').hidden = true; q('.edel').hidden = true; q('.edel').textContent = 'Delete note';
      btn.innerHTML = 'Post note ' + IC.send; txt.value = ''; count();
    }
    q('.ecancel').onclick = () => { const e = editing; endEdit(); e && e.onCancel && e.onCancel(); };
    q('.edel').onclick = async () => {
      if (!editing || !editing.onDelete) return;
      if (Date.now() - delArm > 3000) { delArm = Date.now(); q('.edel').textContent = 'Tap again to delete'; setTimeout(() => { if (q('.edel')) q('.edel').textContent = 'Delete note'; }, 3000); return; }
      try { await editing.onDelete(); toast('Deleted'); endEdit(); } catch (err) { toast((err && err.message) || 'Could not delete. Try again.'); }
    };
    paintName(); head();
    return {
      el: root,
      update(p) { Object.assign(o, p); if ('zone' in p) zone = p.zone || ''; head(); },
      setText(t) { txt.value = t || ''; count(); },
      edit(e) {
        editing = e; root.classList.add('editing'); q('.editbar').hidden = false; q('.edel').hidden = !e.onDelete;
        if (e.colour && allowed.includes(e.colour)) setCol(e.colour);
        if (e.zone !== undefined && !o.fixedZone) zone = e.zone || '';
        btn.innerHTML = 'Save changes'; head(); txt.value = e.text || ''; count(); txt.focus({ preventScroll: true });
      },
      cancelEdit() { if (editing) endEdit(); },
      focus() { txt.focus({ preventScroll: true }); },
      get zone() { return zone; }
    };
  }

  function panel(container, o) {
    const p = document.createElement('aside');
    p.className = 'cpanel'; p.setAttribute('aria-label', 'Add a note'); p.hidden = true;
    container.appendChild(p);
    let api = null;
    const self = {
      open(extra) {
        if (!api) api = composer(p, Object.assign({}, o, { closable: true, onClose: () => self.close() }));
        if (extra) api.update(extra);
        p.hidden = false; requestAnimationFrame(() => p.classList.add('in'));
        document.body.classList.add('cpanel-open');
        api.focus(); o.onToggle && o.onToggle(true);
      },
      close() { if (api) api.cancelEdit(); p.classList.remove('in'); document.body.classList.remove('cpanel-open'); setTimeout(() => { if (!p.classList.contains('in')) p.hidden = true; }, 220); o.onToggle && o.onToggle(false); },
      update(x) { Object.assign(o, x); if (api) api.update(x); },
      setText(t) { if (api) api.setText(t); },
      edit(e, extra) { self.open(extra); api.edit(e); },
      get isOpen() { return !p.hidden && p.classList.contains('in'); },
      el: p
    };
    p.addEventListener('keydown', e => { if (e.key === 'Escape' && !p.querySelector('.namepop:not([hidden])')) self.close(); });
    return self;
  }

  window.NPISticky = { COLS, CNAMES, composer, panel, toast, textSize, setTextSize, pref, esc };
})();
