/* Next Pattern Intelligence · the canvas editor (Next Pattern Studio → Canvases).
   Draw rectangular fields on a grid, drag and resize them, name each field and its question, set the colour key,
   choose free or step-by-step, preview, save, and choose whether it shows in the public gallery.
   Each saved canvas gets its own page (#canvas-<id>) and PDF, and can be used for walls and canvas sessions.
   NPIEditor.mount(el, store)   the list of canvases, and the editor */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => window.NPISticky ? NPISticky.toast(t) : alert(t);
  const U = 40;   // editor units per grid cell
  const TONES = [['', 'White'], ['t1', 'Teal'], ['t2', 'Sand'], ['t3', 'Lilac'], ['t4', 'Rose']];
  const TFILL = { '': '#FFFFFF', t1: '#F3F7F7', t2: '#FBF6EC', t3: '#F4F1F8', t4: '#F8F1EE' };
  const NOTE = [['c1', '#FFF1B8', 'Yellow'], ['c2', '#F8D3C6', 'Coral'], ['c3', '#CFE8EA', 'Teal'], ['c4', '#D9E3EE', 'Blue'], ['c5', '#E8E2F2', 'Lilac']];
  const blank = () => ({ id: null, name: '', about: '', cols: 12, rows: 8, mode: 'all', public: false, legend: {}, steps: [], fields: [
    { k: 'f1', n: 'Where we are', q: 'What is true today?', c: 0, r: 0, cs: 4, rs: 4, tone: '' },
    { k: 'f2', n: 'What gets in the way', q: 'Where does work wait, loop or need a workaround?', c: 4, r: 0, cs: 4, rs: 4, tone: '' },
    { k: 'f3', n: 'Where we want to be', q: 'What would good look like in a year?', c: 8, r: 0, cs: 4, rs: 4, tone: 't1' },
    { k: 'f4', n: 'First moves', q: 'What will we do next, who owns it, and by when?', c: 0, r: 4, cs: 12, rs: 4, tone: '' }] });

  function mount(el, store) {
    let view = 'list', d = null, sel = null, dirty = false;
    async function list() {
      view = 'list'; el.innerHTML = '<p class="small">Loading canvases…</p>';
      let xs = []; try { xs = await store.listTemplates(); } catch (e) { }
      if (window.NPITemplates) NPITemplates.set(xs);
      el.innerHTML = `<div class="rhead" style="margin:0 0 8px"><div><h3 style="margin:0">Canvas editor</h3><p class="small" style="margin:4px 0 0">Make your own canvases. Each gets its own page and printable PDF, and can be used for canvas sessions.</p></div><button class="btn solid" type="button" data-new>+ New canvas</button></div>
        ${xs.length ? `<div class="edlist">${xs.map(t => { const T = NPITemplates.get(t.id); return `<div class="edrow"><svg viewBox="0 0 ${T.w} ${T.h}" aria-hidden="true">${T.zones.map(z => `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="14" fill="${TFILL[z.tone || ''] || '#fff'}" stroke="#262626" stroke-width="8"/>`).join('')}</svg>
          <div><b>${esc(t.name || 'Untitled canvas')}</b><span class="small">${(t.fields || []).length} fields · ${t.mode === 'steps' ? 'step by step' : 'free'} · ${t.public ? 'in the public gallery' : 'Studio only'}</span></div>
          <span class="edacts">${t.public ? `<a class="btn quiet" href="#canvas-${esc(t.id)}">Page</a>` : ''}<button class="btn quiet" type="button" data-pdf="${esc(t.id)}">PDF</button><button class="btn" type="button" data-edit="${esc(t.id)}">Edit</button></span></div>`; }).join('')}</div>`
          : '<p class="small" style="margin:0">No canvases of your own yet.</p>'}`;
      el.querySelector('[data-new]').onclick = () => edit(blank());
      el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(JSON.parse(JSON.stringify(xs.find(t => t.id === b.dataset.edit)))));
      el.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => window.NPIPdf && NPIPdf.canvas(NPITemplates.get(b.dataset.pdf)));
    }
    const overlaps = (f, all) => all.some(g => g !== f && g.k !== f.k && f.c < g.c + g.cs && g.c < f.c + f.cs && f.r < g.r + g.rs && g.r < f.r + f.rs);
    const fits = f => f.c >= 0 && f.r >= 0 && f.c + f.cs <= d.cols && f.r + f.rs <= d.rows && f.cs >= 2 && f.rs >= 2;
    const nextKey = () => { let i = 1; while (d.fields.some(f => f.k === 'f' + i)) i++; return 'f' + i; };

    function edit(def) {
      view = 'edit'; d = def; d.legend = d.legend || {}; d.steps = d.steps || []; sel = d.fields[0] ? d.fields[0].k : null; dirty = false; paint();
    }
    function grid() {
      const W = d.cols * U, H = d.rows * U, F = d.fields.find(f => f.k === sel);
      let g = `<svg class="edgrid" viewBox="0 0 ${W} ${H}" role="application" aria-label="Canvas grid: drag on empty space to add a field">`;
      for (let c = 0; c <= d.cols; c++) g += `<path d="M${c * U} 0V${H}" class="gl"/>`; for (let r = 0; r <= d.rows; r++) g += `<path d="M0 ${r * U}H${W}" class="gl"/>`;
      d.fields.forEach(f => { const on = f.k === sel, step = d.mode === 'steps' ? (d.steps.indexOf(f.k) + 1 || '') : '';
        g += `<g class="edf${on ? ' on' : ''}" data-f="${esc(f.k)}"><rect x="${f.c * U + 2}" y="${f.r * U + 2}" width="${f.cs * U - 4}" height="${f.rs * U - 4}" rx="5" fill="${TFILL[f.tone || ''] || '#fff'}"/>
          <text x="${f.c * U + 8}" y="${f.r * U + 18}" class="edn">${step ? step + '. ' : ''}${esc(f.n || 'Field')}</text>${f.q ? `<text x="${f.c * U + 8}" y="${f.r * U + 32}" class="edq">${esc(f.q.length > f.cs * 7 ? f.q.slice(0, f.cs * 7 - 1) + '…' : f.q)}</text>` : ''}
          ${on ? `<rect class="edh" data-h="${esc(f.k)}" x="${(f.c + f.cs) * U - 13}" y="${(f.r + f.rs) * U - 13}" width="16" height="16" rx="3"/>` : ''}</g>`; });
      return g + '<rect class="edghost" x="0" y="0" width="0" height="0" rx="5" hidden/></svg>';
    }
    function paint() {
      const F = d.fields.find(f => f.k === sel);
      el.innerHTML = `<div class="ed"><div class="rhead" style="margin:0 0 10px"><button class="btn quiet" type="button" data-back>← All canvases</button><div class="rbtns"><button class="btn quiet" type="button" data-prev>Preview</button>${d.id ? '<button class="btn quiet" type="button" data-del>Delete</button>' : ''}<button class="btn solid" type="button" data-save>Save canvas</button></div></div>
        <div class="edtop"><div class="fld"><label for="edName">Name</label><input id="edName" maxlength="80" value="${esc(d.name)}" placeholder="e.g. Service journey canvas"></div>
          <div class="fld"><label for="edAbout">What it is for <span class="small">(shown in the gallery)</span></label><input id="edAbout" maxlength="200" value="${esc(d.about)}"></div>
          <div class="fld edsm"><label for="edCols">Columns</label><input id="edCols" type="number" min="6" max="24" value="${d.cols}"></div>
          <div class="fld edsm"><label for="edRows">Rows</label><input id="edRows" type="number" min="4" max="16" value="${d.rows}"></div>
          <div class="fld"><label for="edMode">How people use it</label><select id="edMode"><option value="all" ${d.mode !== 'steps' ? 'selected' : ''}>Free: every field open</option><option value="steps" ${d.mode === 'steps' ? 'selected' : ''}>Step by step: one field at a time</option></select></div>
          <label class="acheck" style="align-self:end"><input type="checkbox" id="edPub" ${d.public ? 'checked' : ''}> <span>Show in the public gallery</span></label></div>
        <p class="small" style="margin:12px 0 6px">Drag on empty space to add a field. Tap a field to select it, drag it to move it, and drag its corner to resize it. Fields are at least 2 × 2 squares and can’t overlap.</p>
        <div class="edwrap">${grid()}</div>
        <div class="edside">
          <div class="panel edfield">${F ? `<h3>Field</h3><div class="fld"><label for="efN">Name</label><input id="efN" maxlength="40" value="${esc(F.n)}"></div>
            <div class="fld"><label for="efQ">Question</label><textarea id="efQ" rows="2" maxlength="160">${esc(F.q)}</textarea></div>
            <div class="fld"><span class="edlab">Background</span><div class="edtones">${TONES.map(([k, n]) => `<button type="button" data-tone="${k}" aria-pressed="${(F.tone || '') === k}" title="${n}" style="background:${TFILL[k]}">${n}</button>`).join('')}</div></div>
            ${d.mode === 'steps' ? `<div class="aact" style="justify-content:flex-start;margin-top:8px"><span class="small">Step ${d.steps.indexOf(F.k) + 1} of ${d.steps.length}</span><button type="button" class="btn quiet" data-up>Earlier</button><button type="button" class="btn quiet" data-down>Later</button></div>` : ''}
            <button type="button" class="btn quiet" data-fdel style="margin-top:10px">Delete field</button>` : '<p class="small" style="margin:0">Select a field, or drag on empty space to add one.</p>'}</div>
          <div class="panel"><h3>Colour key</h3><p class="small" style="margin-top:-4px">Give a colour a meaning, such as Friction or Idea. Only colours with a meaning are offered when people post. Leave all empty to offer every colour.</p>
            ${NOTE.map(([k, c, n]) => `<div class="edkey"><i style="background:${c}"></i><input data-key="${k}" maxlength="24" placeholder="${n}" value="${esc(d.legend[k] || '')}" aria-label="Meaning of ${n}"></div>`).join('')}</div></div>
        <div id="edPrev"></div></div>`;
      const $ = s => el.querySelector(s);
      const touch = () => { dirty = true; };
      $('#edName').oninput = e => { d.name = e.target.value; touch(); }; $('#edAbout').oninput = e => { d.about = e.target.value; touch(); };
      $('#edPub').onchange = e => { d.public = e.target.checked; touch(); };
      $('#edMode').onchange = e => { d.mode = e.target.value; if (d.mode === 'steps') d.steps = [...d.steps.filter(k => d.fields.some(f => f.k === k)), ...d.fields.map(f => f.k).filter(k => !d.steps.includes(k))]; touch(); paint(); };
      const resize = () => { const c = Math.max(6, Math.min(24, +$('#edCols').value || 12)), r = Math.max(4, Math.min(16, +$('#edRows').value || 8));
        if (d.fields.some(f => f.c + f.cs > c || f.r + f.rs > r)) { toast('Some fields would fall off the grid. Move or shrink them first.'); $('#edCols').value = d.cols; $('#edRows').value = d.rows; return; } d.cols = c; d.rows = r; touch(); paint(); };
      $('#edCols').onchange = resize; $('#edRows').onchange = resize;
      el.querySelectorAll('[data-key]').forEach(i => i.oninput = () => { const v = i.value.trim(); if (v) d.legend[i.dataset.key] = v; else delete d.legend[i.dataset.key]; touch(); });
      if (F) { $('#efN').oninput = e => { F.n = e.target.value; touch(); refresh(); }; $('#efQ').oninput = e => { F.q = e.target.value; touch(); refresh(); };
        el.querySelectorAll('[data-tone]').forEach(b => b.onclick = () => { F.tone = b.dataset.tone; touch(); paint(); });
        if ($('[data-up]')) { const mv = dir => { const i = d.steps.indexOf(F.k), j = i + dir; if (j < 0 || j >= d.steps.length) return; [d.steps[i], d.steps[j]] = [d.steps[j], d.steps[i]]; touch(); paint(); };
          $('[data-up]').onclick = () => mv(-1); $('[data-down]').onclick = () => mv(1); }
        $('[data-fdel]').onclick = () => { d.fields = d.fields.filter(f => f !== F); d.steps = d.steps.filter(k => k !== F.k); sel = d.fields[0] ? d.fields[0].k : null; touch(); paint(); }; }
      $('[data-back]').onclick = () => { if (dirty && !confirmLeave()) return; list(); };
      $('[data-save]').onclick = save;
      $('[data-prev]').onclick = preview;
      if ($('[data-del]')) { let armed = false; $('[data-del]').onclick = async e => { const b = e.target; if (!armed) { armed = true; b.textContent = 'Tap again to delete'; setTimeout(() => { armed = false; if (b.isConnected) b.textContent = 'Delete'; }, 3000); return; }
        try { await store.deleteTemplate(d.id); toast('Canvas deleted'); dirty = false; list(); } catch (err) { toast(err.message || 'Could not delete'); } }; }
      wire($('.edgrid'));
    }
    const confirmLeave = () => { const b = el.querySelector('[data-back]'); if (b.dataset.armed) return true; b.dataset.armed = '1'; b.textContent = 'Leave without saving?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '← All canvases'; } }, 3000); return false; };
    const refresh = () => { const w = el.querySelector('.edwrap'); if (w) { w.innerHTML = grid(); wire(w.querySelector('.edgrid')); } };
    // drawing, moving and resizing fields on the grid
    function wire(svg) {
      const cell = e => { const r = svg.getBoundingClientRect(); return { c: Math.max(0, Math.min(d.cols - 1, Math.floor((e.clientX - r.left) / r.width * d.cols))), r: Math.max(0, Math.min(d.rows - 1, Math.floor((e.clientY - r.top) / r.height * d.rows))) }; };
      const ghost = svg.querySelector('.edghost');
      svg.addEventListener('pointerdown', e => {
        const h = e.target.closest('[data-h]'), g = e.target.closest('[data-f]'), p = cell(e); e.preventDefault();
        let act = null;
        if (h) { const f = d.fields.find(x => x.k === h.dataset.h); act = { kind: 'size', f, o: { ...f } }; }
        else if (g) { const f = d.fields.find(x => x.k === g.dataset.f); if (sel !== f.k) { sel = f.k; paint(); return; } act = { kind: 'move', f, o: { ...f }, p }; }
        else act = { kind: 'new', p };
        try { svg.setPointerCapture(e.pointerId); } catch (_) { }
        const mv = ev => { const q = cell(ev);
          if (act.kind === 'new') { const c = Math.min(act.p.c, q.c), r = Math.min(act.p.r, q.r), cs = Math.abs(q.c - act.p.c) + 1, rs = Math.abs(q.r - act.p.r) + 1; act.box = { c, r, cs, rs };
            ghost.removeAttribute('hidden'); ghost.setAttribute('x', c * U + 2); ghost.setAttribute('y', r * U + 2); ghost.setAttribute('width', cs * U - 4); ghost.setAttribute('height', rs * U - 4);
            ghost.classList.toggle('bad', cs < 2 || rs < 2 || overlaps({ k: '_', c, r, cs, rs }, d.fields)); return; }
          const t = act.kind === 'move' ? { ...act.f, c: act.o.c + q.c - act.p.c, r: act.o.r + q.r - act.p.r } : { ...act.f, cs: Math.max(2, q.c - act.o.c + 1), rs: Math.max(2, q.r - act.o.r + 1) };
          if (fits(t) && !overlaps(t, d.fields)) { Object.assign(act.f, { c: t.c, r: t.r, cs: t.cs, rs: t.rs }); dirty = true; refresh(); } };
        const up = () => { svg.removeEventListener('pointermove', mv); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up);
          if (act.kind === 'new') { ghost.setAttribute('hidden', ''); const b = act.box; if (!b) return;
            const f = { k: nextKey(), n: 'New field', q: '', ...b, tone: '' };
            if (b.cs < 2 || b.rs < 2) { toast('Fields need at least 2 × 2 squares.'); return; }
            if (overlaps(f, d.fields)) { toast('Fields can’t overlap.'); return; }
            d.fields.push(f); if (d.mode === 'steps') d.steps.push(f.k); sel = f.k; dirty = true; paint(); setTimeout(() => { const n = el.querySelector('#efN'); if (n) { n.focus(); n.select(); } }, 0); }
          else paint(); };
        svg.addEventListener('pointermove', mv); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      });
    }
    const valid = () => { if (!d.name.trim()) return 'Give the canvas a name.'; if (!d.fields.length) return 'Add at least one field.'; if (d.fields.some(f => !String(f.n || '').trim())) return 'Every field needs a name.'; return ''; };
    function preview() { const box = el.querySelector('#edPrev'); if (box.innerHTML) { box.innerHTML = ''; return; }
      const T = NPITemplates.build({ ...d, id: d.id || 'preview' });
      box.innerHTML = `<div class="panel" style="margin-top:14px"><div class="rhead" style="margin:0 0 8px"><h3 style="margin:0">Preview: ${esc(T.name)}</h3><button class="btn quiet" type="button" data-pdf>Download the PDF</button></div><div class="board edpb"></div></div>`;
      const B = NPIBoard.create(box.querySelector('.edpb'), { noteHTML: n => `<div class="note c1" data-k="${esc(n.key)}">${esc(n.text)}</div>`, movable: () => false });
      B.render({ notes: [], template: T, step: T.mode === 'steps' ? 0 : null, seed: 'preview' }); setTimeout(() => B.fit(), 60);
      box.querySelector('[data-pdf]').onclick = () => window.NPIPdf && NPIPdf.canvas(T); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    async function save() { const err = valid(); if (err) { toast(err); return; }
      const def = { id: d.id || undefined, name: d.name.trim(), about: d.about.trim(), cols: d.cols, rows: d.rows, mode: d.mode === 'steps' ? 'steps' : 'all', public: !!d.public, legend: d.legend,
        steps: d.mode === 'steps' ? d.steps : [], fields: d.fields.map(f => ({ k: f.k, n: String(f.n).trim().slice(0, 40), q: String(f.q || '').trim().slice(0, 160), c: f.c, r: f.r, cs: f.cs, rs: f.rs, tone: f.tone || '' })) };
      const b = el.querySelector('[data-save]'); b.disabled = true;
      try { const id = await store.saveTemplate(def); d.id = id; dirty = false; NPITemplates.set(await store.listTemplates()); toast('Canvas saved'); paint(); }
      catch (e) { toast(e.message || 'Could not save the canvas'); b.disabled = false; } }
    list();
  }
  window.NPIEditor = { mount };
})();
