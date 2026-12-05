/* Next Pattern Intelligence · the intake.
   An intake, not an assessment: one person's answers give an indicative read of where to look first.
   Three layers (Strategic, Tactical, Operational) read through the same four lenses (Clarity, Delivery, Capacity, Connection),
   then Value (delivered to clients, realised by the organisation), Readiness, and what gets in the way.
   Quick version: 15 questions. Full version: 33.
   Scores are shown with a likely range, never as a verdict. A deeper look (the Studio case file) is what confirms them.

   NPIAssess.form(el)                 the questionnaire: one section per screen (swipe on phones)
   NPIAssess.results(el, r, opts)     the results, in parts (opts.client: a client's private link; opts.host: inside the Studio)
   NPIAssess.hero(el)                 the drawing on the home page
   Questions and thresholds live in the constants below; the plain-language readout lives in rubric.js. Scoring v0.4 (draft). */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };

  /* ---------------- the questions ---------------- */
  const LENS = [
    { k: 'C', n: 'Clarity', s: 'Clear', h: 'Knows its part' },
    { k: 'D', n: 'Delivery', s: 'Deliver', h: 'Does its part' },
    { k: 'L', n: 'Capacity', s: 'Capacity', h: 'Has room for its work' },
    { k: 'X', n: 'Connection', s: 'Connect', h: 'The handoffs' }
  ];
  const LAYERS = [
    { k: 'S', n: 'Strategic', who: 'Leadership: direction, priorities and resources', q: {
      C: 'Leaders agree on a few priorities and would each explain them the same way.',
      D: 'Decisions at the top are made on time and stick.',
      L: 'Leaders have room to think ahead, not just fight fires.',
      X: 'What leadership decides arrives clear enough for others to act on.' } },
    { k: 'T', n: 'Tactical', who: 'Management: turning direction into plans, people and budget', q: {
      C: 'Managers know which priorities their area serves, and what to stop doing.',
      D: 'Plans become resourced work within weeks, not months.',
      L: 'Managers carry their load without constant escalation or overtime.',
      X: 'What managers see from below reaches the top and changes decisions.' } },
    { k: 'O', n: 'Operational', who: 'The front line: day-to-day delivery', q: {
      C: 'Front-line teams know what’s expected each day and who decides what.',
      D: 'Work is done right the first time, without rework or workarounds.',
      L: 'Teams have enough capacity without burning out.',
      X: 'Problems seen on the front line reach someone who can fix them.' } }
  ];
  const ROOM = 'Breathing room';   // the name for 100 minus organisational load; change it here
  const TOOL = 'Intake';           // what the tool is called on screen
  // signal words for a score out of 100 (shown instead of a bare number)
  // the level names and thresholds (35 / 60 / 80, from the NPI engine) live in rubric.js
  const LEVEL = v => v == null ? '–' : window.NPIRubric.LEVELS[window.NPIRubric.level(v)];
  // how far a self-reported score could be off: one person's answers, fewer questions, more 'don't know' = wider
  const margin = (r, kind) => { const dk = Object.values(r.ans || {}).filter(v => v === 'dk').length;
    return (r.ver === 'full' ? 10 : 15) + Math.min(10, dk * 2) + (kind === 'value' && r.conf != null && r.conf <= 2 ? 5 : 0); };
  const range = (v, m) => [Math.max(0, Math.round(v - m)), Math.min(100, Math.round(v + m))];
  // second Clarity question (full version): decision rights
  const RIGHTS = { S: 'It’s clear which decisions belong to leadership and which don’t.', T: 'Managers know what they can decide on their own, without going up.', O: 'Teams know what they’re allowed to fix themselves.' };
  const AGREE = ['', 'Not true', 'Rarely true', 'Partly true', 'Mostly true', 'Fully true'];
  const EVID = ['', 'Pure assumption', 'Mostly assumption', 'Some evidence', 'Good evidence', 'Clear evidence'];
  // value delivered: what clients receive (pub = public sector and non-profit wording)
  const VD = [
    { id: 'vd1', quick: true, q: 'Clients get what we promised, when we promised it.', pub: 'The people we serve get what we promised, when we promised it.' },
    { id: 'vd2', q: 'Clients would choose us again, or recommend us.', pub: 'The people we serve trust us to deliver.' },
    { id: 'vd3', q: 'Getting what they need from us is easy: few handoffs, little chasing.' },
    { id: 'vd4', q: 'Our work makes a real difference to their results, not just their paperwork.', pub: 'Our work makes a real difference to people’s lives, not just their paperwork.' },
    { id: 'vd5', q: 'We know this from evidence (feedback, repeat business, complaints, wait times), not from assumption.', labels: EVID, confidence: true }
  ];
  // value realised: what the organisation keeps from what it delivers
  const DIR = {
    rev: { q: 'Over the last 12 months, revenue (or volume of work):', pub: 'Over the last 12 months, demand or volume served:', opts: [['fell', 'Fell'], ['same', 'Stayed the same'], ['grew', 'Grew']] },
    mar: { q: 'Over the same period, profit margin:', pub: 'Spending against budget:', opts: [['shrank', 'Shrank'], ['held', 'Held'], ['grew', 'Grew']], pubOpts: [['over', 'Over budget'], ['on', 'On budget'], ['under', 'Under budget']] },
    cost: { q: 'The cost to deliver each piece of work (per client, case or unit):', opts: [['rose', 'Rose'], ['same', 'Stayed the same'], ['fell', 'Fell']] }
  };
  const VR = [
    { id: 'vr1', dir: 'rev', quick: true },
    { id: 'vr2', dir: 'mar', quick: true },
    { id: 'vr3', dir: 'cost' },
    { id: 'vr4', q: 'We keep the value we create: our pricing reflects it, and little is lost to rework, discounts or write-offs.', pub: 'We achieve what our mandate asks without workarounds, rework or overruns.' },
    { id: 'vr5', q: 'Most of our paid time goes into work clients value, not admin, rework or waiting.', pub: 'Most of our paid time goes into work that serves people, not admin, rework or waiting.' },
    { id: 'vr6', q: 'We get paid on time and have enough cash to operate without strain.', pub: 'Our funding is predictable enough to plan ahead.' },
    { id: 'vr7', q: 'Our major projects and investments deliver what they cost.' }
  ];
  const DIRSCORE = { mar: { shrank: 1.5, held: 3.5, grew: 4.5, over: 1.5, on: 4, under: 3.5 }, cost: { rose: 1.5, same: 3.5, fell: 4.5 } };
  const EM = [
    { id: 'e1', q: 'We notice changes in our sector early.' },
    { id: 'e2', q: 'We have room to respond when things change.' },
    { id: 'e3', q: 'We test new ways of working, on purpose.' },
    { id: 'e4', q: 'Lessons from the front line change how we work.' },
    { id: 'e5', q: 'We have the skills we’ll need for where we’re heading, or a plan to build them.' },
    { id: 'e6', q: 'Critical knowledge isn’t held by just one or two people.' }
  ];
  const STAGES = [
    ['Reactive', 'Finds out late and scrambles.'],
    ['Responsive', 'Sees change and adjusts once it arrives.'],
    ['Adaptive', 'Has the room and habits to adjust early.'],
    ['Anticipating', 'Spots change first and moves ahead of it.']
  ];
  const CAUSES = [['people', 'People and skills'], ['capacity', 'Capacity'], ['process', 'Process and handoffs'], ['systems', 'Systems and data'], ['rules', 'Rules and approvals'], ['money', 'Money'], ['direction', 'Unclear direction']];
  const BLOCK_AT = [['S', 'Strategic'], ['T', 'Tactical'], ['O', 'Operational'], ['V', 'Value']];
  const ZONES = {
    flow: { n: 'Sustainable Flow', c: '#17565E', bg: '#E1F5EE', head: 'The layers carry each other, and the load is sustainable.' },
    stuck: { n: 'Stuck', c: '#8A6A2F', bg: '#FAEEDA', head: 'You deliver value, but at a load that is hard to sustain.' },
    breaking: { n: 'Breaking Point', c: '#9E5139', bg: '#FAECE7', head: 'At risk: carrying more than it can sustain, with little value getting through.' },
    incubating: { n: 'Incubating', c: '#5B6270', bg: '#F1EFE8', head: 'The load is manageable, but value isn’t coming through yet.' }
  };
  const FIRST = {
    people: 'build the skills and roles this layer depends on', capacity: 'free capacity before adding work', process: 'map and simplify the handoffs',
    systems: 'fix the systems and data people work around', rules: 'remove an approval step or rule that slows decisions', money: 'match budget to the priorities',
    direction: 'agree three priorities and what stops'
  };

  /* ---------------- state ---------------- */
  const KEY = 'npi-assess-v2', RKEY = 'npi-assess-result-v2';
  const fresh = () => ({ ver: 'quick', profile: { type: 'business' }, ans: {}, block: {}, step: 0, person: { name: '', email: '' } });
  let st = store(KEY) || fresh();
  // an intake someone started and left: they choose to continue or start over
  const inProgress = () => (st.step || 0) > 0 || Object.keys(st.ans || {}).length > 0;
  let resumed = false;
  // back to an intake from its results ("Adjust answers", "Take the full intake")
  const restore = (r, ver) => { st = { ...fresh(), ver: ver || r.ver, profile: { ...(r.profile || {}) }, ans: { ...(r.ans || {}) }, block: JSON.parse(JSON.stringify(r.block || {})), person: { ...(r.person || { name: '', email: '' }) }, keep: !!(r.saved && r.saved.keep), step: ver ? 0 : 1 }; resumed = true; save(); stat('start'); };
  const startOver = el => { const team = st.team; st = fresh(); if (team) st.team = team; resumed = true; save(); form(el); window.scrollTo({ top: 0 }); };
  const save = () => store(KEY, st);
  const pubWords = () => st.profile.type !== 'business';
  const healthIds = LAYERS.flatMap(L => LENS.map(x => L.k + x.k));
  const items = () => {
    const full = st.ver === 'full';
    return [...healthIds, ...(full ? LAYERS.map(L => L.k + 'R') : []), ...VD.filter(v => full || v.quick).map(v => v.id), ...VR.filter(v => full || v.quick).map(v => v.id), ...(full ? EM.map(e => e.id) : [])];
  };

  /* ---------------- scoring ---------------- */
  const mean = a => { a = a.filter(v => v != null && !isNaN(v)); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
  const to10 = m => m == null ? null : (m - 1) / 4 * 10;
  const num = v => (typeof v === 'number' ? v : null);
  function compute(s) {
    const A = s.ans, pub = s.profile.type !== 'business', full = s.ver === 'full';
    const lens = {}; LAYERS.forEach(L => { lens[L.k] = {}; LENS.forEach(x => lens[L.k][x.k] = num(A[L.k + x.k])); if (num(A[L.k + 'R']) != null) lens[L.k].C = mean([lens[L.k].C, num(A[L.k + 'R'])]); });
    const L10 = {}; LAYERS.forEach(L => L10[L.k] = to10(mean(Object.values(lens[L.k]))) ?? 5);
    const h10 = mean(Object.values(L10)), spread = Math.max(...Object.values(L10)) - Math.min(...Object.values(L10));
    const loadLens = mean(LAYERS.map(L => lens[L.k].L)) ?? 3;
    const load = Math.max(0, Math.min(100, 100 * (0.55 * (5 - loadLens) / 4 + 0.3 * (10 - h10) / 10 + 0.15 * Math.min(1, spread / 4))));
    // misalignment: the biggest gap between two layers on the same lens
    let gap = null;
    LENS.forEach(x => { const v = LAYERS.map(L => [L.k, lens[L.k][x.k]]).filter(p => p[1] != null); if (v.length < 2) return;
      v.sort((a, b) => b[1] - a[1]); const g = v[0][1] - v[v.length - 1][1]; if (!gap || g > gap.g) gap = { lens: x.k, hi: v[0][0], lo: v[v.length - 1][0], g }; });
    // value
    const delivered = mean(VD.filter(v => !v.confidence).map(v => num(A[v.id])));
    const conf = num(A.vd5);
    const rparts = [DIRSCORE.mar[A.vr2], DIRSCORE.cost[A.vr3], num(A.vr4), num(A.vr5), num(A.vr6), num(A.vr7)];
    const realised = mean(rparts);
    const v5 = delivered != null && realised != null ? 0.6 * delivered + 0.4 * realised : (delivered ?? realised);
    const value = to10(v5);
    // growth story
    let story = null; const up = A.vr1 === 'grew';
    if (!pub && A.vr1 && A.vr2) story = up ? (A.vr2 === 'shrank' ? ['Growing, but leaking', 'Revenue is growing while margins shrink: each new piece of work costs more than the last.'] : ['Healthy growth', 'Revenue is growing and margins are holding.'])
      : (A.vr2 === 'shrank' ? ['Declining', 'Doing less and keeping less.'] : ['Getting leaner', 'Growth is flat, but the organisation is keeping more of what it earns.']);
    if (pub && A.vr1 && (A.vr3 || A.vr2)) { const worse = A.vr3 ? A.vr3 === 'rose' : A.vr2 === 'over';
      story = up ? (worse ? ['Serving more, but costing more', 'Demand is growing, and each case is costing more to deliver.'] : ['Serving more, efficiently', 'Demand is growing and costs per case are holding.'])
        : (worse ? ['Costing more for the same', 'Volume is flat or falling, but costs are rising.'] : ['Getting leaner', 'Costs are holding or falling for the work served.']); }
    // readiness: cannot be adaptive without headroom
    let stage = null; const em = mean(EM.map(e => num(A[e.id])));
    if (full && em != null) { stage = em < 2.25 ? 0 : em < 3.25 ? 1 : em < 4.25 ? 2 : 3; if (load >= 60 && stage > 1) stage = 1; }
    const zk = value == null ? null : (load >= 50 ? (value >= 5 ? 'stuck' : 'breaking') : (value >= 5 ? 'flow' : 'incubating'));
    // what gets in the way
    const counts = {}; Object.values(s.block || {}).forEach(list => (list || []).forEach(c => counts[c] = (counts[c] || 0) + 1));
    const topCause = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return { ans: { ...A }, room: 100 - load, name: s.profile.name || 'Your organisation', profile: { ...s.profile }, ver: s.ver, lens, L: L10, health: h10, spread, load, gap, delivered: to10(delivered), realised: to10(realised), conf, value, story, stage, zone: zk,
      block: JSON.parse(JSON.stringify(s.block || {})), topCause: topCause ? topCause[0] : null, date: new Date().toLocaleDateString('en-CA') };
  }

  /* ---------------- colours ---------------- */
  const BAND = s => s < 3.5 ? { w: 'High friction', top: ['#F8CFC2', '#E98973'], l: '#D7735E', r: '#C2604C', t: '#4A2014', c: '#E98973', tx: '#9E5139' }
    : s < 6 ? { w: 'Strained', top: ['#F7E8C4', '#E9C97F'], l: '#D3B067', r: '#BC9A53', t: '#3F3110', c: '#E9C97F', tx: '#8A6A2F' }
      : s < 8 ? { w: 'Holding', top: ['#D6EDEF', '#7FC3C8'], l: '#64ADB3', r: '#4E979D', t: '#103538', c: '#7FC3C8', tx: '#17565E' }
        : { w: 'Flowing', top: ['#6FA9AF', '#1F6F78'], l: '#17565E', r: '#124A51', t: '#FFFFFF', c: '#1F6F78', tx: '#17565E' };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t = 0.5) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

  /* ---------------- the layer stack ----------------
     Each layer's side lines carry that layer's own colour. Going down, the rails blend each colour into the next,
     so the colour that reaches the load gauge is the mix of all three layers. */
  let sid = 0;
  /* options: ring (true: the value ring around the building), core (true: one central pipe instead of side pipes) */
  function stack(el, r, o = {}) {
    const ring = !!o.ring, core = !!o.core, top = o.top || 'value', pct = !!o.pct;
    sid++; const p = 'k' + sid, cx = 280, w = 128, h = 60, d = 16, ys = ring ? { S: 196, T: 318, O: 440 } : { S: 120, T: 250, O: 380 }, ord = ['S', 'T', 'O'];
    const bare = ring && top === 'none', cardY = ring ? (top === 'load' ? 54 : 516) : 470, rl = ring ? 120 : 52, rr = ring ? 440 : 508, hx = ring ? 176 : 232;
    const sc = k => pct ? String(Math.round(r.L[k] * 10)) : r.L[k].toFixed(1);
    const col = {}; ord.forEach(k => col[k] = BAND(r.L[k]).c);
    const cum = { S: col.S }; cum.T = mix(cum.S, col.T); cum.O = mix(cum.T, col.O);
    const final = cum.O, finalTxt = mix(final, '#1B2A44', 0.45);
    const R = 318, rcy = 330, vb = ring ? (bare ? '-60 -10 680 730' : '-60 -40 680 840') : '0 0 560 560';
    let s = `<svg viewBox="${vb}" role="img" aria-label="Layer stack: ${ord.map(k => LAYERS.find(L => L.k === k).n + ' ' + r.L[k].toFixed(1)).join(', ')}, organisational load ${Math.round(r.load)}${ring && r.value != null ? ', value ' + Math.round(r.value * 10) + ' out of 100' : ''}"><defs>`;
    ord.forEach(k => { const b = BAND(r.L[k]); s += `<linearGradient id="${p}${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b.top[0]}"/><stop offset=".75" stop-color="${b.top[1]}"/></linearGradient>`; });
    [['S', 'T'], ['T', 'O']].forEach(([a, b]) => s += `<linearGradient id="${p}g${a}${b}" gradientUnits="userSpaceOnUse" x1="0" y1="${ys[a]}" x2="0" y2="${ys[b]}"><stop offset="0" stop-color="${cum[a]}"/><stop offset="1" stop-color="${cum[b]}"/></linearGradient>`);
    s += `<radialGradient id="${p}sh"><stop offset="0" stop-color="#1B2A44" stop-opacity=".22"/><stop offset="1" stop-color="#1B2A44" stop-opacity="0"/></radialGradient></defs>`;
    const pipe = (dp, c, wd = 3.2) => `<path d="${dp}" fill="none" stroke="${c}" stroke-opacity=".22" stroke-width="${wd * 4}" stroke-linecap="round"/><path d="${dp}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linecap="round"/><path d="${dp}" fill="none" stroke="#fff" stroke-width="${wd}" stroke-linecap="round" class="flow"/>`;
    // the value ring sits behind everything else
    if (ring && r.delivered != null) {
      const GAP = 10, SPAN = 180 - GAP, pt = (a, rad = R) => [cx + rad * Math.cos(a * Math.PI / 180), rcy + rad * Math.sin(a * Math.PI / 180)];
      const arc = (a0, a1) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
      const dv = r.delivered, rv = r.realised ?? r.delivered;
      s += `<circle cx="${cx}" cy="${rcy}" r="${R}" fill="none" stroke="#ECE8E1" stroke-width="22"/><circle cx="${cx}" cy="${rcy}" r="${R}" fill="none" stroke="#fff" stroke-width="2"/>`;
      for (let k = 1; k < 10; k++) [1, -1].forEach(g => { const a = 90 + g * (GAP / 2 + SPAN * k / 10), [x0, y0] = pt(a, R - 12), [x1, y1] = pt(a, R + 12); s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="#fff" stroke-width="2"/>`; });
      s += pipe(arc(90 + GAP / 2, 90 + GAP / 2 + SPAN * dv / 10), BAND(dv).c, 6) + pipe(arc(90 - GAP / 2, 90 - GAP / 2 - SPAN * rv / 10), BAND(rv).c, 6);
      [[90 + GAP / 2 + SPAN * dv / 10, BAND(dv).c], [90 - GAP / 2 - SPAN * rv / 10, BAND(rv).c]].forEach(([a, c]) => { const [x, y] = pt(a); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="#fff" stroke="${c}" stroke-width="5"/>`; });
      [1, -1].forEach(g => { const a = 90 + g * (GAP / 2 + SPAN * 0.8), [x0, y0] = pt(a, R - 24), [x1, y1] = pt(a, R + 24); s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="#1F6F78" stroke-width="3" stroke-linecap="round"/>`; });
      const [tx, ty] = pt(90 + GAP / 2 + SPAN * 0.8, R + 30); s += `<text x="${(tx - 6).toFixed(0)}" y="${(ty - 6).toFixed(0)}" text-anchor="end" font-size="12.5" font-weight="700" fill="#17565E">Target</text>`;
      const [qx, qy] = pt(270); s += `<circle cx="${qx}" cy="${qy}" r="5" fill="#1F6F78"/>`;
      const by = rcy + R + 4;
      s += `<text x="-40" y="${by - 14}" font-size="12.5" font-weight="700" letter-spacing=".06em" fill="#5B6270">DELIVERED</text><text x="-40" y="${by + 4}" font-size="12" fill="#5B6270">external</text><text x="-40" y="${by + 38}" font-size="30" font-weight="700" fill="${BAND(dv).tx}">${Math.round(dv * 10)}</text>`;
      s += `<text x="600" y="${by - 14}" text-anchor="end" font-size="12.5" font-weight="700" letter-spacing=".06em" fill="#5B6270">REALISED</text><text x="600" y="${by + 4}" text-anchor="end" font-size="12" fill="#5B6270">internal</text><text x="600" y="${by + 38}" text-anchor="end" font-size="30" font-weight="700" fill="${BAND(rv).tx}">${Math.round(rv * 10)}</text>`;
      const vy = top === 'load' ? by + 30 : 52;
      if (!bare) s += `<text x="${cx}" y="${vy}" text-anchor="middle" font-size="12.5" font-weight="700" letter-spacing=".08em" fill="#5B6270">VALUE</text><text x="${cx}" y="${vy + 42}" text-anchor="middle" font-size="40" font-weight="700" fill="${BAND(r.value).tx}">${Math.round(r.value * 10)}<tspan font-size="18" fill="#5B6270" font-weight="600"> / 100</tspan></text>`;
    }
    const h0 = ys.S - 86, h1 = ys.O + 90; s += `<path d="M${cx} ${h0} L${cx + hx} ${h0 + 100} V${h1 - 100} L${cx} ${h1} L${cx - hx} ${h1 - 100} V${h0 + 100}Z" fill="#F4F2EC" stroke="#E3E6EA" stroke-width="1.5"/><path d="M${cx} ${h0}V${h1}" stroke="#E3E6EA" stroke-dasharray="4 6"/>`;
    [ys.T, ys.O].forEach(y => s += `<path d="M${cx - hx} ${y - 60}L${cx} ${y + 58}L${cx + hx} ${y - 60}" fill="none" stroke="#E3E6EA"/>`);
    if (core) {
      // one central pipe: each layer's colour flows down the middle and blends on the way
      s += pipe(`M${cx} ${ys.S}V${ys.T}`, `url(#${p}gST)`, 4) + pipe(`M${cx} ${ys.T}V${ys.O}`, `url(#${p}gTO)`, 4) + pipe(`M${cx} ${ys.O}V${cardY}`, final, 4);
    } else {
      // each layer's own signal, out to the rails; the rails blend downwards
      ord.forEach(k => { const y = ys[k] + d / 2; s += pipe(`M${cx - w - 6} ${y}H${rl + 18}`, col[k]) + pipe(`M${cx + w + 6} ${y}H${rr - 18}`, col[k]); });
      [['S', 'T'], ['T', 'O']].forEach(([a, b]) => { const yA = ys[a] + d / 2, yB = ys[b] + d / 2, g = `url(#${p}g${a}${b})`;
        s += pipe(`M${rl + 18} ${yA}Q${rl} ${yA} ${rl} ${yA + 18}V${yB - 18}Q${rl} ${yB} ${rl + 18} ${yB}`, g) + pipe(`M${rr - 18} ${yA}Q${rr} ${yA} ${rr} ${yA + 18}V${yB - 18}Q${rr} ${yB} ${rr - 18} ${yB}`, g); });
      const yO = ys.O + d / 2, yc = ring && top !== 'value' ? ys.O + 116 : cardY + 34, xe = ring && top !== 'value' ? cx - 14 : cx - 120, xe2 = ring && top !== 'value' ? cx + 14 : cx + 120;
      if (ring && top !== 'value') s += pipe(`M${rl + 18} ${yO}Q${rl} ${yO} ${rl} ${yO + 18}V${yc - 18}Q${rl} ${yc} ${rl + 18} ${yc}H${xe}`, final) + pipe(`M${rr - 18} ${yO}Q${rr} ${yO} ${rr} ${yO + 18}V${yc - 18}Q${rr} ${yc} ${rr - 18} ${yc}H${xe2}`, final);
      else s += pipe(`M${rl + 18} ${yO}Q${rl} ${yO} ${rl} ${yO + 18}V${yc - 18}Q${rl} ${yc} ${rl + 18} ${yc}H${cx - 120}`, final) + pipe(`M${rr - 18} ${yO}Q${rr} ${yO} ${rr} ${yO + 18}V${yc - 18}Q${rr} ${yc} ${rr - 18} ${yc}H${cx + 120}`, final);
    }
    // with the ring: one pipe from the load gauge down to where the ring begins
    if (ring && r.delivered != null) s += pipe(`M${cx} ${top !== 'value' ? ys.O + 116 : cardY + 78}V${rcy + R - 8}`, final, 4);
    s += `<ellipse cx="${cx}" cy="${ys.O + h + 30}" rx="${w + 20}" ry="26" fill="url(#${p}sh)"/>`;
    ['O', 'T', 'S'].forEach(k => { const y = ys[k], b = BAND(r.L[k]), nm = LAYERS.find(L => L.k === k).n;
      s += `<g><path d="M${cx - w} ${y}L${cx} ${y + h}V${y + h + d}L${cx - w} ${y + d}Z" fill="${b.l}"/><path d="M${cx + w} ${y}L${cx} ${y + h}V${y + h + d}L${cx + w} ${y + d}Z" fill="${b.r}"/>
      <path d="M${cx} ${y - h}L${cx + w} ${y}L${cx} ${y + h}L${cx - w} ${y}Z" fill="url(#${p}${k})"/>
      <path d="M${cx - w + 10} ${y - 1}L${cx} ${y - h + 6}L${cx + w - 10} ${y - 1}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>
      <path d="M${cx - w * .55} ${y - h * .42}L${cx - w * .2} ${y - h * .8}L${cx + w * .1} ${y - h * .65}L${cx - w * .3} ${y - h * .18}Z" fill="#fff" fill-opacity=".22"/>
      <text x="${cx}" y="${y - 16}" text-anchor="middle" font-size="13" font-weight="700" letter-spacing=".04em" fill="${b.t}" fill-opacity=".85">${nm}</text>
      <text x="${cx}" y="${y + 22}" text-anchor="middle" font-size="38" font-weight="700" fill="${b.t}">${sc(k)}</text></g>`; });
    if (bare) { el.innerHTML = s + '</svg>'; return; }
    s += `<g style="filter:drop-shadow(0 12px 18px rgba(27,42,68,.18))"><rect x="${cx - 120}" y="${cardY}" width="240" height="78" rx="16" fill="#fff" stroke="#E3E6EA"/></g>
      <rect x="${cx - 100}" y="${cardY + 16}" width="200" height="10" rx="5" fill="#ECE8E1"/><rect x="${cx - 100}" y="${cardY + 16}" width="${2 * r.load}" height="10" rx="5" fill="${final}"/>
      <text x="${cx - 100}" y="${cardY + 60}" font-size="14" font-weight="700" fill="#454545">Organisational load</text><text x="${cx + 100}" y="${cardY + 62}" text-anchor="end" font-size="24" font-weight="700" fill="${finalTxt}">${Math.round(r.load)}${pct ? '<tspan font-size="13" fill="#5B6270" font-weight="600"> / 100</tspan>' : ''}</text></svg>`;
    el.innerHTML = s;
  }

  /* ---------------- value against load map ---------------- */
  function map(r) {
    const X = v => 60 + v / 100 * 440, Y = h => 300 - h / 100 * 270;
    const z = (v0, v1, h0, h1, k) => { const Z = ZONES[k], right = v0 >= 50; return `<rect x="${X(v0)}" y="${Y(h1)}" width="${X(v1) - X(v0)}" height="${Y(h0) - Y(h1)}" fill="${Z.bg}"/><text x="${right ? X(v1) - 12 : X(v0) + 12}" y="${Y(h1) + 24}" text-anchor="${right ? 'end' : 'start'}" font-size="15" font-weight="700" fill="${Z.c}">${Z.n}</text>`; };
    let s = `<svg viewBox="0 0 520 340" role="img" aria-label="Value against ${ROOM.toLowerCase()}: ${r.zone ? ZONES[r.zone].n : ''}">`;
    s += z(0, 50, 50, 100, 'incubating') + z(50, 100, 50, 100, 'flow') + z(0, 50, 0, 50, 'breaking') + z(50, 100, 0, 50, 'stuck');
    s += `<path d="M${X(0)} ${Y(50)}H${X(100)}" stroke="#9E5139" stroke-width="1.5" stroke-dasharray="6 6"/><text x="${X(0) + 8}" y="${Y(50) - 6}" font-size="11.5" fill="#9E5139">Rupture line</text>`;
    s += `<path d="M${X(0)} ${Y(0)}H${X(100)}M${X(0)} ${Y(0)}V${Y(100)}" stroke="#454545" stroke-width="1.2"/>`;
    s += `<text x="${X(100)}" y="${Y(0) + 26}" text-anchor="end" font-size="13" fill="#454545">Value →</text><text x="22" y="${Y(50)}" text-anchor="middle" font-size="13" fill="#454545" transform="rotate(-90 22 ${Y(50)})">${ROOM} →</text>`;
    if (r.value != null) { const x = X(r.value * 10), y = Y(r.room), rx = margin(r, 'value') / 100 * 440, ry = margin(r) / 100 * 270;
      // the area the organisation most likely sits in: one person's answers can't place it more exactly than that
      s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#1B2A44" fill-opacity=".1" stroke="#1B2A44" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="5 5"/><circle cx="${x}" cy="${y}" r="6" fill="#1B2A44"/>
        <text x="${x + (r.value > 7 ? -14 : 14)}" y="${y + 5}" text-anchor="${r.value > 7 ? 'end' : 'start'}" font-size="13.5" font-weight="700" fill="#1B2A44">Likely here</text>`; }
    return s + '</svg>';
  }

  /* ---------------- small helpers ---------------- */
  // swipe left or right on phones; ignores swipes that start on a slider, a field or a board
  function swipe(el, onNext, onPrev) {
    let x0 = null, y0 = null;
    el.addEventListener('touchstart', e => { const t = e.target; if (t.closest('input,select,textarea,.nb,.fig,details')) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) (dx < 0 ? onNext : onPrev)(); }, { passive: true });
  }
  const validEmail = v => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v);
  const stat = (ev, x) => { try { window.NPICases && NPICases.stat && NPICases.stat(ev, st.ver, x); } catch (e) { } };

  /* ---------------- the form: one section per screen ----------------
     Start (what it is, you, your organisation, Quick or Full) · Strategic · Tactical · Operational · Value · Readiness (Full).
     The 1 to 5 answer is a slider whose first stop is "Don't know" (0, from the NPI engine's "N/A"): it counts as answered and adds nothing to the score.
     An untouched slider is not an answer: it stays grey with "Slide to answer" until it is moved or tapped. */
  const SCOL = ['#9AA3B0', '#E98973', '#F0A68F', '#E9C97F', '#7FC3C8', '#1F6F78'], STXT = ['#5B6270', '#9E5139', '#A35A40', '#8A6A2F', '#17565E', '#1F6F78'];
  const DK = 'Don’t know / doesn’t apply';
  const sliderState = (box, v, labels) => { const set = Number.isInteger(v) || v === 'dk', n = v === 'dk' ? 0 : Number.isInteger(v) ? v : 3;
    box.dataset.set = set ? '1' : '0'; box.dataset.dk = v === 'dk' ? '1' : '0';
    box.style.setProperty('--c', set ? SCOL[n] : '#C9CED6'); box.style.setProperty('--t', set ? STXT[n] : '#5B6270'); box.style.setProperty('--p', (n / 5 * 100) + '%');
    const r = box.querySelector('input'); r.value = n; r.setAttribute('aria-valuetext', !set ? 'Not answered yet' : n === 0 ? DK : `${n}: ${labels[n]}`);
    box.querySelector('.asl-out').innerHTML = !set ? 'Slide to answer' : n === 0 ? `<b>?</b>${DK}` : `<b>${n}</b>${esc(labels[n])}`; };
  const scaleRow = (id, labels) => `<div class="asl" data-sl="${id}" data-labels="${esc(JSON.stringify(labels))}">
      <input type="range" min="0" max="5" step="1" value="3" aria-label="Your answer: Don’t know, or from 1 (${esc(labels[1])}) to 5 (${esc(labels[5])})">
      <div class="asl-ticks" aria-hidden="true"><span>?</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div>
      <div class="asl-ends" aria-hidden="true"><span>Don’t know</span><span>${esc(labels[1])}</span><span>${esc(labels[5])}</span></div>
      <div class="asl-out" aria-live="polite"></div></div>`;
  const qBlock = (id, text, labels = AGREE) => `<div class="aq" id="aq-${id}"><p>${esc(text)}</p>${scaleRow(id, labels)}</div>`;
  const dirBlock = (id, key) => { const D = DIR[key], pub = pubWords(), opts = pub && D.pubOpts ? D.pubOpts : D.opts;
    return `<div class="aq" id="aq-${id}"><p>${esc(pub && D.pub ? D.pub : D.q)}</p><div class="aq-dir" role="radiogroup">${opts.map(([v, n]) => `<button type="button" role="radio" data-q="${id}" data-v="${v}" aria-checked="${st.ans[id] === v}">${n}</button>`).join('')}<button type="button" role="radio" class="dk" data-q="${id}" data-v="dk" aria-checked="${st.ans[id] === 'dk'}">Don’t know</button></div></div>`; };
  const blockBlock = k => { const sel = (st.block[k] || []); return `<div class="aq ablock"><p><b>What gets in the way most here?</b> <span class="small">Optional. Pick up to two.</span></p><div class="achips">${CAUSES.map(([c, n]) => `<button type="button" data-b="${k}" data-c="${c}" aria-pressed="${sel.includes(c)}">${n}</button>`).join('')}</div></div>`; };

  const secs = () => [['start', 'Start'], ...LAYERS.map(L => [L.k, L.n]), ['V', 'Value'], ...(st.ver === 'full' ? [['E', 'Readiness']] : [])];
  const secItems = k => { const full = st.ver === 'full';
    if (LAYERS.some(L => L.k === k)) return [...LENS.map(x => k + x.k), ...(full ? [k + 'R'] : [])];
    if (k === 'V') return [...VD.filter(v => full || v.quick).map(v => v.id), ...VR.filter(v => full || v.quick).map(v => v.id)];
    if (k === 'E') return full ? EM.map(e => e.id) : [];
    return []; };
  const BLURB = 'This is an intake, not an assessment. It gives a first, indicative read of where the gaps may be, based on the way Next Pattern Intel looks at organisations. The full, detailed assessment is something we do with you.';
  const VBLURB = { quick: 'The whole picture at a glance: where to look first.', full: 'Refines the details for more clarity: decision rights, value, readiness and what gets in the way.' };

  function form(el) {
    if (st.step == null || st.step >= secs().length) st.step = 0;
    if (!resumed && inProgress()) {
      const S0 = secs(), done0 = Object.keys(st.ans || {}).length;
      el.innerHTML = `<div class="assess wiz"><p class="eyebrow2">A starting read · where to look first</p><h1>Next Pattern <span class="pk">${TOOL}</span></h1>
        <div class="panel aresume"><h2>You have an intake in progress</h2><p style="margin:0 0 16px">${st.ver === 'full' ? 'Full' : 'Quick'} intake · ${done0} ${done0 === 1 ? 'answer' : 'answers'} so far · you were on <b>${esc(S0[Math.min(st.step || 0, S0.length - 1)][1])}</b>. Your answers are kept in this browser only.</p>
        <div class="rbtns"><button class="btn solid" type="button" id="aCont">Continue where I left off</button><button class="btn" type="button" id="aNew">Start over</button></div></div></div>`;
      $('aCont').onclick = () => { resumed = true; form(el); }; $('aNew').onclick = () => startOver(el); return;
    }
    resumed = true;
    st.person = st.person || { name: '', email: '' };
    const S = secs(), i = st.step, k = S[i][0], full = st.ver === 'full', P = st.profile, pub = pubWords(), last = i === S.length - 1;
    let body = '';
    if (k === 'start') body = `
      <p class="lead" style="margin-top:0">${BLURB}</p>
      ${st.team ? `<p class="anote" style="margin:0 0 16px">You were invited to a team intake. Your answers go to Next Pattern Intel alongside your colleagues’, so we can see where you agree and where you differ.</p>` : ''}
      <div class="aver" role="radiogroup" aria-label="Version">
        <button type="button" role="radio" data-ver="quick" aria-checked="${!full}"><b>Quick</b><span>${VBLURB.quick}</span><small>About 5 minutes · 15 questions</small></button>
        <button type="button" role="radio" data-ver="full" aria-checked="${full}"><b>Full</b><span>${VBLURB.full}</span><small>About 10 minutes · 33 questions</small></button></div>
      <h3 class="asub">About you</h3>
      <div class="agrid">
        <div class="fld"><label for="pName">Your name</label><input id="pName" value="${esc(st.person.name)}" autocomplete="name" maxlength="80"></div>
        <div class="fld"><label for="pEmail">Email</label><input id="pEmail" type="email" value="${esc(st.person.email)}" autocomplete="email" maxlength="160" inputmode="email"><span class="small">We email you a link to your results that works for 5 days. Without an email, the link works for 1 day.</span></div>
      </div>
      <h3 class="asub">About your organisation</h3>
      <p class="small" style="margin:-4px 0 12px">This gives us a general understanding of your organisation. We read organisations partly by their size, sector and where they are. The organisation’s name is optional.</p>
      <div class="agrid">
        <div class="fld"><label for="aName">Organisation or team <span class="small">(optional)</span></label><input id="aName" value="${esc(P.name || '')}" placeholder="Client services division" maxlength="120"></div>
        <div class="fld"><label for="aType">Type</label><select id="aType">${[['business', 'Business'], ['public', 'Public sector'], ['nonprofit', 'Non-profit']].map(([v, n]) => `<option value="${v}" ${P.type === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="fld"><label for="aSector">Sector</label><select id="aSector">${['Professional services', 'Technology', 'Financial services', 'Health and care', 'Government and public services', 'Education', 'Community and social services', 'Manufacturing', 'Retail and hospitality', 'Construction and property', 'Other'].map(v => `<option ${P.sector === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="fld"><label for="aSize">People</label><select id="aSize">${['Under 50', '50 to 250', '250 to 1,000', 'Over 1,000'].map(v => `<option ${P.size === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="fld"><label for="aCity">City</label><input id="aCity" value="${esc(P.city || '')}" placeholder="Toronto" autocomplete="address-level2" maxlength="60"></div>
        <div class="fld"><label for="aRegion">Province, state or country</label><input id="aRegion" value="${esc(P.region || '')}" placeholder="Ontario, Canada" autocomplete="address-level1" maxlength="80"></div>
        <div class="fld"><label for="aRole">Your role</label><select id="aRole">${['Leadership', 'Management', 'Front line', 'Board or adviser'].map(v => `<option ${P.role === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      </div>
      <label class="acheck" style="margin-top:16px"><input type="checkbox" id="aKeep" ${st.keep ? 'checked' : ''}> <span>After 30 days, Next Pattern Intel may keep an anonymised copy (no names, no email, no city) to learn how organisations work.</span></label>
      <p class="small" style="margin:10px 0 0">We keep your answers for 30 days so we can follow up if you ask us to, then delete them. Your name and email are never sent to AI. <a href="#privacy">How we handle your information</a></p>
      <input type="text" id="aWeb" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">`;
    else if (LAYERS.some(L => L.k === k)) { const L = LAYERS.find(x => x.k === k);
      body = `<div class="alayer"><h2><span class="lk2">${L.k}</span>${L.n}<small>${L.who}</small></h2><p class="small" style="margin:-2px 0 6px">${esc(window.NPIRubric ? NPIRubric.AREAS[L.k].about : '')}</p>
        ${LENS.map(x => `<div class="alens">${x.n}</div>${qBlock(L.k + x.k, L.q[x.k])}${x.k === 'C' && full ? qBlock(L.k + 'R', RIGHTS[L.k]) : ''}`).join('')}${full ? blockBlock(L.k) : ''}</div>`; }
    else if (k === 'V') body = `<h2>Value</h2><p class="small" style="margin:-2px 0 6px">Value delivered: what ${pub ? 'the people you serve' : 'clients'} receive. Value realised: what the organisation keeps from it.</p>
        <h3 class="asub">Value delivered</h3>${VD.filter(v => full || v.quick).map(v => qBlock(v.id, pub && v.pub ? v.pub : v.q, v.labels)).join('')}
        <h3 class="asub">Value realised</h3>${VR.filter(v => full || v.quick).map(v => v.dir ? dirBlock(v.id, v.dir) : qBlock(v.id, pub && v.pub ? v.pub : v.q)).join('')}
        ${full ? blockBlock('V') : ''}`;
    else if (k === 'E') body = `<h2>Readiness</h2><p class="small" style="margin:-2px 0 6px">How ready you are for what’s coming.</p>${EM.map(e => qBlock(e.id, e.q)).join('')}`;

    el.innerHTML = `<div class="assess wiz">
      <p class="eyebrow2">A starting read · where to look first</p><h1>Next Pattern <span class="pk">${TOOL}</span></h1>
      <nav class="wsteps" aria-label="Sections">${S.map(([sk, n], j) => `<button type="button" data-go="${j}" ${j === i ? 'aria-current="step"' : ''} class="${j < i ? 'done' : ''}"><i>${j === 0 ? '•' : j}</i><span>${n}</span></button>`).join('')}</nav>
      <p class="wstat">Section ${i + 1} of ${S.length} · <b>${S[i][1]}</b>${i > 0 ? ` · <span id="wDone"></span>` : ''}</p>
      <section class="panel wpane" id="wPane">${body}
        <div class="wclear">${k === 'start' ? '<button type="button" class="btn quiet sm" id="wClrSec">Clear these details</button>' : '<button type="button" class="btn quiet sm" id="wClrSec">Clear this section</button>'}${inProgress() ? '<button type="button" class="btn quiet sm" id="wClear">Start over</button>' : ''}</div></section>
      <div class="wnav"><button class="btn" type="button" id="wBack" ${i === 0 ? 'hidden' : ''}>‹ Back</button>${i === 0 && !(window.NPI_CONFIG || {}).api ? '<button class="btn quiet" id="aEx" type="button">Fill with an example</button>' : ''}<span class="aerr" id="aErr" role="alert"></span>
        <button class="btn solid" id="wNext" type="button">${last ? 'See where to look first' : i === 0 ? 'Start' : 'Next ›'}</button></div>
    </div>`;
    const done = () => { const ids = secItems(k), d = $('wDone'); if (d) d.textContent = `${ids.filter(id => st.ans[id] != null).length} of ${ids.length} answered`; };
    el.querySelectorAll('.asl').forEach(box => { const id = box.dataset.sl, labels = JSON.parse(box.dataset.labels), r = box.querySelector('input');
      const take = () => { const v = +r.value; st.ans[id] = v === 0 ? 'dk' : v; save(); sliderState(box, st.ans[id], labels); $('aq-' + id).classList.remove('miss'); done(); };
      sliderState(box, st.ans[id], labels);
      r.addEventListener('input', take); r.addEventListener('change', take);
      r.addEventListener('pointerup', () => { if (box.dataset.set !== '1') take(); });   // a tap on the middle counts too
      r.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && box.dataset.set !== '1') { e.preventDefault(); take(); } }); });
    el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { prof(); st.ver = b.dataset.ver; save(); form(el); });
    const prof = () => { if (!$('aType')) return; st.profile = { name: $('aName').value.trim(), type: $('aType').value, sector: $('aSector').value, size: $('aSize').value, city: $('aCity').value.trim(), region: $('aRegion').value.trim(), role: $('aRole').value };
      st.person = { name: $('pName').value.trim(), email: $('pEmail').value.trim() }; st.keep = $('aKeep').checked; st.hp = ($('aWeb') || {}).value || ''; save(); };
    if (k === 'start') { ['aName', 'aSector', 'aSize', 'aCity', 'aRegion', 'aRole', 'pName', 'pEmail', 'aKeep'].forEach(id => $(id).addEventListener('change', prof)); $('aType').addEventListener('change', () => { prof(); form(el); }); }
    el.querySelector('.wpane').addEventListener('click', e => {
      const b = e.target.closest('[data-q]');
      if (b) { const id = b.dataset.q, v = b.dataset.v; st.ans[id] = v === 'dk' ? 'dk' : (isNaN(+v) ? v : +v); save();
        b.parentElement.querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-checked', x === b)); $('aq-' + id).classList.remove('miss'); done(); return; }
      const c = e.target.closest('[data-b]');
      if (c) { const bk = c.dataset.b, list = st.block[bk] || [], j = list.indexOf(c.dataset.c);
        if (j >= 0) list.splice(j, 1); else { if (list.length >= 2) list.shift(); list.push(c.dataset.c); }
        st.block[bk] = list; save(); c.parentElement.querySelectorAll('[data-b]').forEach(x => x.setAttribute('aria-pressed', list.includes(x.dataset.c))); }
    });
    // a section can't be left with questions unanswered; going back is always free
    const check = () => { $('aErr').textContent = '';
      if (k === 'start') { prof(); const bad = [];
        if (!st.profile.city) bad.push('aCity'); if (!st.profile.region) bad.push('aRegion');
        if (st.person.email && !validEmail(st.person.email)) bad.push('pEmail');
        el.querySelectorAll('.fld input').forEach(x => x.classList.toggle('bad', bad.includes(x.id)));
        if (bad.length) { $('aErr').textContent = bad.includes('pEmail') ? 'Check your email address.' : 'Add your city and your province, state or country.'; $(bad[0]).focus(); return false; }
        return true; }
      const miss = secItems(k).filter(id => st.ans[id] == null);
      miss.forEach(id => $('aq-' + id).classList.add('miss'));
      if (miss.length) { $('aErr').textContent = miss.length === 1 ? 'One question left. “Don’t know” is an answer too.' : `${miss.length} questions left. “Don’t know” is an answer too.`; $('aq-' + miss[0]).scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
      return true; };
    const go = j => { st.step = j; save(); form(el); el.scrollIntoView({ block: 'start' }); window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - 80) }); };
    const next = async () => { if (!check()) return;
      if (i === 0) stat('start'); else stat('reach', i + 1);
      if (!last) return go(i + 1);
      const r = compute(st), b = $('wNext'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Saving';
      stat('done');
      try { if (window.NPICases) r.saved = await NPICases.submit(r, st, { website: st.hp || '', t: Date.now() - shownAt }); }
      catch (e) { r.saveError = e.message || 'Your results couldn’t be saved, so there is no link this time.'; }
      r.person = { ...st.person }; store(RKEY, r); st = fresh(); resumed = false; save(); location.hash = 'results'; };
    const back = () => { if (i > 0) go(i - 1); };
    $('wNext').onclick = next; $('wBack').onclick = back;
    // two taps, so nothing is lost by accident
    const twoTap = (id, label, fn) => { const b = $(id); if (!b) return; const was = b.textContent; let armed = false;
      b.onclick = () => { if (!armed) { armed = true; b.textContent = label; b.classList.add('arm'); setTimeout(() => { armed = false; if (b.isConnected) { b.textContent = was; b.classList.remove('arm'); } }, 3000); return; } fn(); }; };
    twoTap('wClear', 'Tap again to clear everything', () => startOver(el));
    twoTap('wClrSec', k === 'start' ? 'Tap again to clear these details' : 'Tap again to clear this section', () => {
      if (k === 'start') { st.person = { name: '', email: '' }; st.profile = { type: st.profile.type || 'business' }; st.keep = false; }
      else { secItems(k).forEach(id => delete st.ans[id]); delete st.block[k]; }
      save(); form(el); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const j = +b.dataset.go; if (j <= i) return go(j); if (!check()) return;
      for (let x = i + 1; x < j; x++) if (secItems(secs()[x][0]).some(id => st.ans[id] == null)) return go(x); go(j); });
    if ($('aEx')) $('aEx').onclick = () => { const keep = { person: st.person, team: st.team }; st = JSON.parse(JSON.stringify(EXAMPLE)); Object.assign(st, keep); st.step = 0; save(); form(el); };
    if (!form.swiped || form.swiped !== el) { form.swiped = el; swipe(el, () => $('wNext') && $('wNext').click(), () => $('wBack') && $('wBack').click()); }
    done();
  }
  let shownAt = Date.now();

  /* ---------------- results: one part at a time on phones, all parts on wider screens ---------------- */
  const LNAME = k => (LAYERS.find(L => L.k === k) || { n: k }).n;
  const lensName = k => LENS.find(x => x.k === k).n;
  const P100 = v => v == null ? null : Math.round(v * 10);            // 0-10 internal scores shown out of 100
  const A100 = v => v == null ? null : Math.round((v - 1) / 4 * 100); // 1-5 answers shown out of 100
  const R = () => window.NPIRubric;
  // one area's card: its level first, the likely range, the rubric's plain meaning; signs and a question behind "More"
  const areaCard = (k, title, v, m, extra) => { const b = BAND(v / 10), [lo, hi] = range(v, m), e = R().entry(k, v);
    return `<div class="kcard acard l${e.level}"><div class="krow"><b>${title}</b><span class="kind">Indicative</span></div>
      <div class="klev" style="color:${b.tx}">${e.name}<small>about ${v} / 100</small></div>
      <div class="kbar krange" title="Likely between ${lo} and ${hi}"><u style="left:${lo}%;width:${hi - lo}%;background:${b.c}"></u><i style="left:${v}%;background:${b.tx}"></i></div>
      <p class="kmean">${esc(e.m)}</p>${extra || ''}
      <details class="kmore"><summary>More</summary><p class="small" style="margin:6px 0 4px">Likely between ${lo} and ${hi}.</p><b>What you might be seeing</b><ul>${e.s.map(x => `<li>${esc(x)}</li>`).join('')}</ul><b>A question to test it</b><p class="kq">${esc(e.q)}</p></details></div>`; };
  // the honest line on every results page
  const HONEST = (r, n) => `<div class="ahonest"><b>This is an intake, not an assessment.</b> It reflects ${n > 1 ? n + ' people’s' : 'one person’s'} answers, so every result is indicative: it shows where to look first, not a verdict. Conversations across the three layers, your own data and a session with your team are what make the picture reliable.</div>`;

  function results(el, r, opts = {}) {
    r = r || store(RKEY);
    if (!r) { el.innerHTML = `<div class="empty"><h1 style="font-size:34px">No results yet</h1><p>Take the intake to see where to look first.</p><a class="btn solid" href="#assess">Start the intake</a></div>`; return; }
    if (r.room == null) r.room = 100 - r.load;
    const Z = r.zone ? ZONES[r.zone] : null, P = r.profile || {}, full = r.ver === 'full', pub = P.type && P.type !== 'business', own = !opts.client && !opts.host;
    const meta = [P.sector, P.city && P.region ? P.city + ', ' + P.region : (P.city || P.region), P.role ? 'answered by ' + P.role.toLowerCase() : '', (full ? 'full' : 'quick') + ' intake', r.date].filter(Boolean).map(esc).join(' · ');
    const gapLine = r.gap && r.gap.g >= 1.5 ? `The biggest gap between layers is on <b>${lensName(r.gap.lens)}</b>: ${LNAME(r.gap.hi)} scores about ${Math.round(r.gap.g * 25)} points higher than ${LNAME(r.gap.lo)}.` : 'The three layers are broadly in step with each other.';
    const cell = v => { const n = A100(v); if (n == null) return `<td class="na">?</td>`; const b = BAND(n / 10); return `<td style="background:${b.top[0]};color:${b.tx}">${n}</td>`; };
    const cause = r.topCause ? CAUSES.find(c => c[0] === r.topCause)[1] : null;
    let firstAt = null; if (r.topCause) firstAt = Object.entries(r.block || {}).filter(([, l]) => (l || []).includes(r.topCause)).map(([k]) => k)[0];
    const lowest = ['S', 'T', 'O'].reduce((a, k) => r.L[k] < r.L[a] ? k : a, 'S');
    const firstMove = r.topCause ? `Look first at <b>${esc(cause.toLowerCase())}</b>${firstAt ? ' in <b>' + (firstAt === 'V' ? 'value' : LNAME(firstAt)) + '</b>' : ''}. If it holds up, the move is to ${FIRST[r.topCause]}.`
      : r.gap && r.gap.g >= 1.5 ? `Look first where the layers part: <b>${lensName(r.gap.lens).toLowerCase()}</b> between ${LNAME(r.gap.hi)} and ${LNAME(r.gap.lo)}.`
        : r.L[lowest] < 6 ? `Look first at the <b>${LNAME(lowest)}</b> layer, where your answers suggest the most room to improve.` : 'Look first at what protects the work that’s going well, and at where room could be made before adding anything new.';
    const val = P100(r.value), room = Math.round(r.room), pats = R().patterns(r), n = opts.count || 1;
    const qs = [...new Set([r.gap && r.gap.g >= 1.5 ? `Why does ${LNAME(r.gap.hi)} see ${lensName(r.gap.lens).toLowerCase()} so differently from ${LNAME(r.gap.lo)}?` : null,
      r.L[lowest] < 8 ? R().entry(lowest, P100(r.L[lowest])).q : null,
      r.zone === 'stuck' || r.zone === 'breaking' ? 'What did we add this year without taking anything away?' : null,
      r.story && /leaking|costing more/i.test(r.story[0]) ? 'Where does the extra cost of each new piece of work come from?' : null,
      'Would someone in another layer answer these questions the same way?'].filter(Boolean))];
    const parts = [
      ['The headline', `${Z ? `<div class="zhead z-${r.zone}"><p class="rsug" style="margin:0">Your answers suggest <span class="zpill" style="background:${Z.bg};color:${Z.c}">${Z.n}</span></p><p class="zdesc">${esc(R().ZONES[r.zone])}</p></div>` : ''}
        <div class="rgrid"><div><div class="fig">${map(r)}</div><p class="small" style="margin:6px 0 0">Value against ${ROOM.toLowerCase()}: better is up and to the right. The shaded area shows how precise ${n > 1 ? 'these answers' : 'one person’s answers'} can be. Below the dashed line, the organisation is carrying more than it can sustain.</p></div>
        <div class="kstack">${areaCard('R', ROOM, room, margin(r), `<p class="kn">Organisational load is about ${Math.round(r.load)}, so ${ROOM.toLowerCase()} is about ${room}.</p>`)}${val != null ? areaCard('V', 'Value', val, margin(r, 'value')) : ''}</div></div>
        ${HONEST(r, n)}`],
      ['Layer by layer', `<div class="rgrid"><div><div class="fig rstack"></div></div><div class="kstack">${LAYERS.map(L => areaCard(L.k, L.n, P100(r.L[L.k]), margin(r))).join('')}</div></div>
        <div class="pats"><h3>What stands out</h3><p style="margin:0 0 8px">${gapLine}</p>${pats.length ? pats.map(p => `<div class="pat"><b>${esc(p.t)}</b><span>${esc(p.m)}</span></div>`).join('') : ''}</div>
        <details class="rmore"><summary>See every answer</summary><p class="small">Each answer, out of 100. Read the colours more than the numbers. ? is “Don’t know”.</p>
          <table class="heat"><thead><tr><th></th>${LAYERS.map(L => `<th>${L.n}</th>`).join('')}</tr></thead><tbody>
          ${LENS.map(x => `<tr><th>${x.n}<small>${x.h}</small></th>${LAYERS.map(L => cell(r.lens[L.k][x.k])).join('')}</tr>`).join('')}
          <tr class="tot"><th>Layer</th>${LAYERS.map(L => { const b = BAND(r.L[L.k]); return `<td style="background:${b.top[0]};color:${b.tx}">${P100(r.L[L.k])}</td>`; }).join('')}</tr></tbody></table>
          <div class="hkey" aria-hidden="true"><span><i style="background:#F8CFC2"></i>Under 35: costs building up</span><span><i style="background:#F7E8C4"></i>35 to 59: carrying friction</span><span><i style="background:#D6EDEF"></i>60 and over: working well</span></div></details>
        ${full ? `<div class="pats"><h3>What gets in the way</h3><p class="small" style="margin-top:-4px">Where the friction comes from, layer by layer.</p>
          <div class="cgrid"><span></span>${BLOCK_AT.map(([, nm]) => `<span class="ch">${nm}</span>`).join('')}
          ${CAUSES.map(([c, nm]) => `<span class="cn">${nm}</span>${BLOCK_AT.map(([kk]) => `<span class="cc ${(r.block[kk] || []).includes(c) ? 'on' : ''}"></span>`).join('')}`).join('')}</div></div>` : ''}`],
      ['Value', `<div class="rgrid"><div>${val != null ? areaCard('V', 'Value', val, margin(r, 'value')) : '<p class="small">Not answered.</p>'}</div>
        <div><p class="small" style="margin:0 0 10px">Delivered: what ${pub ? 'the people you serve' : 'clients'} receive. Realised: what the organisation keeps from it.</p>
          ${r.delivered != null ? `<div class="vbars"><div><span>Delivered</span><div class="kbar"><i style="width:${P100(r.delivered)}%;background:${BAND(r.delivered).c}"></i></div><b>${P100(r.delivered)}</b></div><div><span>Realised</span><div class="kbar"><i style="width:${P100(r.realised ?? r.delivered)}%;background:${BAND(r.realised ?? r.delivered).c}"></i></div><b>${P100(r.realised ?? r.delivered)}</b></div></div>` : ''}
          ${r.story ? `<p style="margin:12px 0 0"><b>${esc(r.story[0])}.</b> ${esc(r.story[1])}</p>` : ''}
          ${r.conf != null && r.conf <= 2 ? `<p class="anote">The value delivered answers rest mostly on assumption, not evidence. A few real conversations with ${pub ? 'the people you serve' : 'clients'} would test them.</p>` : ''}</div></div>`],
      ['Where to look first', `<p class="rfirst">${firstMove}</p>
        <div class="rgrid"><div><h3>Questions for your team</h3><ul class="rqs">${qs.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div>
        ${full ? `<div><h3>Readiness</h3><p class="small" style="margin-top:-4px">How ready you are for what’s coming.</p>
          ${r.stage != null ? `<div class="stages">${STAGES.map((s, j) => `<div class="${j <= r.stage ? 'on' : ''}"><i></i><b>${s[0]}</b><span>${s[1]}</span></div>`).join('')}</div>${r.load >= 60 ? `<p class="anote">Readiness is held back here: with this little ${ROOM.toLowerCase()}, there’s no room to act early on what you see.</p>` : ''}` : '<p class="small">Not answered.</p>'}</div>`
          : own ? `<div><h3>Go further</h3><p style="margin:0 0 12px">The full intake adds decision rights, value detail, readiness, and what gets in the way in each layer. It narrows the range, but it is still one person’s view.</p><button class="btn" data-full type="button">Take the full intake</button></div>` : ''}</div>`]
    ];
    if (own) parts.push(['Keep this and next step', `<div class="rgrid"><div class="rkeep"></div><div class="rtalk"><h3>Want someone to help you understand this?</h3><p style="margin:0 0 14px">We can walk through it with you, look deeper with your team and tell you what we see. No pitch: just a conversation.</p><a class="btn solid" href="#talk">Talk to us</a>
        <div class="rbtns" style="margin-top:18px"><button class="btn quiet" type="button" data-adjust>Adjust answers</button>${!full ? '<button class="btn quiet" data-full type="button">Take the full intake</button>' : ''}</div></div></div>`]);
    el.innerHTML = `<div class="ares">
      <div class="rhead"><div><p class="small" style="margin:0 0 8px">${esc(r.name)}${meta ? ' · ' + meta : ''}</p><h1>${opts.host || opts.client ? 'The intake' : 'Where to look first'}</h1></div>
        ${r.saved && r.saved.code ? `<p class="rcode">Intake code <b>${esc(r.saved.code)}</b></p>` : ''}</div>
      <nav class="rnav" aria-label="Parts">${parts.map(([t], j) => `<button type="button" data-part="${j}" aria-label="Part ${j + 1}: ${esc(t)}" ${j === 0 ? 'aria-current="true"' : ''}></button>`).join('')}<span class="rnav-t"></span></nav>
      <div class="rparts">${parts.map(([t, h], j) => `<section class="rpart panel${j === 0 ? ' on' : ''}" data-p="${j}"><h2 class="rph"><span>${j + 1}</span>${esc(t)}</h2>${h}</section>`).join('')}</div>
      <div class="rpnav"><button class="btn" type="button" data-step="-1">‹ Back</button><span class="small rpn"></span><button class="btn solid" type="button" data-step="1">Next ›</button></div>
      <p class="small" style="margin-top:16px">Draft scoring v0.4. Indicative only; the thresholds will be calibrated against our own case work.</p></div>`;
    stack(el.querySelector('.rstack'), r, { ring: true, top: 'none', pct: true });
    let cur = 0; const ps = el.querySelectorAll('.rpart'), N = ps.length;
    const show = j => { cur = Math.max(0, Math.min(N - 1, j)); ps.forEach((p, x) => p.classList.toggle('on', x === cur));
      el.querySelectorAll('[data-part]').forEach((b, x) => b.toggleAttribute('aria-current', x === cur));
      el.querySelector('.rnav-t').textContent = `Part ${cur + 1} of ${N} · ${parts[cur][0]}`; el.querySelector('.rpn').textContent = `${cur + 1} of ${N}`;
      el.querySelector('[data-step="-1"]').disabled = cur === 0; const nx = el.querySelector('[data-step="1"]'); nx.disabled = cur === N - 1; };
    const toTop = () => { const box = el.querySelector('.rparts'), nav = el.querySelector('.rnav'); if (!box) return;
      const y = box.getBoundingClientRect().top + scrollY - (nav ? nav.offsetHeight : 0) - 12; if (scrollY > y) scrollTo({ top: y }); };
    el.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { show(+b.dataset.part); toTop(); });
    el.querySelectorAll('.rpnav [data-step]').forEach(b => b.onclick = () => { show(cur + +b.dataset.step); toTop(); });
    swipe(el.querySelector('.rparts'), () => { if (cur < N - 1) { show(cur + 1); toTop(); } }, () => { if (cur > 0) { show(cur - 1); toTop(); } });
    show(0);
    const goF = () => { restore(r, 'full'); location.hash = 'assess'; };
    el.querySelectorAll('[data-full]').forEach(b => b.onclick = goF);
    el.querySelectorAll('[data-adjust]').forEach(b => b.onclick = () => { restore(r); location.hash = 'assess'; });
    if (own && window.NPICases) NPICases.keepBox(el.querySelector('.rkeep'), r, x => store(RKEY, x));
  }

  /* ---------------- samples, Studio tab, home ---------------- */
  const mk = (name, profile, lens, v, block, ver = 'full') => { const ans = {}; LAYERS.forEach((L, i) => LENS.forEach((x, j) => ans[L.k + x.k] = lens[i][j])); Object.assign(ans, v); return compute({ ver, profile: { name, ...profile }, ans, block }); };
  const EXAMPLE = { ver: 'full', profile: { name: 'Riverside Community Services (fictional)', type: 'nonprofit', sector: 'Community and social services', size: '50 to 250', city: 'Hamilton', region: 'Ontario, Canada', role: 'Management' },
    ans: { SC: 4, SD: 4, SL: 2, SX: 3, TC: 3, TD: 2, TL: 2, TX: 2, OC: 3, OD: 2, OL: 2, OX: 3, SR: 4, TR: 2, OR: 2, vd1: 4, vd2: 4, vd3: 3, vd4: 4, vd5: 2, vr1: 'grew', vr2: 'on', vr3: 'rose', vr4: 3, vr5: 2, vr6: 3, vr7: 3, e1: 3, e2: 2, e3: 3, e4: 3, e5: 3, e6: 2 },
    block: { S: ['direction'], T: ['process', 'capacity'], O: ['capacity', 'systems'], V: ['process'] } };
  const SAMPLES = [
    mk('Harbourline Credit Union', { type: 'business', sector: 'Financial services', size: '250 to 1,000', city: 'Halifax', region: 'Nova Scotia, Canada', role: 'Leadership' }, [[4, 5, 3, 3], [3, 3, 2, 2], [3, 2, 2, 3]], { vd1: 4, vd2: 4, vd3: 3, vd4: 3, vd5: 3, vr1: 'grew', vr2: 'shrank', vr3: 'rose', vr4: 3, vr5: 2, vr6: 4, vr7: 2, e1: 3, e2: 2, e3: 2, e4: 2 }, { T: ['process', 'rules'], O: ['systems'], V: ['process'] }),
    mk('Northgate Housing Trust', { type: 'nonprofit', sector: 'Community and social services', size: '50 to 250', city: 'Winnipeg', region: 'Manitoba, Canada', role: 'Management' }, [[4, 4, 4, 4], [4, 4, 3, 4], [4, 4, 4, 3]], { vd1: 4, vd2: 5, vd3: 4, vd4: 4, vd5: 4, vr1: 'same', vr2: 'on', vr3: 'same', vr4: 4, vr5: 4, vr6: 3, vr7: 4, e1: 4, e2: 4, e3: 3, e4: 4 }, { O: ['capacity'] }),
    mk('Cedar Valley Municipal Services', { type: 'public', sector: 'Government and public services', size: 'Over 1,000', city: 'Kelowna', region: 'British Columbia, Canada', role: 'Front line' }, [[4, 3, 2, 2], [2, 2, 1, 2], [3, 2, 1, 3]], { vd1: 2, vd2: 3, vd3: 2, vd4: 3, vd5: 2, vr1: 'grew', vr2: 'over', vr3: 'rose', vr4: 2, vr5: 2, vr6: 3, vr7: 2, e1: 2, e2: 1, e3: 2, e4: 2 }, { S: ['direction'], T: ['rules', 'capacity'], O: ['capacity', 'systems'], V: ['money'] })
  ];
  SAMPLES.forEach((x, i) => x.date = ['2026-11-28', '2026-11-19', '2026-11-07'][i]);
  const HERO = mk('Sample', { type: 'business' }, [[5, 5, 4, 4], [3, 4, 3, 3], [3, 3, 2, 3]], { vd1: 4, vd2: 5, vd3: 4, vd4: 4, vr2: 'held', vr3: 'same', vr4: 3, vr5: 3, vr6: 4, vr7: 3 }, {}, 'full');

  // a level (1 Costs building up to 4 Flowing) from a score out of 100, used to compare the intake with the host's own read
  const levelOf = v => v == null ? null : window.NPIRubric.level(v);
  window.NPIAssess = { last: () => store(RKEY), keepLast: r => store(RKEY, r), setTeam(t) { if (inProgress() && !st.team) st = fresh(); st.team = t; st.step = 0; resumed = true; save(); }, form, results, swipe, hero: el => stack(el, HERO, { ring: true, top: 'none', pct: true }), stack, compute, margin, range, LEVEL, levelOf, P100,
    LAYERS, LENS, CAUSES, ZONES, ROOM, TOOL, SAMPLES, EXAMPLE, mk, BLURB, get state() { return st; } };
})();
