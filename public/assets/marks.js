/* Next Pattern Intelligence · marking up a board: pen, highlighter, text, curved arrows, eraser.
   Deliberately small: enough to circle, underline, point, link and label during a session. Not a whiteboard app.

   NPIMarks.attach(board, { store, id, canDraw(), isHost(), mine(mark) })  adds the "Mark up" tools to a board
   NPIMarks.draw(marks, notePos)                                           the markings as SVG, for printing
   A mark: { id, kind: 'pen'|'hl'|'text'|'arrow', c: 'ink'|'coral'|'teal', at, by, mine,
             pts: [[x, y], ...]                     pen and highlighter (board units)
             x, y, t, b (bold), sz ('s'|'m'|'l')    text
             a: {x, y, k}, b: {x, y, k}, bend       arrow: ends (k = the note it is attached to), and how far it curves
   With a stylus, the pen draws and a finger still pans. With a finger or a mouse, the Move tool pans. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COL = { ink: '#262626', coral: '#D9654B', teal: '#1F6F78' };
  const SZ = { s: 30, m: 46, l: 72 };
  const PW = { pen: { s: 3, m: 5, l: 11 }, hl: { s: 14, m: 26, l: 46 } };   // line widths for the pen and the highlighter
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const r1 = v => Math.round(v * 10) / 10;

  /* ---------- geometry ---------- */
  const smooth = pts => { if (!pts.length) return ''; if (pts.length === 1) return `M${pts[0][0]} ${pts[0][1]}l.1 .1`;
    let d = `M${pts[0][0]} ${pts[0][1]}`; for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], [nx, ny] = pts[i + 1]; d += `Q${x} ${y} ${r1((x + nx) / 2)} ${r1((y + ny) / 2)}`; }
    const l = pts[pts.length - 1]; return d + `L${l[0]} ${l[1]}`; };
  // the point on a note's edge facing (tx, ty), a little outside it
  const edge = (r, tx, ty) => { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, dx = tx - cx, dy = ty - cy, len = Math.hypot(dx, dy); if (len < 1) return [cx, cy];
    const k = Math.min(dx ? (r.w / 2) / Math.abs(dx) : Infinity, dy ? (r.h / 2) / Math.abs(dy) : Infinity); return [cx + dx * k + dx / len * 10, cy + dy * k + dy / len * 10]; };
  function arrowGeom(m, pos) {
    const ra = m.a.k && pos(m.a.k), rb = m.b.k && pos(m.b.k);
    const a0 = ra ? [ra.x + ra.w / 2, ra.y + ra.h / 2] : [m.a.x, m.a.y], b0 = rb ? [rb.x + rb.w / 2, rb.y + rb.h / 2] : [m.b.x, m.b.y];
    const A = ra ? edge(ra, b0[0], b0[1]) : a0, B = rb ? edge(rb, a0[0], a0[1]) : b0;
    const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, n = [-dy / len, dx / len], bend = m.bend || 0;
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], C = [mid[0] + n[0] * bend, mid[1] + n[1] * bend], H = [mid[0] + n[0] * bend / 2, mid[1] + n[1] * bend / 2];
    const tx = B[0] - C[0], ty = B[1] - C[1], tl = Math.hypot(tx, ty) || 1, d = [tx / tl, ty / tl], q = [-d[1], d[0]], hs = 22;
    const head = `M${r1(B[0])} ${r1(B[1])}L${r1(B[0] - d[0] * hs + q[0] * hs * .55)} ${r1(B[1] - d[1] * hs + q[1] * hs * .55)}L${r1(B[0] - d[0] * hs - q[0] * hs * .55)} ${r1(B[1] - d[1] * hs - q[1] * hs * .55)}Z`;
    // the line stops at the base of the head, so the tip stays sharp
    const Bs = [B[0] - d[0] * hs * .7, B[1] - d[1] * hs * .7];
    return { A, B, C, H, mid, n, len, head, path: `M${r1(A[0])} ${r1(A[1])}Q${r1(C[0])} ${r1(C[1])} ${r1(Bs[0])} ${r1(Bs[1])}` };
  }
  function one(m, pos, sel) {
    const c = COL[m.c] || COL.ink, id = esc(m.id);
    if (m.kind === 'pen' || m.kind === 'hl') { const hl = m.kind === 'hl';
      return `<path data-mid="${id}" class="mk-${m.kind}" d="${smooth(m.pts || [])}" fill="none" stroke="${c}" stroke-width="${(PW[m.kind] || PW.pen)[m.w] || (PW[m.kind] || PW.pen).m}" stroke-opacity="${hl ? .3 : 1}" stroke-linecap="round" stroke-linejoin="round"/>`; }
    if (m.kind === 'text') { const lines = String(m.t || '').split('\n'), fs = SZ[m.sz] || SZ.m;
      return `<text data-mid="${id}" x="${m.x}" y="${m.y}" font-size="${fs}" font-weight="${m.b ? 700 : 500}" fill="${c}" font-family="Inter Tight, system-ui, sans-serif" dominant-baseline="hanging">${lines.map((l, i) => `<tspan x="${m.x}" dy="${i ? 1.2 : 0}em">${esc(l) || ' '}</tspan>`).join('')}</text>`; }
    if (m.kind === 'arrow') { const g = arrowGeom(m, pos);
      return `<g data-mid="${id}"><path class="mk-hit" d="${g.path}" fill="none" stroke="transparent" stroke-width="28"/><path d="${g.path}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="${g.head}" fill="${c}"/>${sel ? `<circle class="mk-handle" data-handle="${id}" cx="${r1(g.H[0])}" cy="${r1(g.H[1])}" r="14"/>` : ''}</g>`; }
    return '';
  }
  const draw = (marks, pos) => (marks || []).map(m => one(m, pos || (() => null), false)).join('');

  /* ---------- the tools ---------- */
  const IC = {
    move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    pen: '<path d="M4 20l1.5-5L16 4.5a2.1 2.1 0 013 3L8.5 18 4 20z"/><path d="M14 6.5l3 3"/>',
    hl: '<path d="M9 14l-3 6h6l1.5-3"/><path d="M9 14l7-10 4 3-7 10z"/>',
    text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    arrow: '<path d="M4 18C8 8 14 6 19 6"/><path d="M14 3.5L19 6l-3 4.5"/>',
    eraser: '<path d="M8 20h12"/><path d="M4.5 15.5l9-9a2 2 0 012.8 0l2.2 2.2a2 2 0 010 2.8L12 18H7z"/>',
    select: '<path d="M5 3l12 9-6 1-3 6z"/>',
    undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 010 12h-2" transform="translate(0 -6)"/>',
    redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 000 12h2" transform="translate(0 -6)"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    mark: '<path d="M4 20l1.5-5L16 4.5a2.1 2.1 0 013 3L8.5 18 4 20z"/>'
  };
  const ico = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
  const TOOLS = [['move', 'Move: pan and zoom'], ['pen', 'Pen'], ['hl', 'Highlighter'], ['text', 'Text'], ['arrow', 'Arrow'], ['eraser', 'Eraser'], ['select', 'Select and move']];

  function attach(B, o) {
    const root = B.view.parentElement, svg = B.world.querySelector('.nb-marks'), pos = k => B.notePos(k);
    let marks = [], tool = 'move', colour = 'ink', bold = false, size = 'm', pw = 'm', show = true, open = false, sel = null, act = null, penSeen = false, editing = null;
    const undo = [], redo = [], pend = new Map();   // pend: id -> mark (or null when deleted) until the store confirms
    const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('npi-mk-' + k); localStorage.setItem('npi-mk-' + k, v); } catch (e) { return null; } };
    show = pref('show') !== '0';
    const box = document.createElement('div'); box.className = 'mk'; root.appendChild(box);
    const list = () => { const by = new Map(marks.map(m => [m.id, m])); pend.forEach((m, id) => { if (m) by.set(id, m); else by.delete(id); }); return [...by.values()]; };
    const may = m => o.isHost() || (m && (m.mine || !m.by));
    function render() {
      const { w, h } = B.size(); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.style.display = show ? '' : 'none';
      const ms = list(); let html = ms.map(m => one(m, pos, sel === m.id && (tool === 'select' || tool === 'arrow'))).join('');
      if (act && act.live) html += one(act.live, pos, false);
      svg.innerHTML = html;
      if (sel && tool === 'select') { const el = svg.querySelector(`[data-mid="${CSS.escape(sel)}"]`); if (el) { try { const b = el.getBBox(); svg.insertAdjacentHTML('beforeend', `<rect class="mk-sel" x="${b.x - 10}" y="${b.y - 10}" width="${b.width + 20}" height="${b.height + 20}" rx="8"/>`); } catch (e) { } } }
    }
    B.onRender(render);
    // keep what the store sends, and forget pending changes once it shows them
    function set(ms) { marks = (ms || []).map(m => ({ ...m })); pend.forEach((m, id) => { const s = marks.find(x => x.id === id); if (m ? s && JSON.stringify(strip(s)) === JSON.stringify(strip(m)) : !s) pend.delete(id); }); render(); }
    const strip = m => { const { mine, by, at, ...rest } = m; return rest; };
    const put = async (m, rec = true) => { const before = list().find(x => x.id === m.id) || null; m = { ...m, at: new Date().toISOString() }; pend.set(m.id, m); render(); setTimeout(() => pend.delete(m.id), 8000);
      if (rec) { undo.push({ before, after: m }); redo.length = 0; paintBar(); }
      try { await o.store.putMark(o.id, strip(m)); } catch (e) { pend.delete(m.id); render(); toast(e.message || 'Could not save the marking'); } };
    const del = async (id, rec = true) => { const before = list().find(x => x.id === id); if (!before) return; if (!may(before)) { toast('You can only erase your own markings.'); return; }
      pend.set(id, null); if (sel === id) sel = null; render(); setTimeout(() => pend.delete(id), 8000);
      if (rec) { undo.push({ before, after: null }); redo.length = 0; paintBar(); }
      try { await o.store.deleteMark(o.id, id); } catch (e) { pend.delete(id); render(); toast(e.message || 'Could not erase'); } };
    const toast = t => window.NPISticky ? NPISticky.toast(t) : null;
    const apply = (st, back) => { const to = back ? st.before : st.after, from = back ? st.after : st.before; if (to) put(to, false); else if (from) del(from.id, false); };

    function paintBar() {
      const can = o.canDraw();
      box.innerHTML = `${can ? `<button type="button" class="mk-open" aria-expanded="${open}">${ico('mark')}<span>${open ? 'Done' : 'Mark up'}</span></button>` : ''}
        <button type="button" class="mk-eye" aria-pressed="${show}" title="${show ? 'Hide markings' : 'Show markings'}" aria-label="Show markings">${ico('eye')}</button>
        ${can && open ? `<div class="mk-bar" role="toolbar" aria-label="Marking tools">
          ${TOOLS.map(([k, n]) => `<button type="button" data-tool="${k}" aria-pressed="${tool === k}" title="${n}" aria-label="${n}">${ico(k)}</button>`).join('')}
          <span class="mk-sep"></span>${Object.keys(COL).map(k => `<button type="button" class="mk-col" data-col="${k}" aria-pressed="${colour === k}" aria-label="${k === 'ink' ? 'Black' : k === 'coral' ? 'Coral' : 'Teal'}" style="--mc:${COL[k]}"><i></i></button>`).join('')}
          ${tool === 'text' || (sel && (list().find(m => m.id === sel) || {}).kind === 'text') ? `<span class="mk-sep"></span><button type="button" class="mk-b" data-bold aria-pressed="${bold}" aria-label="Bold"><b>B</b></button>${['s', 'm', 'l'].map(k => `<button type="button" class="mk-sz" data-size="${k}" aria-pressed="${size === k}" aria-label="${{ s: 'Small', m: 'Medium', l: 'Large' }[k]} text">${{ s: 'S', m: 'M', l: 'L' }[k]}</button>`).join('')}` : ''}
          ${tool === 'pen' || tool === 'hl' ? `<span class="mk-sep"></span>${['s', 'm', 'l'].map(k => `<button type="button" class="mk-pw" data-pw="${k}" aria-pressed="${pw === k}" aria-label="${{ s: 'Thin', m: 'Medium', l: 'Thick' }[k]} line" title="${{ s: 'Thin', m: 'Medium', l: 'Thick' }[k]}"><i style="width:${{ s: 5, m: 9, l: 15 }[k]}px;height:${{ s: 5, m: 9, l: 15 }[k]}px"></i></button>`).join('')}` : ''}
          <span class="mk-sep"></span><button type="button" data-undo ${undo.length ? '' : 'disabled'} aria-label="Undo" title="Undo">${ico('undo')}</button><button type="button" data-redo ${redo.length ? '' : 'disabled'} aria-label="Redo" title="Redo">${ico('redo')}</button>
          ${sel ? '<button type="button" class="mk-txt" data-del>Delete</button>' : ''}<button type="button" class="mk-txt" data-clear>${o.isHost() ? 'Clear all' : 'Clear mine'}</button></div>` : ''}`;
      root.classList.toggle('mk-on', can && open && tool !== 'move'); root.classList.toggle('mk-hitting', can && open && (tool === 'eraser' || tool === 'select' || tool === 'text'));
      root.dataset.mkTool = open ? tool : '';
    }
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('mk-open')) { open = !open; if (!open) { sel = null; commitText(); } else if (tool === 'move') tool = 'pen'; paintBar(); render(); return; }
      if (b.classList.contains('mk-eye')) { show = !show; pref('show', show ? '1' : '0'); paintBar(); render(); return; }
      if (b.dataset.tool) { commitText(); tool = b.dataset.tool; if (tool !== 'select' && tool !== 'arrow') sel = null; paintBar(); render(); return; }
      if (b.dataset.col) { colour = b.dataset.col; const m = sel && list().find(x => x.id === sel); if (m && may(m)) put({ ...m, c: colour }); paintBar(); return; }
      if ('bold' in b.dataset) { bold = !bold; const m = sel && list().find(x => x.id === sel); if (m && m.kind === 'text' && may(m)) put({ ...m, b: bold }); if (editing) editing.ta.style.fontWeight = bold ? 700 : 500; paintBar(); return; }
      if (b.dataset.pw) { pw = b.dataset.pw; paintBar(); return; }
      if (b.dataset.size) { size = b.dataset.size; const m = sel && list().find(x => x.id === sel); if (m && m.kind === 'text' && may(m)) put({ ...m, sz: size }); if (editing) sizeEditor(); paintBar(); return; }
      if ('undo' in b.dataset) { const st = undo.pop(); if (st) { apply(st, true); redo.push(st); } paintBar(); return; }
      if ('redo' in b.dataset) { const st = redo.pop(); if (st) { apply(st, false); undo.push(st); } paintBar(); return; }
      if ('del' in b.dataset) { if (sel) del(sel); paintBar(); return; }
      if ('clear' in b.dataset) { if (b.dataset.armed) { const mine = list().filter(m => o.isHost() || m.mine); mine.forEach(m => del(m.id, false)); undo.length = 0; redo.length = 0; paintBar(); toast(mine.length + (mine.length === 1 ? ' marking cleared' : ' markings cleared')); return; }
        b.dataset.armed = '1'; b.textContent = 'Tap again to clear'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = o.isHost() ? 'Clear all' : 'Clear mine'; } }, 3000); }
    });

    /* ---------- pointer ---------- */
    const hitAt = (x, y) => { root.classList.add('mk-hitting'); const els = document.elementsFromPoint(x, y); if (!(open && (tool === 'eraser' || tool === 'select' || tool === 'text'))) root.classList.remove('mk-hitting');
      const h = els.find(el => el.dataset && (el.dataset.handle || el.closest && el.closest('[data-mid]') && svg.contains(el))); if (!h) return null;
      if (h.dataset.handle) return { handle: h.dataset.handle }; return { id: h.closest('[data-mid]').dataset.mid }; };
    B.setCapture(e => {
      if (e.pointerType === 'pen') penSeen = true;
      if (!open || tool === 'move' || !o.canDraw()) return false;
      if (e.pointerType === 'touch' && penSeen) return false;   // with a stylus, fingers pan
      if (e.button > 0) return false;
      start(e); return true;
    });
    const near = () => Math.max(24, 30 / B.scale());   // an arrow end this close to a note (about 30 px on screen) attaches to it
    function start(e) {
      e.preventDefault(); const p = B.toWorld(e.clientX, e.clientY), x = r1(p.x), y = r1(p.y);
      try { B.view.setPointerCapture(e.pointerId); } catch (_) { }
      if (tool === 'pen' || tool === 'hl') act = { kind: 'draw', live: { id: rid(), kind: tool, c: colour, w: pw, pts: [[x, y]] } };
      else if (tool === 'arrow' || tool === 'select') {
        const h = hitAt(e.clientX, e.clientY);
        if (h && h.handle) { const m = list().find(z => z.id === h.handle); if (m && may(m)) act = { kind: 'bend', m, orig: m }; }
        else if (tool === 'arrow') { const k = B.noteAt(x, y, near()); act = { kind: 'arrow', live: { id: rid(), kind: 'arrow', c: colour, a: { x, y, k: k || null }, b: { x, y, k: null }, bend: 0 } }; sel = null; }
        else if (h && h.id) { sel = h.id; const m = list().find(z => z.id === h.id); bold = !!(m && m.b); size = (m && m.sz) || size; act = m && may(m) ? { kind: 'move', m, x0: x, y0: y, moved: false } : null; paintBar(); }
        else { sel = null; paintBar(); }
      } else if (tool === 'eraser') { act = { kind: 'erase' }; const h = hitAt(e.clientX, e.clientY); if (h && h.id) del(h.id); }
      else if (tool === 'text') { const h = hitAt(e.clientX, e.clientY); const m = h && h.id && list().find(z => z.id === h.id && z.kind === 'text');
        commitText(); if (m && may(m)) editText(m); else if (!m) editText({ id: rid(), kind: 'text', c: colour, x, y, t: '', b: bold, sz: size }, true); act = null; }
      render();
      const mv = ev => move(ev), up = ev => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); end(ev); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }
    function move(e) {
      if (!act) return; const p = B.toWorld(e.clientX, e.clientY), x = r1(p.x), y = r1(p.y);
      if (act.kind === 'draw') { const L = act.live.pts, l = L[L.length - 1]; if (Math.hypot(x - l[0], y - l[1]) * B.scale() > 2.5) { L.push([x, y]); render(); } }
      else if (act.kind === 'arrow') { act.live.b = { x, y, k: B.noteAt(x, y, near()) }; if (act.live.b.k && act.live.b.k === act.live.a.k) act.live.b.k = null; render(); }
      else if (act.kind === 'bend') { const g = arrowGeom(act.m, pos), v = 2 * ((x - g.mid[0]) * g.n[0] + (y - g.mid[1]) * g.n[1]); act.m = { ...act.m, bend: r1(Math.abs(v) < 6 ? 0 : v) }; pend.set(act.m.id, act.m); render(); }
      else if (act.kind === 'move') { const dx = x - act.x0, dy = y - act.y0; if (!act.moved && Math.hypot(dx, dy) * B.scale() < 4) return; act.moved = true; act.cur = shift(act.m, dx, dy); pend.set(act.m.id, act.cur); render(); }
      else if (act.kind === 'erase') { const h = hitAt(e.clientX, e.clientY); if (h && h.id) del(h.id); }
    }
    function end() {
      const a = act; act = null; if (!a) return;
      if (a.kind === 'draw') { const L = a.live.pts; if (L.length === 1) L.push([L[0][0] + .5, L[0][1] + .5]); put(a.live); }
      else if (a.kind === 'arrow') { const m = a.live, g = arrowGeom(m, pos); if (g.len * B.scale() < 18 && !(m.a.k && m.b.k)) { render(); return; } m.bend = r1(Math.min(220, g.len * .18)); put(m); sel = m.id; paintBar(); }
      else if (a.kind === 'bend') { pend.delete(a.m.id); put(a.m, false); undo.push({ before: a.orig, after: a.m }); redo.length = 0; paintBar(); }
      else if (a.kind === 'move' && a.moved) { pend.delete(a.m.id); put(a.cur); }
      render();
    }
    const shift = (m, dx, dy) => m.kind === 'text' ? { ...m, x: r1(m.x + dx), y: r1(m.y + dy) } : m.kind === 'arrow' ? { ...m, a: m.a.k ? m.a : { ...m.a, x: r1(m.a.x + dx), y: r1(m.a.y + dy) }, b: m.b.k ? m.b : { ...m.b, x: r1(m.b.x + dx), y: r1(m.b.y + dy) } } : { ...m, pts: m.pts.map(([x, y]) => [r1(x + dx), r1(y + dy)]) };

    /* ---------- typing text ---------- */
    function sizeEditor() { if (!editing) return; const fs = (SZ[size] || SZ.m) * B.scale(); editing.ta.style.fontSize = fs + 'px'; editing.ta.style.lineHeight = 1.2; }
    function editText(m, isNew) {
      const wr = B.world.getBoundingClientRect(), rr = root.getBoundingClientRect(), s = B.scale();
      const ta = document.createElement('textarea'); ta.className = 'mk-ed'; ta.value = m.t || ''; ta.rows = 1; ta.setAttribute('aria-label', 'Text on the board');
      ta.style.left = (wr.left - rr.left + m.x * s) + 'px'; ta.style.top = (wr.top - rr.top + m.y * s) + 'px'; ta.style.color = COL[m.c] || COL.ink; ta.style.fontWeight = m.b ? 700 : 500;
      root.appendChild(ta); bold = !!m.b; size = m.sz || size; editing = { ta, m, isNew }; sizeEditor(); paintBar();
      if (!isNew) pend.set(m.id, null), render();
      const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; ta.style.width = 'auto'; ta.style.width = Math.max(120, ta.scrollWidth + 8) + 'px'; };
      ta.addEventListener('input', grow); grow();
      ta.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); commitText(true); } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); } });
      ta.addEventListener('blur', () => setTimeout(() => { if (editing && editing.ta === ta && !root.querySelector('.mk-bar:hover')) commitText(); }, 120));
      setTimeout(() => ta.focus(), 0);
    }
    function commitText(cancel) {
      if (!editing) return; const { ta, m, isNew } = editing; editing = null; const t = ta.value.replace(/\s+$/, '').slice(0, 400); ta.remove();
      if (!isNew) pend.delete(m.id);
      if (cancel) { render(); return; }
      if (!t) { if (!isNew) del(m.id); else render(); return; }
      put({ ...m, t, b: bold, sz: size, c: m.c || colour });
    }
    const key = e => { if (!open || editing || /input|textarea|select/i.test((document.activeElement || {}).tagName || '')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); del(sel); paintBar(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); box.querySelector(e.shiftKey ? '[data-redo]' : '[data-undo]')?.click(); }
      else if (e.key === 'Escape') { sel = null; paintBar(); render(); } };
    addEventListener('keydown', key);
    paintBar();
    return { set, render, list, refresh() { paintBar(); render(); }, destroy() { removeEventListener('keydown', key); commitText(true); box.remove(); B.setCapture(null); } };
  }

  window.NPIMarks = { attach, draw, COL };
})();
