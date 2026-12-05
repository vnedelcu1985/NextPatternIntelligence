/* Next Pattern Intelligence · Let's talk (#talk).
   The same page as nextpatternintel.com/lets-talk, written for people who arrive with something in hand:
   an intake result, a wall their team filled in, or a question.
   Live site: the form posts to api/contact.php (kept in the database and emailed to hello@nextpatternintelligence.com).
   Preview (no server): the form opens an email to the same address instead. */
(function () {
  const CFG = window.NPI_CONFIG || {};
  const EMAIL = 'hello@nextpatternintelligence.com';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STEPS = [
    ['Send us what you have.', 'Your intake link, a wall your team filled in, or just the question on your mind.'],
    ['We read it with you.', 'A short call to go through what your answers suggest, and what they can’t show yet.'],
    ['You choose what’s next.', 'A canvas with your team, a deeper look, or an honest “you’ve got this on your own.”']
  ];
  const REASONS = ['Talk through my intake results', 'Run a canvas or sticky wall with my team', 'Use the tools in my organisation', 'Something else'];
  const HINT = {
    'Talk through my intake results': 'What surprised you, or what would you like to understand better?',
    'Run a canvas or sticky wall with my team': 'Who would be in the room, and what question do you want to put to them?',
    'Use the tools in my organisation': 'Tell us a little about your organisation and how you’d like to use the tools.',
    'Something else': 'Tell us a little about where you are.'
  };
  let shownAt = 0;

  function render(el) {
    shownAt = Date.now();
    const r = window.NPIAssess && NPIAssess.last && NPIAssess.last();
    const link = r && r.saved && r.saved.token ? (CFG.publicUrl || location.href.split('#')[0]) + '#r-' + r.saved.token : '';
    const live = !!CFG.api, code = r && r.saved && r.saved.code ? r.saved.code : '', pe = (r && r.person) || (window.NPIAssess && NPIAssess.state && NPIAssess.state.person) || {};
    el.innerHTML = `<div class="talk">
      <div class="tleft">
        <h1>Let’s <span class="pk">talk</span>.</h1>
        <p class="lead">Tell us a little about where you are. The first conversation is about understanding your situation, not selling you a programme.</p>
        <h2 class="th">How we work with what you have</h2>
        <ol class="tsteps">${STEPS.map(([t, d], i) => `<li><span class="tn">${String(i + 1).padStart(2, '0')}</span><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ol>
        <div class="tmail"><span>Prefer email?</span><a href="mailto:${EMAIL}">${EMAIL}</a><button type="button" class="btn quiet" id="tCopy">Copy</button></div>
        <p class="small" style="margin:10px 0 0">Ottawa and across Canada, online or in the room. Next Pattern Intelligence is by <a href="https://www.nextpatternintel.com/" style="color:var(--navy)">Next Pattern Intel</a>.</p>
      </div>
      <div class="tform panel" id="tBox">
        <h2 style="font-size:24px;margin:0 0 4px">Tell us a little about where you are.</h2>
        <form id="tForm" novalidate>
          <div class="thp" aria-hidden="true"><label for="tWeb">Company website</label><input id="tWeb" name="website" tabindex="-1" autocomplete="off"></div>
          <div class="tgrid">
            <div class="fld"><label for="tName">Your name</label><input id="tName" autocomplete="name" maxlength="80" required value="${esc(pe.name || '')}"><span class="terr" id="eName"></span></div>
            <div class="fld"><label for="tEmail">Email</label><input id="tEmail" type="email" autocomplete="email" maxlength="160" required value="${esc(pe.email || '')}"><span class="terr" id="eEmail"></span></div>
            <div class="fld"><label for="tOrg">Organisation <small>(optional)</small></label><input id="tOrg" autocomplete="organization" maxlength="120"></div>
            <div class="fld"><label for="tRole">Role or title <small>(optional)</small></label><input id="tRole" autocomplete="organization-title" maxlength="80"></div>
            <div class="fld"><label for="tPhone">Phone <small>(optional)</small></label><input id="tPhone" type="tel" autocomplete="tel" maxlength="40"></div>
            <div class="fld"><label for="tCode">Intake code <small>(if you have one)</small></label><input id="tCode" maxlength="12" placeholder="NPI-I-48217" value="${esc(code)}" autocapitalize="characters" spellcheck="false"></div>
            <div class="fld"><label for="tReason">What brings you here?</label><select id="tReason" required><option value="">Choose one</option>${REASONS.map(x => `<option ${r && r.saved && x === REASONS[0] ? 'selected' : ''}>${x}</option>`).join('')}</select><span class="terr" id="eReason"></span></div>
          </div>
          <div class="fld" style="margin-top:12px"><label for="tMsg">What’s on your mind?</label><textarea id="tMsg" rows="5" maxlength="3000" required></textarea><span class="small" id="tHint"></span><span class="terr" id="eMessage"></span></div>
          ${link ? `<label class="acheck" style="margin-top:10px"><input type="checkbox" id="tLink" checked> <span>Include my private intake link, so you can see my results before we talk.</span></label>` : ''}
          <p class="terr" id="tErr" role="alert"></p>
          <div class="tsend"><button class="btn solid" id="tSend">Send</button><span class="small">We only use your details to reply to you.</span></div>
          ${live ? '' : `<p class="small" style="margin:8px 0 0">In this preview, Send opens an email to ${EMAIL}.</p>`}
        </form>
      </div></div>`;
    const $ = id => document.getElementById(id);
    $('tCopy').onclick = async () => { try { await navigator.clipboard.writeText(EMAIL); $('tCopy').textContent = 'Copied'; } catch (e) { $('tCopy').textContent = EMAIL; } setTimeout(() => { const b = $('tCopy'); if (b) b.textContent = 'Copy'; }, 1800); };
    const hint = () => { $('tHint').textContent = HINT[$('tReason').value] || ''; }; $('tReason').onchange = hint; hint();
    $('tForm').onsubmit = async e => {
      e.preventDefault();
      const d = { name: $('tName').value.trim(), email: $('tEmail').value.trim(), org: $('tOrg').value.trim(), role: $('tRole').value.trim(), phone: $('tPhone').value.trim(),
        reason: $('tReason').value, message: $('tMsg').value.trim(), link: link && $('tLink') && $('tLink').checked ? link : '', code: (v => /^NPI-?I-?\d{5}$/.test(v) ? 'NPI-I-' + v.slice(-5) : '')($('tCode').value.trim().toUpperCase().replace(/\s+/g, '')), website: $('tWeb').value, t: Date.now() - shownAt };
      const errs = {};
      if (!d.name) errs.name = 'Tell us your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errs.email = 'Check your email address.';
      if (!d.reason) errs.reason = 'Choose what brings you here.';
      if ($('tCode').value.trim() && !d.code) { $('tErr').textContent = 'Check the intake code: it looks like NPI-I-48217.'; return; }
      if (d.message.length < 10) errs.message = 'Tell us a little more (at least a sentence).';
      ['name', 'email', 'reason', 'message'].forEach(k => { $('e' + k[0].toUpperCase() + k.slice(1)).textContent = errs[k] || ''; });
      $('tErr').textContent = '';
      if (Object.keys(errs).length) { const f = Object.keys(errs)[0]; ({ name: $('tName'), email: $('tEmail'), reason: $('tReason'), message: $('tMsg') })[f].focus(); return; }
      if (!live) {
        const body = `${d.message}\n\n${d.name}${d.role ? ', ' + d.role : ''}${d.org ? ', ' + d.org : ''}${d.phone ? '\n' + d.phone : ''}${d.code ? '\n\nIntake code: ' + d.code : ''}${d.link ? '\n\nMy intake: ' + d.link : ''}`;
        location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Let’s talk: ' + d.reason)}&body=${encodeURIComponent(body)}`; return;
      }
      const b = $('tSend'); b.disabled = true; b.textContent = 'Sending…';
      try {
        const res = await fetch(CFG.api.replace(/\/?$/, '/') + 'contact.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) { if (j.fields) Object.entries(j.fields).forEach(([k, v]) => { const x = $('e' + k[0].toUpperCase() + k.slice(1)); if (x) x.textContent = v; }); throw new Error(j.error || 'We couldn’t send your message.'); }
        $('tBox').innerHTML = `<div class="tsent"><h2>Thank you, ${esc(d.name.split(' ')[0])}.</h2><p>We’ve received your note, and one of us will reply within two business days.</p>${d.link ? '<p class="small">Your intake link came with it.</p>' : ''}<a class="btn" href="#home">Back to the tools</a></div>`;
      } catch (err) { $('tErr').textContent = (err.message || 'We couldn’t send your message.') + ` You can also email ${EMAIL}.`; b.disabled = false; b.textContent = 'Send'; }
    };
  }
  window.NPITalk = { render };
})();
