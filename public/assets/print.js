/* Next Pattern Intelligence · printing a wall or a canvas.
   NPIPrint.wall(canvas, notes, { moves, marks, title })
   Page 1: the whole board on one landscape page, with the question, the date, the fields and the colour key.
   Next pages: every note as text, grouped by field (or by theme), then the AI themes and synthesis if they exist.
   Uses the browser's print dialog: choose Letter or 11 × 17 (tabloid), or "Save as PDF". Names are never printed. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLS = ['c1', 'c2', 'c3', 'c4', 'c5'];
  let board = null;

  function cleanup() { const r = document.getElementById('npiPrint'); if (board) { try { board.destroy(); } catch (e) { } board = null; } if (r) r.remove(); document.body.classList.remove('printing'); }
  addEventListener('afterprint', () => setTimeout(cleanup, 50));

  function wall(c, notes, o = {}) {
    cleanup();
    const T = window.NPITemplates ? NPITemplates.get(c.template || 'blank') : {}, zones = T.zones || null, legend = T.legend || null;
    const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const brand = o.title || (zones ? T.name : 'Next Pattern Sticky');
    const live = notes.filter(n => !n.pending && !(c.hidden || []).includes(n.key));
    const chip = col => `<i class="pchip ${COLS.includes(col) ? col : 'c1'}"></i>`;
    const item = n => `<li>${chip(n.colour)}<span>${esc(n.text)}${legend && legend[n.colour] ? ` <em>${esc(legend[n.colour])}</em>` : ''}</span></li>`;
    // the notes as text: by field, else by theme, else in the order they came
    let list = '';
    const themes = c.themes && c.themes.themes;
    if (zones) {
      zones.forEach(z => { const ns = live.filter(n => n.zone === z.k); list += `<div class="pgrp"><h3>${esc(z.n)} <small>${ns.length}</small></h3>${z.q ? `<p class="pq">${esc(z.q)}</p>` : ''}${ns.length ? `<ul>${ns.map(item).join('')}</ul>` : '<p class="pq">No notes.</p>'}</div>`; });
      const loose = live.filter(n => !zones.some(z => z.k === n.zone));
      if (loose.length) list += `<div class="pgrp"><h3>Not placed yet <small>${loose.length}</small></h3><ul>${loose.map(item).join('')}</ul></div>`;
    } else if (themes) {
      const by = Object.fromEntries(live.map(n => [n.key, n])), used = new Set();
      themes.forEach(t => { const ns = t.noteIds.map(k => by[k]).filter(Boolean); ns.forEach(n => used.add(n.key)); if (ns.length) list += `<div class="pgrp"><h3>${esc(t.name)} <small>${ns.length}</small></h3><p class="pq">${esc(t.summary)}</p><ul>${ns.map(item).join('')}</ul></div>`; });
      const rest = live.filter(n => !used.has(n.key));
      if (rest.length) list += `<div class="pgrp"><h3>New since the themes <small>${rest.length}</small></h3><ul>${rest.map(item).join('')}</ul></div>`;
    } else list = `<div class="pgrp"><ul>${live.map(item).join('')}</ul></div>`;
    const sm = c.summary;
    const keyHTML = legend ? `<div class="pkey">${Object.entries(legend).map(([k, v]) => `<span>${chip(k)}${esc(v)}</span>`).join('')}</div>` : '';
    const root = document.createElement('div'); root.id = 'npiPrint'; root.className = 'printarea';
    root.innerHTML = `<section class="pp pfirst"><header class="ph"><div><p class="pe">${esc(brand)} · ${esc(date)}</p><h1>${esc(c.question || T.name || '')}</h1>
        <p class="pm">${c.label ? esc(c.label) + ' · ' : ''}${live.length} ${live.length === 1 ? 'note' : 'notes'}${c.code ? ' · code ' + esc(c.code) : ''}</p></div>
        <div class="plogo">Next Pattern <b>Intelligence</b><small>by Next Pattern Intel</small></div></header>
      <div class="pboard"></div>${keyHTML}</section>
      <section class="pp plist"><header class="ph sm"><div><p class="pe">${esc(brand)} · ${esc(date)}</p><h2>${esc(c.question || '')}</h2></div></header>
      ${sm ? `<div class="psum"><h3>What people said</h3><p>${esc(sm.summary)}</p>${sm.takeaways && sm.takeaways.length ? `<ul>${sm.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>` : ''}
      <div class="pcols">${list}</div><p class="pfoot">Printed from Next Pattern Intelligence · nextpatternintelligence.com · names are never printed</p></section>`;
    document.body.appendChild(root); document.body.classList.add('printing');
    board = NPIBoard.create(root.querySelector('.pboard'), { noteHTML: n => `<div class="note ${COLS.includes(n.colour) ? n.colour : 'c1'}" data-k="${esc(n.key)}">${esc(n.text)}</div>`, movable: () => false });
    board.render({ notes: live, moves: o.moves || {}, template: zones ? T : null, step: null, seed: c.id || 'print', themes: !zones && c.mode === 'grouped' && themes ? themes : null });
    // drawings, text and arrows from the board (assets/marks.js), when shown
    if (o.marks && o.marks.length && window.NPIMarks) { const svg = root.querySelector('.nb-marks'), z = board.size(); svg.setAttribute('width', z.w); svg.setAttribute('height', z.h); svg.setAttribute('viewBox', `0 0 ${z.w} ${z.h}`); svg.innerHTML = NPIMarks.draw(o.marks, k => board.notePos(k)); }
    // a transformed board still counts at full size when Chrome lays out a print, and the page shrinks to fit it.
    // So for print, the board's fitted scale becomes a zoom, which takes the board's real size.
    const toZoom = () => { const w = root.querySelector('.nb-world'), m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([\d.]+)\)/.exec(w.style.transform || '');
      if (!m) return; const tx = +m[1], ty = +m[2], sc = +m[3]; w.classList.add('pz'); w.style.zoom = sc; w.style.left = (tx / sc) + 'px'; w.style.top = (ty / sc) + 'px'; };
    requestAnimationFrame(() => { board.fit(); setTimeout(() => { board.fit(); toZoom(); window.print(); }, 350); });
  }
  window.NPIPrint = { wall };
})();
