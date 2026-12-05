/* Next Pattern Intelligence · canvas templates.
   A template describes the board's shape: its zones (name, question, area) and, for step-by-step sessions, their order.
   Every tool uses the same board, sticky and posting form; only the template changes.

   Template fields:
     id, name, about          shown in Studio
     w, h                     board size in board units (a note is 184 x 128)
     zones [{k, n, q, x,y,w,h | pts:[[x,y]...], box, label, tone}]
                              k: key saved with each note; n: name; q: question
                              box: where notes are placed; label: where the name sits
     mode 'all' | 'steps'     'steps': the host moves the room from one zone to the next
     steps [zone keys]        the order for 'steps'
     public                   true: listed in the Canvas gallery for anyone to try
     legend {colour: meaning} optional: colours carry a meaning (only these colours are offered)
   To add a canvas: add an entry below, or draw one in Next Pattern Studio → Canvases → Canvas editor.
   Canvases from the editor are kept in the database as a grid of fields and built here (build) when the site loads (load).
*/
(function () {
  const blank = { id: 'blank', name: 'Blank wall', about: 'One open question. Notes scatter freely and the wall grows as people post.', zones: null, mode: 'all' };

  // Next Pattern Canvas: 10 x 3 grid as on the original canvas (units of 200 x 520 / 360)
  const g = (k, n, q, c, r, cs, rs) => { const x = c * 200, y = r * 520, w = cs * 200, h = r === 2 ? 360 : rs * 520;
    return { k, n, q, x: x + 6, y: y + 6, w: w - 12, h: h - 12, box: { x: x + 22, y: y + 150, w: w - 44, h: h - 172 }, label: { x: x + 24, y: y + 22, w: w - 48 } }; };
  const npc = { id: 'npc', public: true, name: 'Next Pattern Canvas', about: 'Nine fields from signals to first moves. Colours mark friction, strength, questions and ideas.', mode: 'all', w: 2000, h: 1400,
    legend: { c2: 'Friction', c3: 'Strength', c1: 'Question', c4: 'Idea' },
    zones: [
      g('sig', 'Signals', "What's changing outside that we can't ignore?", 0, 0, 2, 2),
      g('str', 'Strategic', 'Where are we going, and would everyone describe it the same way?', 2, 0, 2, 1),
      g('tac', 'Tactical', 'How do plans, people and budget reach the work?', 2, 1, 2, 1),
      g('id', 'Identity', 'What do we exist to do, and what must never change?', 4, 0, 2, 2),
      g('ops', 'Operational', 'Where does daily work wait, loop or need a workaround?', 6, 0, 2, 1),
      g('ppl', 'People', 'Who carries the most, and how much room do they have?', 6, 1, 2, 1),
      g('val', 'Value', 'What do the people we serve actually experience?', 8, 0, 2, 2),
      g('park', 'Parking lot', "What's undecided or out of scope for today?", 0, 2, 5, 1),
      g('move', 'First moves', "What's one thing we'll do next, who owns it, and by when?", 5, 2, 5, 1)
    ] };
  npc.zones.find(z => z.k === 'id').tone = 't1';

  // Sample layered pyramid, built from the base up, one layer at a time. Placeholder layers and questions:
  // replace with the real model when it is designed.
  const AX = 1000, AY = 60, BY = 1160, HW = 900, layers = [['l1', 'Layer 1 (base)', 'What does the base of this layer mean for you?'], ['l2', 'Layer 2', 'What matters most at this level?'], ['l3', 'Layer 3', 'What should change here?'], ['l4', 'Layer 4 (top)', 'What sits at the very top?']];
  const hw = y => (y - AY) / (BY - AY) * HW, LH = (BY - AY) / 4;
  const pz = layers.map(([k, n, q], i) => { const yb = BY - i * LH, yt = yb - LH, wt = hw(yt), wb = hw(yb), wm = hw(yt + LH * .62);
    const pts = i === 3 ? [[AX, yt], [AX + wb, yb], [AX - wb, yb]] : [[AX - wt, yt], [AX + wt, yt], [AX + wb, yb], [AX - wb, yb]];
    const lw = Math.max(320, wm * 1.4);
    return { k, n, q, pts, tone: 't' + (1 + i % 4), label: { x: AX - lw / 2, y: i === 3 ? yt + LH * .42 : yt + 18, w: lw, align: 'c' }, box: { x: AX - wm * .86, y: i === 3 ? yt + LH * .62 : yt + 96, w: wm * 1.72, h: i === 3 ? LH * .34 : LH - 112 } }; });
  pz.push({ k: 'base', n: 'Underneath: the conditions', q: 'What surrounds and supports all of this?', x: 80, y: 1200, w: 1840, h: 300, tone: 't2', box: { x: 100, y: 1300, w: 1800, h: 186 }, label: { x: 104, y: 1218, w: 1780 } });
  const pyramid = { id: 'pyramid', name: 'Layered pyramid (sample)', about: 'A sample of a step-by-step canvas: the host moves the room from the base to the top, one question at a time.', mode: 'steps', w: 2000, h: 1530, zones: pz, steps: ['l1', 'l2', 'l3', 'l4', 'base'] };

  // a canvas drawn in the editor: fields on a grid of 200 x 200 board units
  const CELL = 200;
  function build(d) {
    const cols = Math.max(4, Math.min(24, d.cols | 0 || 12)), rows = Math.max(3, Math.min(16, d.rows | 0 || 8));
    const zones = (d.fields || []).map(f => { const x = f.c * CELL, y = f.r * CELL, w = f.cs * CELL, h = f.rs * CELL;
      return { k: f.k, n: f.n || 'Field', q: f.q || '', x: x + 6, y: y + 6, w: w - 12, h: h - 12, tone: f.tone || '', box: { x: x + 22, y: y + (f.q ? 150 : 90), w: w - 44, h: h - (f.q ? 172 : 112) }, label: { x: x + 24, y: y + 22, w: w - 48 } }; });
    const legend = d.legend && Object.keys(d.legend).length ? d.legend : null;
    const order = d.mode === 'steps' ? (d.steps && d.steps.length ? d.steps.filter(k => zones.some(z => z.k === k)) : zones.map(z => z.k)) : null;
    return { id: d.id, name: d.name || 'Untitled canvas', about: d.about || '', public: !!d.public, custom: true, mode: d.mode === 'steps' ? 'steps' : 'all', steps: order || undefined, w: cols * CELL, h: rows * CELL, zones, legend, def: d };
  }
  const ALL = [blank, npc, pyramid];
  const T = { list: ALL, CELL, build,
    get: id => ALL.find(t => t.id === id) || blank,
    custom: () => ALL.filter(t => t.custom),
    // add the canvases made in the editor (from whichever store the site uses)
    async load(store) { try { const xs = store && store.listTemplates ? await store.listTemplates() : []; T.set(xs); } catch (e) { } },
    set(xs) { for (let i = ALL.length - 1; i >= 0; i--) if (ALL[i].custom) ALL.splice(i, 1); (xs || []).forEach(d => { if (d && d.id && !ALL.some(t => t.id === d.id)) ALL.push(build(d)); }); } };
  window.NPITemplates = T;
})();
