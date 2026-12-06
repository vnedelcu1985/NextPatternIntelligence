/* Next Pattern Intelligence · a canvas as a guided activity (#do-<template>).

   For one person, on their own device. Nothing is sent anywhere unless they ask for a conversation.
     1. Your question  (optional: what are you working through?)
     2. One zone at a time: its prompt, your notes for it
     3. Your canvas: the finished board, what you might notice, and three endings:
        keep it yourself (print or save as PDF, keep on this device, or clear it),
        talk it through with us, or run it with your team (both through the request form).
   The notes live in the same practice canvas as the full board (#try-<template>), so the two always agree.
   Unless kept, a practice canvas is cleared after 30 days without use (see PostIt.practiceSweep).

   NPIActivity.render(el, tid) · NPIActivity.close() */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => window.NPISticky ? NPISticky.toast(t) : null;
  const fmtDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  let un = [], board = null;

  function close() { un.forEach(u => { try { u && u(); } catch (e) { } }); un = []; if (board) { board.destroy(); board = null; } }

  async function render(el, tid) {
    close();
    await PostIt.ready;
    const T = NPITemplates.get(tid);
    if (!T || T.id !== tid || !T.public || !T.zones) { el.innerHTML = '<p>This canvas isn’t available.</p><a class="btn" href="#canvas">All canvases</a>'; return; }
    const ps = PostIt.practiceStore(), id = await PostIt.practiceWall(tid);
    const order = (T.steps || T.zones.map(z => z.k)).map(k => T.zones.find(z => z.k === k)).filter(Boolean);
    const N = order.length + 2;   // the question, each zone, your canvas
    const legend = T.legend && Object.keys(T.legend).length ? T.legend : null;
    const COLS = legend ? Object.keys(legend) : ['c1', 'c2', 'c3', 'c4', 'c5'];
    let notes = [], moves = {}, step = Math.min(PostIt.practiceInfo(tid).step || 0, N - 1), col = COLS[0], editing = null;
    un.push(ps.watchNotes(id, ns => { notes = ns; if (step > 0 && step < N - 1) paintZone(); else if (step === N - 1) paintEnd(); }));
    un.push(ps.watchMoves(id, m => { moves = m || {}; if (step === N - 1) paintEnd(); }));
    const zoneOf = n => (moves[n.key] && moves[n.key].z) || n.zone;
    const go = i => { step = Math.max(0, Math.min(N - 1, i)); PostIt.practiceSet(tid, { step, t: Date.now() }); editing = null; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); };

    function shell(inner) {
      const pills = [['Your question'], ...order.map(z => [z.n]), ['Your canvas']];
      el.innerHTML = `<div class="act">
        <a class="btn quiet" href="#canvas-${esc(tid)}">← ${esc(T.name)}</a>
        <div class="acthead"><p class="eyebrow2">Canvas activity</p><h1>${esc(T.name).replace(/(\S+)$/, '<span class="pk">$1</span>')}</h1>
          <p class="actpriv"><b>Just for you.</b> Saved on this device only; nothing is sent to us unless you choose to.</p></div>
        <nav class="psteps" aria-label="Steps">${pills.map(([n], i) => `<button type="button" data-go="${i}" ${i === step ? 'aria-current="step"' : ''} class="${i < step ? 'done' : ''}"><i>${i === 0 ? '?' : i === N - 1 ? '✓' : i}</i>${esc(n)}</button>`).join('')}</nav>
        <div class="actbody">${inner}</div>
        <div class="pnav"><button type="button" class="btn quiet" data-go="${step - 1}" ${step === 0 ? 'disabled' : ''}>← Back</button>
          <a class="small actfull" href="#try-${esc(tid)}">See the full board</a>
          ${step < N - 1 ? `<button type="button" class="btn solid" data-go="${step + 1}">${step === N - 2 ? 'See your canvas →' : 'Next →'}</button>` : '<span></span>'}</div></div>`;
      el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
      const cur = el.querySelector('.psteps [aria-current]'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    function paint() { if (step === 0) paintQuestion(); else if (step === N - 1) paintEnd(); else paintZone(); }

    // 1. the question
    function paintQuestion() {
      if (board) { board.destroy(); board = null; }
      shell(`<div class="panel actq"><h2>What are you working through?</h2>
        <p>A challenge, a decision or a question you keep coming back to. It sits at the top of your canvas. You can leave it blank.</p>
        <textarea id="actQ" rows="3" maxlength="200" placeholder="e.g. Why do our projects keep slipping?">${esc(PostIt.practiceInfo(tid).q)}</textarea>
        <p class="small" style="margin:10px 0 0">Then you’ll go through the canvas one part at a time: ${order.length} parts, about 15 minutes. Add as many or as few notes as you like.</p></div>`);
      const q = el.querySelector('#actQ'); let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => PostIt.practiceSet(tid, { q: q.value.trim().slice(0, 200), t: Date.now() }), 300); };
    }

    // 2. one zone
    function paintZone() {
      if (board) { board.destroy(); board = null; }
      const z = order[step - 1], mine = notes.filter(n => zoneOf(n) === z.k);
      const kept = document.activeElement && document.activeElement.id === 'actT' ? el.querySelector('#actT').value : (editing ? (notes.find(n => n.key === editing) || {}).text || '' : '');
      shell(`<div class="actzone">
        <div class="panel actprompt"><p class="small" style="margin:0 0 4px">Part ${step} of ${order.length}</p><h2>${esc(z.n)}</h2><p class="actqq">${esc(z.q || '')}</p>
          ${legend ? `<fieldset class="actcols"><legend class="small">What kind of note?</legend>${COLS.map(c => `<label class="${c}"><input type="radio" name="actc" value="${c}" ${c === col ? 'checked' : ''}><span>${esc(legend[c])}</span></label>`).join('')}</fieldset>` : `<div class="actcols" role="radiogroup" aria-label="Colour">${COLS.map(c => `<label class="${c}"><input type="radio" name="actc" value="${c}" ${c === col ? 'checked' : ''}><span class="sr">${esc((NPISticky.CNAMES || {})[c] || c)}</span></label>`).join('')}</div>`}
          <label class="sr" for="actT">Your note</label><textarea id="actT" rows="3" maxlength="300" placeholder="Write one thought per note…">${esc(kept)}</textarea>
          <div class="actadd"><button type="button" class="btn solid" id="actAdd">${editing ? 'Save note' : 'Add note'}</button>${editing ? '<button type="button" class="btn quiet" id="actCancel">Cancel</button>' : ''}<span class="small">${mine.length ? mine.length + (mine.length === 1 ? ' note here' : ' notes here') : 'No notes here yet'}</span></div></div>
        <div class="actnotes" aria-live="polite">${mine.map(n => `<div class="note ${esc(n.colour || 'c1')}${n.key === editing ? ' editing' : ''}" data-k="${esc(n.key)}"><span>${esc(n.text)}</span>${legend && legend[n.colour] ? `<small>${esc(legend[n.colour])}</small>` : ''}<div class="actna"><button type="button" data-ed="${esc(n.key)}" aria-label="Edit this note">Edit</button><button type="button" data-del="${esc(n.key)}" aria-label="Delete this note">×</button></div></div>`).join('') || '<p class="small actnone">Your notes for this part show here.</p>'}</div></div>`);
      const ta = el.querySelector('#actT'), add = async () => {
        const text = ta.value.trim(); if (!text) { ta.focus(); return; }
        const c = (el.querySelector('[name=actc]:checked') || {}).value || col; col = c;
        try {
          if (editing) { await ps.updateNote(id, editing, { text, colour: c }); editing = null; }
          else await ps.addNote(id, { text, colour: c, zone: z.k, name: '' });
          PostIt.practiceTouch(tid); ta.value = ''; paintZone(); el.querySelector('#actT').focus();
        } catch (e) { toast(e.message || 'Could not save that note'); }
      };
      el.querySelector('#actAdd').onclick = add;
      ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } };
      el.querySelectorAll('[name=actc]').forEach(r => r.onchange = () => { col = r.value; });
      if (el.querySelector('#actCancel')) el.querySelector('#actCancel').onclick = () => { editing = null; paintZone(); };
      el.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { editing = b.dataset.ed; const n = notes.find(x => x.key === editing); if (n && COLS.includes(n.colour)) col = n.colour; paintZone(); const t = el.querySelector('#actT'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
      el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { try { await ps.deleteNote(id, b.dataset.del); PostIt.practiceTouch(tid); if (editing === b.dataset.del) editing = null; paintZone(); } catch (e) { toast(e.message); } });
      if (!('ontouchstart' in window)) ta.focus();
    }

    // 3. your canvas: what you made, and what happens to it
    function paintEnd() {
      const info = PostIt.practiceInfo(tid), cnt = k => notes.filter(n => zoneOf(n) === k).length;
      const filled = order.filter(z => cnt(z.k)), empty = order.filter(z => !cnt(z.k)), top = filled.slice().sort((a, b) => cnt(b.k) - cnt(a.k))[0];
      const fr = legend && legend.c2 ? order.map(z => [z, notes.filter(n => zoneOf(n) === z.k && n.colour === 'c2').length]).sort((a, b) => b[1] - a[1])[0] : null;
      const noticing = !notes.length ? ['Nothing on it yet. Go back through the parts, or open the full board.'] : [
        `${notes.length} ${notes.length === 1 ? 'note' : 'notes'} across ${filled.length} of ${order.length} parts.`,
        top && cnt(top.k) > 1 ? `Most of your thinking went to <b>${esc(top.n)}</b> (${cnt(top.k)} notes).` : '',
        fr && fr[1] > 1 ? `Friction gathers in <b>${esc(fr[0].n)}</b> (${fr[1]} friction notes).` : '',
        empty.length && empty.length < order.length ? `Nothing yet in ${empty.map(z => `<b>${esc(z.n)}</b>`).join(', ')}. Gaps are worth a second look: sometimes they’re where the answer is.` : ''
      ].filter(Boolean);
      const kept = info.keep ? 'Kept on this device until you clear it.' : `Kept on this device until ${fmtDay(info.until)} (30 days without use), then cleared.`;
      shell(`<div class="actend">
        <div class="panel actq"><h2>Your canvas</h2>${info.q ? `<p class="actqq">${esc(info.q)}</p>` : ''}
          <div class="cdboard actboard" id="actBoard"></div>
          <h3 style="margin:16px 0 6px">What you might notice</h3><ul class="actlist">${noticing.map(x => `<li>${x}</li>`).join('')}</ul></div>
        <h2 class="actwhat">What would you like to do with it?</h2>
        <div class="actways">
          <div class="panel actway"><h3>Keep it yourself</h3><p>Print it or save it as a PDF. ${kept}</p>
            <div class="actbtns"><button type="button" class="btn solid" id="actPrint">Print or save as PDF</button>
              <button type="button" class="btn quiet" id="actKeep">${info.keep ? 'Don’t keep it' : 'Keep on this device'}</button>
              <button type="button" class="btn quiet" id="actClear">Clear it</button></div></div>
          <div class="panel actway" id="actTalk"></div>
          <div class="panel actway" id="actTeam"></div>
        </div></div>`);
      // the board, read-only
      board = NPIBoard.create(el.querySelector('#actBoard'), { noteHTML: n => `<div class="note ${['c1', 'c2', 'c3', 'c4', 'c5'].includes(n.colour) ? n.colour : 'c1'}" data-k="${esc(n.key)}">${esc(n.text)}</div>`, movable: () => false, onOpen: () => { location.hash = 'try-' + tid; } });
      const mv = {}; Object.entries(moves).forEach(([k, v]) => { if (v && (v.x > 2 || v.y > 2)) mv[k] = v; });
      board.render({ notes, moves: mv, template: T, step: null, seed: id });
      requestAnimationFrame(() => board && board.fit());
      el.querySelector('#actPrint').onclick = () => NPIPrint.wall({ id, question: info.q || T.name, template: tid, label: T.name }, notes, { moves: mv, title: info.q || T.name });
      el.querySelector('#actKeep').onclick = () => { PostIt.practiceSet(tid, { keep: !info.keep, t: Date.now() }); toast(info.keep ? 'It will clear after 30 days without use' : 'Kept on this device'); paintEnd(); };
      const clr = el.querySelector('#actClear');
      clr.onclick = async () => { if (!clr.dataset.armed) { clr.dataset.armed = '1'; clr.textContent = 'Tap again to clear'; setTimeout(() => { if (clr.isConnected) { delete clr.dataset.armed; clr.textContent = 'Clear it'; } }, 4000); return; }
        await PostIt.practiceClear(tid); toast('Your canvas is cleared'); location.hash = 'canvas-' + tid; };
      // their notes go with a request only if they tick the box (read at sending time)
      const zn = k => (T.zones.find(z => z.k === k) || {}).n || '';
      const cv = { name: T.name + (info.q ? ': ' + info.q : ''), template: tid, get notes() { return notes.map(n => ({ t: n.text, z: zn(zoneOf(n)) })); } };
      NPICases.requestBox(el.querySelector('#actTalk'), { source: 'canvas', canvas: cv, kind: 'results', title: 'Talk it through', text: 'Want another perspective on what your canvas shows? Send it to us and we’ll get in touch. It’s only shared if you ask.', button: 'Talk it through with us' });
      NPICases.requestBox(el.querySelector('#actTeam'), { source: 'canvas', canvas: cv, kind: 'session', title: 'Run it with your team', text: 'The same canvas, live, with everyone adding notes from their phones. We set it up and run it with you.', button: 'Ask about a team session' });
    }

    paint();
  }

  window.NPIActivity = { render, close };
})();
