/* Next Pattern Intelligence · shared board.
   One board for every tool: Sense walls (blank or with a template) and the Next Pattern Canvas.
   The board grows with the number of notes; people zoom (buttons, pinch, Ctrl + scroll), pan (drag empty space)
   and press "Fit all". Notes are positioned in board units (a note is 184 x 128 units).

   NPIBoard.create(el, options) -> { render(data), fit(), destroy() }
   options:
     noteHTML(note)            the note's inner markup (names etc. decided by the caller)
     movable()                 true when notes may be dragged
     onMove(key, x, y, zone, size)   a note was dropped or resized (board units; size = its scale, null if never resized)
     onAdd(zoneKey, x, y, draft)     the + of a zone, a double-click on the board, or a blank note taken from the pad
                                     (draft.done() removes the blank note once it has been written)
     canAdd()                  true when people may add notes now (shows the pad of blank notes)
     pad                       false: never show the pad of blank notes
     onOpen(key)               double-click (or double-tap) on a note
     wheelPan                  true: plain scrolling pans the board (full-page boards)
   render(data): { notes:[{key,zone,...}], moves:{key:{x,y,z}}, template, step, themes, overlay }
   For drawing on top (marks.js): board.world, board.view, board.toWorld(x, y), board.scale(), board.size(),
   board.notePos(key), board.noteAt(x, y, pad), board.setCapture(fn: pointerdown -> true to take the pointer), board.onRender(fn).
*/
(function () {
  const NW = 184, NH = 128, CW = 230, CH = 172;
  const MAXB = 12000;   // the largest a blank wall grows to, in board units
  const SMIN = .5, SMAX = 3;   // how small and large a note can be made
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const rnd = (k, salt) => hash(k + '|' + salt);
  const STEPS = [4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64];
  const inPoly = (x, y, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const inZone = (z, x, y) => z.pts ? inPoly(x, y, z.pts) : (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);

  // a blank wall: a grid of cells that grows in steps as notes arrive
  function blankSize(n) {
    const need = Math.max(12, Math.ceil(n * 1.25));
    let cols = STEPS.find(c => c * Math.max(3, Math.round(c / 1.7)) >= need) || Math.ceil(Math.sqrt(need * 1.7));
    let rows = Math.max(3, Math.round(cols / 1.7)); while (cols * rows < need) rows++;
    return { cols, rows, w: cols * CW + 40, h: rows * CH + 40 };
  }
  // themes after AI grouping: one column per theme
  function themeTemplate(themes, counts) {
    const n = themes.length, maxN = Math.max(1, ...counts);
    const h = 170 + Math.ceil(maxN / 2) * 150 + 30, w = n * 440 + 40;
    return { w, h, zones: themes.map((t, i) => ({ k: 't' + i, n: t.name, q: t.summary, x: 20 + i * 440, y: 20, w: 420, h: h - 40, box: { x: 34 + i * 440, y: 170, w: 392, h: h - 210 } })) };
  }

  function create(root, o) {
    o = o || {};
    root.classList.add('nb');
    root.innerHTML = `<div class="nb-view" tabindex="0" role="region" aria-label="Board. Plus and minus keys zoom, zero fits everything."><div class="nb-world"><svg class="nb-bg" aria-hidden="true"></svg><div class="nb-zones"></div><div class="nb-notes"></div><svg class="nb-marks" aria-hidden="true"></svg></div></div>
      <div class="nb-zoom" role="group" aria-label="Zoom"><button type="button" data-z="out" aria-label="Zoom out">−</button><span class="nb-pct" aria-live="polite">100%</span><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="fit" class="nb-fit">Fit all</button></div>
      <div class="nb-pad" role="button" tabindex="0" aria-label="A pad of blank notes: drag one onto the board, or press Enter" hidden><div class="note c1 nb-ps nb-ps3" aria-hidden="true"></div><div class="note c1 nb-ps nb-ps2" aria-hidden="true"></div><div class="note c1 nb-ps nb-ps1" aria-hidden="true"><span>Drag a note</span></div><button type="button" class="nb-pgrip" aria-label="Move the pad of notes" title="Move the pad"><i></i><i></i><i></i><i></i><i></i><i></i></button></div>
      <div class="nb-over"></div>`;
    const view = root.querySelector('.nb-view'), world = root.querySelector('.nb-world'), bg = root.querySelector('.nb-bg'),
      zl = root.querySelector('.nb-zones'), nl = root.querySelector('.nb-notes'), over = root.querySelector('.nb-over'), pct = root.querySelector('.nb-pct'), pad = root.querySelector('.nb-pad');
    let inset = 0, themed = false, W = 1600, H = 1000, s = 1, tx = 0, ty = 0, user = false, data = { notes: [] }, zones = [], pos = {}, pending = {}, drag = null, pan = null, top = 100, lastShape = '', rsz = null, lastTap = null, lastPT = 'mouse';
    const drafts = {};   // blank notes taken from the pad on this screen, waiting to be written
    const ptrs = new Map(); let pinch = null, capture = null; const after = new Set();
    const ran = () => after.forEach(f => { try { f(); } catch (e) { } });

    const apply = () => { world.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; pct.textContent = Math.round(s * 100) + '%'; };
    const clampS = v => Math.max(0.06, Math.min(2.5, v));
    function fit() { const vw = view.clientWidth - inset, vh = view.clientHeight; if (!vw || !vh) return; s = clampS(Math.min(vw / W, vh / H) * 0.97); tx = (vw - W * s) / 2; ty = (vh - H * s) / 2; user = false; apply(); }
    function zoomAt(f, cx, cy) { const ns = clampS(s * f); tx = cx - (cx - tx) * ns / s; ty = cy - (cy - ty) * ns / s; s = ns; user = true; apply(); }
    const toWorld = (cx, cy) => { const r = view.getBoundingClientRect(); return { x: (cx - r.left - tx) / s, y: (cy - r.top - ty) / s }; };
    const zoneAt = (x, y) => (zones.find(z => inZone(z, x, y)) || {}).k || null;

    function drawZones(T, step) {
      const order = T.steps || [];
      const shape = JSON.stringify([T.w, T.h, (T.zones || []).map(z => z.k + z.n), step]);
      if (shape === lastShape) return; lastShape = shape;
      bg.setAttribute('viewBox', `0 0 ${T.w} ${T.h}`); bg.setAttribute('width', T.w); bg.setAttribute('height', T.h);
      const cls = z => { if (step == null || !order.length) return 'z'; const i = order.indexOf(z.k), a = order.indexOf(order[step]); return 'z' + (z.k === order[step] ? ' act' : i > a ? ' later' : ' done'); };
      bg.innerHTML = (T.shapes || '') + (T.zones || []).map(z => z.pts ? `<polygon class="${cls(z)} ${z.tone || ''}" points="${z.pts.map(p => p.join(',')).join(' ')}"/>` : `<rect class="${cls(z)} ${z.tone || ''}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="${z.r ?? 14}"/>`).join('');
      zl.innerHTML = (T.zones || []).map(z => { const L = z.label || { x: z.x + 18, y: z.y + 14, w: z.w - 36 };
        return `<div class="nb-zl ${cls(z)} ${L.align === 'c' ? 'c' : ''}" style="left:${L.x}px;top:${L.y}px;width:${L.w}px"><div class="nb-zt"><b>${esc(z.n)}</b>${o.onAdd && !T.themed ? `<button type="button" class="nb-add" data-add="${esc(z.k)}" aria-label="Add a note to ${esc(z.n)}">+</button>` : ''}</div>${z.q ? `<p>${esc(z.q)}</p>` : ''}</div>`; }).join('');
    }

    function render(d) {
      data = Object.assign({ notes: [], moves: {} }, d);
      const notes = data.notes, M = Object.assign({}, data.moves || {}, pending);
      let T = data.template && data.template.zones ? data.template : null, zoneOf = n => (M[n.key] && M[n.key].z) || n.zone;
      // on a canvas, AI themes stay inside their field or layer: cluster each theme within its zone
      let themeIdx = null;
      if (T && data.themes && data.themes.some(t => t.zone)) { themeIdx = {}; data.themes.forEach((t, i) => t.noteIds.forEach(k => themeIdx[k] = i)); }
      else if (data.themes && data.themes.length) {
        const by = data.themes.map(t => t.noteIds.filter(k => notes.some(n => n.key === k)));
        const placed = new Set(by.flat()), rest = notes.filter(n => !placed.has(n.key)).map(n => n.key);
        const ths = data.themes.map((t, i) => ({ name: t.name, summary: t.summary, ids: by[i] })).filter(t => t.ids.length);
        if (rest.length) ths.push({ name: 'New since grouping', summary: '', ids: rest });
        T = Object.assign(themeTemplate(ths, ths.map(t => t.ids.length)), { themed: true });
        const map = {}; ths.forEach((t, i) => t.ids.forEach(k => map[k] = 't' + i)); zoneOf = n => map[n.key];
      }
      pos = {};
      themed = !!(T && T.themed) || !!themeIdx;
      if (T) {
        W = T.w; H = T.h; zones = T.zones; drawZones(T, T.themed ? null : data.step);
        const groups = {}; notes.forEach(n => { const z = zoneOf(n); (groups[z] = groups[z] || []).push(n); });
        zones.forEach(z => {
          let list = (groups[z.k] || []).filter(n => T.themed || themeIdx || !M[n.key] || M[n.key].x == null);
          if (themeIdx) list = list.slice().sort((p, q) => (themeIdx[p.key] ?? 99) - (themeIdx[q.key] ?? 99));
          const b = z.box || { x: z.x + 16, y: z.y + 110, w: z.w - 32, h: z.h - 126 };
          const m = list.length; if (!m) return;
          let cols = Math.max(1, Math.round(Math.sqrt(m * (b.w / b.h) * (NH / NW)))); let rows = Math.ceil(m / cols);
          const sc = Math.max(0.3, Math.min(1, b.w / cols / (NW + 14), b.h / rows / (NH + 18))); cols = Math.max(cols, Math.floor(b.w / ((NW + 14) * sc))); rows = Math.ceil(m / cols);
          const cw = b.w / cols, ch = Math.max(b.h / Math.max(rows, 1), 1);
          list.forEach((n, i) => { const c = i % cols, r = Math.floor(i / cols), fw = Math.max(0, cw - NW * sc), fh = Math.max(0, ch - NH * sc);
            pos[n.key] = { x: b.x + c * cw + fw * (T.themed ? .5 : .2 + rnd(n.key, 'x') * .6), y: b.y + r * Math.min(ch, NH * sc + 20) + (T.themed ? 0 : fh * .15 * rnd(n.key, 'y')), s: sc * (T.themed ? 1 : .96 + rnd(n.key, 's') * .08), r: (rnd(n.key, 'r') - .5) * (T.themed ? 3 : 7) }; });
        });
        // the board-wide "+" is meaningless with zones; zones without notes on a blank area: nothing
        notes.forEach(n => { const L = M[n.key]; if (!T.themed && !themeIdx && L && L.x != null) pos[n.key] = { x: L.x, y: L.y, s: L.sz || (.96 + rnd(n.key, 's') * .08), r: (rnd(n.key, 'r') - .5) * 7 }; });
      } else {
        // a blank wall has no edges people can see, so its area grows to hold every note that was moved,
        // and it matches the shape of the screen: wherever a note is dropped on the dotted area, it stays there
        zones = []; const g = blankSize(notes.length); let bw = g.w, bh = g.h;
        notes.forEach(n => { const L = M[n.key]; if (L && L.x != null) { bw = Math.max(bw, L.x + NW * (L.sz || 1) + 40); bh = Math.max(bh, L.y + NH * (L.sz || 1) + 40); } });
        Object.values(drafts).forEach(d => { bw = Math.max(bw, d.x + NW + 40); bh = Math.max(bh, d.y + NH + 40); });
        const vw = view.clientWidth - inset, vh = view.clientHeight;
        if (vw > 0 && vh > 0) { if (bw / bh < vw / vh) bw = bh * vw / vh; else bh = bw * vh / vw; }
        W = Math.min(MAXB, Math.round(bw)); H = Math.min(MAXB, Math.round(bh)); drawZones({ w: W, h: H, zones: [] }, null);
        const cap = g.cols * g.rows, order = [...Array(cap).keys()].sort((p, q) => rnd(data.seed || 'w', p) - rnd(data.seed || 'w', q));
        let i = 0;
        notes.forEach(n => { const L = M[n.key], tilt = (rnd(n.key, 'r') - .5) * 9, sz = .94 + rnd(n.key, 's') * .12;
          if (L && L.x != null) { pos[n.key] = { x: L.x, y: L.y, s: L.sz || sz, r: tilt }; return; }
          const cell = order[i++ % cap], c = cell % g.cols, r = Math.floor(cell / g.cols);
          pos[n.key] = { x: 20 + c * CW + (CW - NW * sz) * (.1 + rnd(n.key, 'x') * .8), y: 20 + r * CH + (CH - NH * sz) * (.1 + rnd(n.key, 'y') * .8), s: sz, r: tilt }; });
      }
      Object.values(pos).forEach(p => { p.x = Math.max(0, Math.min(p.x, W - NW * p.s)); p.y = Math.max(0, Math.min(p.y, H - NH * p.s)); });
      world.style.width = W + 'px'; world.style.height = H + 'px';
      const canMove = !!(o.movable && o.movable()) && !themed;
      root.classList.toggle('movable', canMove);
      const keep = new Set();
      notes.forEach(n => {
        const p = pos[n.key]; if (!p) return; keep.add(n.key);
        let el = nl.querySelector(`.note[data-k="${CSS.escape(n.key)}"]`);
        const html = o.noteHTML(n);
        if (!el) { nl.insertAdjacentHTML('beforeend', html); el = nl.lastElementChild; el.tabIndex = 0; el.classList.add('pop'); }
        else if (el.dataset.h !== String(hash(html))) { const t = document.createElement('div'); t.innerHTML = html; el.className = t.firstElementChild.className; el.innerHTML = t.firstElementChild.innerHTML; }
        el.dataset.h = String(hash(html)); el.setAttribute('aria-label', n.text);
        const hd = el.querySelector(':scope > .nb-rs');
        if (canMove && !hd) el.insertAdjacentHTML('beforeend', '<span class="nb-rs" aria-hidden="true" title="Drag to resize"></span>'); else if (!canMove && hd) hd.remove();
        if (drag && drag.k === n.key) return;
        el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.scale = p.s; el.style.rotate = p.r + 'deg';
        if (!el.dataset.lift) el.style.zIndex = 1 + Math.floor(rnd(n.key, 'z') * 20);
      });
      nl.querySelectorAll('.note[data-k]').forEach(el => { if (!keep.has(el.dataset.k)) el.remove(); });
      // blank notes from the pad
      const tapWord = matchMedia('(pointer: coarse)').matches ? 'Double-tap' : 'Double-click';
      Object.entries(drafts).forEach(([id, d]) => {
        let el = nl.querySelector(`.nb-draft[data-draft="${id}"]`);
        if (!el) { nl.insertAdjacentHTML('beforeend', `<div class="note c1 nb-draft" data-draft="${id}" tabindex="0" aria-label="A blank note. ${tapWord} or press Enter to write it."><span class="nb-dh">${tapWord} to write</span><button type="button" class="nb-dx" data-dx="${id}" aria-label="Remove this blank note">×</button></div>`); el = nl.lastElementChild; el.classList.add('pop'); el.style.zIndex = 900; }
        if (drag && drag.draft === id) return;
        el.style.left = d.x + 'px'; el.style.top = d.y + 'px'; el.style.rotate = '-1.5deg';
      });
      nl.querySelectorAll('.nb-draft').forEach(el => { if (!drafts[el.dataset.draft]) el.remove(); });
      pad.hidden = o.pad === false || !o.onAdd || themed || (o.canAdd ? !o.canAdd() : false); placeChrome();   // pad:false hides it (the Canvas pages)
      over.innerHTML = data.overlay || '';
      if (!user) fit(); else apply();
      ran();
    }

    // ----- pointer: drag notes, pan, pinch -----
    view.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      if (capture && ptrs.size === 0 && capture(e)) return;
      if (e.isPrimary) ptrs.clear();   // a first finger down: forget any touch whose lift we missed, so it isn't mistaken for a pinch
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s }; pan = null; if (drag) { const d = drag; drag = null; drop(d); } return; }   // a second finger: keep the note where it is, then zoom
      lastPT = e.pointerType || 'mouse';
      const rs = e.target.closest('.nb-rs');
      if (rs && o.movable && o.movable() && !themed) { const el = rs.closest('.note'), k = el.dataset.k, p = pos[k]; if (p) { rsz = { el, k, s0: p.s, sx: e.clientX, sy: e.clientY, pid: e.pointerId, moved: false }; try { view.setPointerCapture(e.pointerId); } catch (_) {} return; } }
      const el = e.target.closest('.note');
      if (el && el.dataset.draft) { const w = toWorld(e.clientX, e.clientY); drag = { el, draft: el.dataset.draft, ox: w.x - parseFloat(el.style.left), oy: w.y - parseFloat(el.style.top), moved: false, sx: e.clientX, sy: e.clientY, pid: e.pointerId, pt: lastPT }; return; }
      if (el && o.movable && o.movable() && !themed) {
        const w = toWorld(e.clientX, e.clientY);
        drag = { el, k: el.dataset.k, ox: w.x - parseFloat(el.style.left), oy: w.y - parseFloat(el.style.top), moved: false, sx: e.clientX, sy: e.clientY, pid: e.pointerId, pt: lastPT };
        return;
      }
      if (el) { drag = { el, k: el.dataset.k, still: true, sx: e.clientX, sy: e.clientY, pid: e.pointerId, pt: lastPT }; return; }   // not movable: only taps count
      if (!el) pan = { x: e.clientX, y: e.clientY, tx, ty, moved: false, pid: e.pointerId };
    });
    view.addEventListener('pointermove', e => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], r = view.getBoundingClientRect(); const d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt(pinch.s * d / pinch.d / s, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); return; }
      if (rsz) { const dx = (e.clientX - rsz.sx) / s, dy = (e.clientY - rsz.sy) / s; if (!rsz.moved && Math.hypot(dx, dy) * s < 3) return; rsz.moved = true; user = true;
        const ns = Math.max(SMIN, Math.min(SMAX, rsz.s0 + Math.max(dx / NW, dy / NH))); rsz.ns = ns; rsz.el.style.scale = ns; if (pos[rsz.k]) { pos[rsz.k].s = ns; ran(); } return; }
      if (drag && drag.still) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { drag = null; pan = { x: e.clientX, y: e.clientY, tx, ty, moved: false, pid: e.pointerId }; } return; }
      if (drag) {
        if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
        if (!drag.moved) { drag.moved = true; user = true; try { view.setPointerCapture(drag.pid); } catch (_) {} drag.el.classList.add('drag'); drag.el.dataset.lift = '1'; drag.el.style.zIndex = ++top; }
        const w = toWorld(e.clientX, e.clientY); drag.el.style.left = (w.x - drag.ox) + 'px'; drag.el.style.top = (w.y - drag.oy) + 'px';
        if (drag.k && pos[drag.k]) { pos[drag.k].x = w.x - drag.ox; pos[drag.k].y = w.y - drag.oy; ran(); }
        zl.querySelectorAll('.nb-zl').forEach(z => z.classList.remove('over')); return;
      }
      if (pan) { const dx = e.clientX - pan.x, dy = e.clientY - pan.y; if (!pan.moved && Math.abs(dx) + Math.abs(dy) > 3) { pan.moved = true; view.classList.add('panning'); try { view.setPointerCapture(pan.pid); } catch (_) {} }
        if (!pan.moved) return; tx = pan.tx + dx; ty = pan.ty + dy; user = true; apply(); }
    });
    const end = e => {
      ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
      view.classList.remove('panning'); pan = null;
      if (rsz) { const r = rsz; rsz = null; const p = pos[r.k]; if (r.moved && p) { const z = zones.length ? zoneAt(p.x + NW / 2, p.y + NH / 2) : null;
        pending[r.k] = { x: p.x, y: p.y, z, sz: r.ns, at: Date.now() }; o.onMove && Promise.resolve(o.onMove(r.k, Math.round(p.x), Math.round(p.y), z, Math.round(r.ns * 100) / 100)).catch(() => { delete pending[r.k]; render(data); }); } return; }
      if (!drag) return; const d = drag; drag = null; drop(d);
    };
    // a second tap on the same note soon after the first opens it (touch screens; a mouse uses double-click)
    function tapped(d) { if (d.pt === 'mouse') return; const id = d.draft || d.k, now = Date.now();
      if (lastTap && lastTap.id === id && now - lastTap.t < 450) { lastTap = null; open(d.draft ? { draft: d.draft } : { k: d.k }); } else lastTap = { id, t: now }; }
    function open(t) {
      if (t.draft) { const d = drafts[t.draft]; if (!d || !o.onAdd) return; const id = t.draft; o.onAdd(zones.length ? zoneAt(d.x + NW / 2, d.y + NH / 2) : null, Math.round(d.x), Math.round(d.y), { draft: id, done: () => { delete drafts[id]; render(data); } }); return; }
      o.onOpen && o.onOpen(t.k);
    }
    function drop(d) {
      d.el.classList.remove('drag'); if (!d.moved || d.still) { tapped(d); return; }
      if (d.draft) { const dr = drafts[d.draft]; if (dr) { dr.x = Math.max(0, parseFloat(d.el.style.left)); dr.y = Math.max(0, parseFloat(d.el.style.top)); render(data); } return; }
      // on a canvas the note stays inside the canvas; on a blank wall it can go anywhere to the right or below, and the wall grows
      const mx = zones.length ? W - NW : MAXB - NW, my = zones.length ? H - NH : MAXB - NH;
      const x = Math.max(0, Math.min(mx, parseFloat(d.el.style.left))), y = Math.max(0, Math.min(my, parseFloat(d.el.style.top)));
      const z = zones.length ? zoneAt(x + NW / 2, y + NH / 2) : null;
      const was = pending[d.k] || (data.moves || {})[d.k] || {}, sz = was.sz || null;
      pending[d.k] = { x, y, z, sz, at: Date.now() }; o.onMove && Promise.resolve(o.onMove(d.k, Math.round(x), Math.round(y), z, sz)).catch(() => { delete pending[d.k]; render(data); });
    }
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
    view.addEventListener('dblclick', e => {
      if (lastPT !== 'mouse' && lastPT !== 'pen') return;   // touch: handled by the double-tap above
      try { const sel = getSelection(); if (sel && !e.target.closest('textarea, input')) sel.removeAllRanges(); } catch (_) {}   // a double-click selects words; not on a board
      if (e.target.closest('.nb-rs, .nb-dx')) return;
      const el = e.target.closest('.note'); if (el) { open(el.dataset.draft ? { draft: el.dataset.draft } : { k: el.dataset.k }); return; }
      if (e.target.closest('button') || !o.onAdd) return;
      const w = toWorld(e.clientX, e.clientY), z = zones.length ? zoneAt(w.x, w.y) : null;
      if (zones.length && !z) return; o.onAdd(z, Math.round(w.x - NW / 2), Math.round(w.y - 30));
    });
    view.addEventListener('wheel', e => {
      const r = view.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top); }
      else if (o.wheelPan) { e.preventDefault(); tx -= e.deltaX; ty -= e.deltaY; user = true; apply(); }
    }, { passive: false });
    view.addEventListener('keydown', e => {
      const el = e.target.closest('.note'), r = view.getBoundingClientRect();
      if (el && o.movable && o.movable() && !themed) { const st = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[e.key];
        if (st) { e.preventDefault(); const x = parseFloat(el.style.left) + st[0], y = parseFloat(el.style.top) + st[1]; el.style.left = x + 'px'; el.style.top = y + 'px';
          const z = zones.length ? zoneAt(x + NW / 2, y + NH / 2) : null; pending[el.dataset.k] = { x, y, z, at: Date.now() }; o.onMove && o.onMove(el.dataset.k, Math.round(x), Math.round(y), z); return; } }
      if (el && e.key === 'Enter') { e.preventDefault(); open(el.dataset.draft ? { draft: el.dataset.draft } : { k: el.dataset.k }); return; }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(1.25, r.width / 2, r.height / 2); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomAt(0.8, r.width / 2, r.height / 2); }
      else if (e.key === '0') { e.preventDefault(); fit(); }
      else if (!el && /^Arrow/.test(e.key)) { e.preventDefault(); const st = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; tx += st[0]; ty += st[1]; user = true; apply(); }
    });
    root.querySelector('.nb-zoom').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; const r = view.getBoundingClientRect();
      if (b.dataset.z === 'fit') fit(); else zoomAt(b.dataset.z === 'in' ? 1.25 : 0.8, r.width / 2, r.height / 2); });
    zl.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b && o.onAdd) o.onAdd(b.dataset.add); });
    nl.addEventListener('click', e => { const b = e.target.closest('[data-dx]'); if (b) { delete drafts[b.dataset.dx]; render(data); } });
    // the zoom bar and the pad stay on the part of the board that is on screen (on a phone the board can run below it)
    const PADK = 'npi-pad-pos';
    const padSaved = () => { try { const v = JSON.parse(localStorage.getItem(PADK) || 'null'); return v && isFinite(v.fx) && isFinite(v.fy) ? v : null; } catch (_) { return null; } };
    function placeChrome() {
      const r = root.getBoundingClientRect(); if (!r.height) return;
      const vv = window.visualViewport, visTop = Math.max(r.top, vv ? vv.offsetTop : 0), visBot = Math.min(r.bottom, vv ? vv.offsetTop + vv.height : innerHeight);
      const lift = r.height < (vv ? vv.height : innerHeight) * .6 ? 0 : Math.max(0, Math.min(r.height - 120, r.bottom - visBot));   // only boards that fill most of the screen; a small preview keeps its bar at its own bottom root.style.setProperty('--nb-lift', lift + 'px');
      const sp = padSaved(), pw = pad.offsetWidth || 104, ph = pad.offsetHeight || 84;
      if (!sp) { pad.style.left = pad.style.top = pad.style.right = pad.style.bottom = ''; return; }
      const minT = Math.max(8, visTop - r.top + 8), maxT = Math.max(minT, visBot - r.top - ph - 8);
      pad.style.left = Math.max(8, Math.min(r.width - pw - 8, sp.fx * r.width)) + 'px'; pad.style.top = Math.max(minT, Math.min(maxT, sp.fy * r.height)) + 'px'; pad.style.right = 'auto'; pad.style.bottom = 'auto';
    }
    const onWin = () => requestAnimationFrame(placeChrome);
    addEventListener('scroll', onWin, { passive: true }); addEventListener('resize', onWin); if (window.visualViewport) { visualViewport.addEventListener('resize', onWin); visualViewport.addEventListener('scroll', onWin); }
    new ResizeObserver(onWin).observe(root);
    const grip = pad.querySelector('.nb-pgrip');
    grip.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const r = root.getBoundingClientRect(), b = pad.getBoundingClientRect(), ox = e.clientX - b.left, oy = e.clientY - b.top;
      pad.classList.add('moving'); try { grip.setPointerCapture(e.pointerId); } catch (_) {}
      const mv = ev => { const x = Math.max(4, Math.min(r.width - b.width - 4, ev.clientX - r.left - ox)), y = Math.max(4, Math.min(r.height - b.height - 4, ev.clientY - r.top - oy));
        pad.style.left = x + 'px'; pad.style.top = y + 'px'; pad.style.right = 'auto'; pad.style.bottom = 'auto'; };
      const up = ev => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); pad.classList.remove('moving');
        try { localStorage.setItem(PADK, JSON.stringify({ fx: parseFloat(pad.style.left) / r.width, fy: parseFloat(pad.style.top) / r.height })); } catch (_) {} placeChrome(); };
      grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
    grip.addEventListener('dblclick', e => { e.stopPropagation(); try { localStorage.removeItem(PADK); } catch (_) {} placeChrome(); });   // double-click the grip: back to the corner
    // the pad: pull a blank note off and drop it on the board
    const newDraft = (x, y) => { const z = zones.length ? zoneAt(x + NW / 2, y + NH / 2) : null; if (zones.length && !z) return false;
      const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); drafts[id] = { x: Math.max(0, x), y: Math.max(0, y) }; user = true; render(data); return true; };
    pad.addEventListener('pointerdown', e => {
      if (e.target.closest('.nb-pgrip')) return;
      e.preventDefault(); const sx = e.clientX, sy = e.clientY; let ghost = null;
      const mv = ev => { if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        if (!ghost) { ghost = document.createElement('div'); ghost.className = 'note c1 nb-ghost'; ghost.style.width = NW * s + 'px'; ghost.style.minHeight = NH * s + 'px'; document.body.appendChild(ghost); }
        ghost.style.left = ev.clientX - NW * s / 2 + 'px'; ghost.style.top = ev.clientY - NH * s / 3 + 'px'; };
      const up = ev => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        const r = view.getBoundingClientRect();
        if (!ghost) { const c = toWorld(r.left + (r.width - inset) / 2, r.top + r.height / 2); newDraft(c.x - NW / 2 + (Math.random() - .5) * 60, c.y - NH / 2 + (Math.random() - .5) * 60); return; }   // a tap: a blank note in the middle
        ghost.remove(); if (ev.type === 'pointercancel' || ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
        const w = toWorld(ev.clientX, ev.clientY); newDraft(w.x - NW / 2, w.y - NH / 3); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    pad.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = view.getBoundingClientRect(), c = toWorld(r.left + (r.width - inset) / 2, r.top + r.height / 2); newDraft(c.x - NW / 2, c.y - NH / 2); } });
    const ro = new ResizeObserver(() => { if (!user) fit(); }); ro.observe(view);
    return {
      render, fit, world, view,
      toWorld, scale: () => s, size: () => ({ w: W, h: H }),
      notePos(k) { const p = pos[k]; return p ? { x: p.x, y: p.y, w: NW * p.s, h: NH * p.s } : null; },
      // the note under (x, y); with pad, also a note within that distance of its edge (the nearest wins)
      noteAt(x, y, pad) { let hit = null, best = Infinity; for (const [k, p] of Object.entries(pos)) { const dx = Math.max(p.x - x, 0, x - (p.x + NW * p.s)), dy = Math.max(p.y - y, 0, y - (p.y + NH * p.s)), d = Math.hypot(dx, dy);
        if (d <= (pad || 0) && d <= best) { best = d; hit = k; } } return hit; },
      setCapture(fn) { capture = fn; }, onRender(fn) { after.add(fn); return () => after.delete(fn); },
      setInset(px) { inset = px || 0; pad.style.right = (inset + 14) + 'px'; if (!user) fit(); },
      settle(key) { delete pending[key]; },
      clearPending() { pending = {}; },
      // keep a moved note where it was dropped until the server's copy shows the same place
      // (a refresh that left before the move was saved would otherwise put it back)
      reconcile(moves) { const now = Date.now(); Object.keys(pending).forEach(k => { const p = pending[k], m = (moves || {})[k];
        if ((m && Math.abs(m.x - p.x) < 2 && Math.abs(m.y - p.y) < 2 && (!p.sz || Math.abs((m.sz || 0) - p.sz) < .02)) || now - (p.at || 0) > 15000) delete pending[k]; }); },
      destroy() { ro.disconnect(); after.clear(); capture = null; removeEventListener('scroll', onWin); removeEventListener('resize', onWin); if (window.visualViewport) { visualViewport.removeEventListener('resize', onWin); visualViewport.removeEventListener('scroll', onWin); } }
    };
  }
  window.NPIBoard = { create, NW, NH };
})();
