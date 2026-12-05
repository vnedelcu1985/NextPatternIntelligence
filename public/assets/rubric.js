/* Next Pattern Intelligence · the intake rubric (draft for Valentin and Oksana to edit).
   Plain, hedged wording for each area at each level, the map zones and the patterns across layers.
   It is fixed text, not AI: the same for everyone, free to run and easy to check.
   Edit the words freely; keep the keys (S, T, O, V, R and 1 to 4).

   Levels (score out of 100; thresholds from the NPI engine):
     1 under 35   Costs building up    the biggest opportunity: effort and cost are accumulating here
     2 35 to 59   Carrying friction    working, with waste and extra effort in the way
     3 60 to 79   Working well         productive, with room to optimise
     4 80 and up  Flowing              efficient; protect what makes it work
   Each entry: m = what this usually means, s = what you might be seeing, q = a question to test it. */
(function () {
  const LEVELS = ['', 'Costs building up', 'Carrying friction', 'Working well', 'Flowing'];
  const CUT = [35, 60, 80];
  const level = v => v == null ? 0 : v < CUT[0] ? 1 : v < CUT[1] ? 2 : v < CUT[2] ? 3 : 4;

  const AREAS = {
    S: { n: 'Strategic', about: 'Clarity of direction, and of where money and people go.', 1: {
        m: 'Direction is probably not clear enough for people to act on. Priorities tend to multiply, and money and people end up spread across too much at once.',
        s: ['Leaders describe the top priorities differently', 'New work is added without anything being stopped', 'Decisions are reopened or wait for the next meeting'],
        q: 'If we could fund only three things next year, would we agree on which three?' },
      2: { m: 'There is a direction, but it usually loses sharpness on the way down. Effort goes into interpreting and re-deciding rather than delivering.',
        s: ['The plan exists, but teams read it differently', 'Some decisions are made twice, at two levels', 'Resources follow history more than priorities'],
        q: 'What did we decide this quarter that we’ve since had to decide again?' },
      3: { m: 'Direction is broadly clear and decisions mostly stick. The opportunity is usually in tightening where money and people go.',
        s: ['Most people can name the main priorities', 'Decisions are made on time, with some drift', 'A few old commitments still take resources'],
        q: 'What are we still funding that no longer serves where we’re going?' },
      4: { m: 'Direction is clear, shared and backed by resources. The work now is protecting that clarity as things change.',
        s: ['Leaders explain the priorities the same way', 'Stopping things is as normal as starting them', 'Leaders have time to look ahead'],
        q: 'What keeps our direction this clear, and what could wear it down?' } },
    T: { n: 'Tactical', about: 'How smoothly direction becomes plans, people and budget: approval drag, rework and handoffs between managers.', 1: {
        m: 'Direction often stalls between leadership and the front line. Approvals, rework and handoffs between managers are likely absorbing a lot of effort and cost.',
        s: ['Plans take months to become resourced work', 'Managers escalate routine decisions', 'The same issue passes through several managers in turn'],
        q: 'Where does a decision wait longest before work can start?' },
      2: { m: 'Plans reach the work, but with friction: extra approvals, unclear decision rights and managers stretched across too much.',
        s: ['Managers spend much of their time chasing and coordinating', 'Teams wait for sign-off on small things', 'What managers see doesn’t always reach the top'],
        q: 'Which approval step could we remove without losing control?' },
      3: { m: 'Direction usually becomes plans, people and budget without much delay. There is room to smooth handoffs and free managers’ time.',
        s: ['Most plans are resourced within weeks', 'Managers mostly decide within their own area', 'Some coordination still runs on workarounds'],
        q: 'Where do managers spend time on work that doesn’t need a manager?' },
      4: { m: 'Direction flows into plans and budgets smoothly, and what managers see shapes decisions. Protect the decision rights that make it work.',
        s: ['Managers know what they can decide alone', 'Feedback from below changes plans', 'Little rework between teams'],
        q: 'What would we lose if a key manager left tomorrow?' } },
    O: { n: 'Operational', about: 'Day-to-day capacity, cost per unit of work, and the strain on the front line.', 1: {
        m: 'The front line is likely carrying more than its capacity. Workarounds, rework and waiting are probably adding real cost to every piece of work.',
        s: ['Work is often redone or patched', 'Staying late is normal', 'Problems are known on the floor but not fixed'],
        q: 'What do people on the front line work around every single day?' },
      2: { m: 'Day-to-day delivery works, but with waste in the way: rework, entering the same thing twice, waiting, and strain on the people doing it.',
        s: ['The same information is entered more than once', 'Capacity runs out at busy times', 'Fixes depend on a few people'],
        q: 'Where does work wait, loop or get done twice?' },
      3: { m: 'Delivery is reliable and mostly right the first time. The opportunity is usually in removing the waste that’s left and freeing capacity.',
        s: ['Teams know what’s expected each day', 'Rework is occasional rather than routine', 'Problems usually reach someone who can fix them'],
        q: 'What small fix would give the front line back an hour a week?' },
      4: { m: 'Work flows with little waste and teams have room to do it well. Keep listening to the front line: it is where change shows first.',
        s: ['Work is done right the first time', 'Teams have room to improve how they work', 'Issues are fixed close to where they appear'],
        q: 'How do we make sure what the front line learns keeps changing how we work?' } },
    V: { n: 'Value', about: 'How quickly work becomes something clients receive, or the mandate is met, and what the organisation keeps from it.', 1: {
        m: 'Not much of the effort seems to reach the people you serve, or what reaches them costs more than it returns. This is often where the biggest opportunity sits.',
        s: ['Promises slip', 'The cost of each piece of work is rising', 'Value is assumed rather than measured'],
        q: 'What do the people we serve actually experience, and what does each piece of work cost us to deliver?' },
      2: { m: 'Value is being delivered, but some of it is lost on the way: through delays, rework, discounts or overruns.',
        s: ['People are served, but it takes chasing', 'Margins or budgets are under pressure', 'Growth adds cost faster than it adds value'],
        q: 'Where is value created but not kept?' },
      3: { m: 'The people you serve are generally well served, and the organisation keeps a fair share of what it creates. There is usually room to shorten the time from idea to delivery.',
        s: ['Most commitments are met on time', 'Costs are broadly stable', 'Some value leaks through admin or waiting'],
        q: 'How long does it take from an idea to something the people we serve receive?' },
      4: { m: 'Value reaches people reliably and the organisation keeps what it creates. Protect the evidence and habits behind it.',
        s: ['People would choose you again', 'The cost of each piece of work is steady or falling', 'Value is measured, not assumed'],
        q: 'Which measures would tell us early if this starts to slip?' } },
    R: { n: 'Breathing room', about: 'How much slack the organisation has to absorb change, think ahead and improve: 100 minus its load.', 1: {
        m: 'There is very little slack. The organisation is likely running close to its limits, so any new demand lands on people who are already stretched.',
        s: ['Firefighting is the normal mode', 'Improvement work keeps being postponed', 'Absence or turnover hits hard'],
        q: 'What would we stop tomorrow to give people room to breathe?' },
      2: { m: 'There is some room, but not much. Effort that could go into improvement is often absorbed by the day-to-day.',
        s: ['Busy periods leave backlogs', 'Only some teams have time to improve', 'Plans assume everyone is at full capacity'],
        q: 'Where could we free a tenth of our capacity without cutting service?' },
      3: { m: 'There is reasonable room to absorb change. The opportunity is to use that room on purpose, before it fills up.',
        s: ['Busy periods are manageable', 'There is some time for improvement', 'Load is uneven across teams'],
        q: 'What is the best use of the room we have now?' },
      4: { m: 'There is healthy room to think, improve and respond. Guard it: it is easily spent on work that adds little.',
        s: ['Teams plan ahead rather than react', 'Improvement is part of the work', 'New demand can be absorbed'],
        q: 'What protects this room, and who decides when to spend it?' } }
  };

  // the four zones of the map (value against breathing room). Breaking Point is said plainly: it means risk.
  const ZONES = {
    flow: 'The layers carry each other and the load is sustainable. The work is to protect what makes this possible, and to keep checking it as things change.',
    incubating: 'The load is manageable, but value isn’t coming through yet. There is room to work with; the question is where the effort is going instead of reaching the people you serve.',
    stuck: 'Value is being delivered, but at a load that is hard to sustain. Results are likely coming from extra effort rather than from how the work is designed, and that effort runs out.',
    breaking: 'The organisation is at risk. It is carrying more than it can sustain, and little value is getting through. Without change, something gives: people, quality or cost. Stabilise before adding anything new.'
  };

  // patterns across layers: shown when the answers match. r is the intake result (layers 0 to 10, room and value out of 100).
  const PATTERNS = [
    { k: 'sT', t: 'Direction isn’t translating into plans', when: r => r.L.S >= 6 && r.L.T < 5,
      m: 'Leadership looks clear, but management is where it stalls. The fix is usually in decision rights and approvals, not in more strategy.' },
    { k: 'tO', t: 'Plans arrive without the capacity to deliver them', when: r => r.L.T >= 6 && r.L.O < 5,
      m: 'Managers have a plan, but the front line is carrying the cost. Check capacity and handoffs before adding more.' },
    { k: 'oS', t: 'The front line is holding things together', when: r => r.L.O >= 6 && r.L.S < 5,
      m: 'Day-to-day work runs well despite unclear direction. That usually relies on goodwill, which doesn’t last indefinitely.' },
    { k: 'oR', t: 'The front line is absorbing the extra load', when: r => r.L.O < 5 && r.room < 40,
      m: 'Low operational scores with little breathing room usually mean people are making up the difference with their own time.' },
    { k: 'vDR', t: 'Well served, but it costs more than it returns', when: r => r.delivered != null && r.realised != null && r.delivered >= 6 && r.realised < 5,
      m: 'Value reaches the people you serve, but the organisation keeps too little of it. Look at the cost of each piece of work, rework, and pricing or budget.' },
    { k: 'vRD', t: 'The numbers hold, but the people you serve feel the strain', when: r => r.delivered != null && r.realised != null && r.delivered < 5 && r.realised >= 6,
      m: 'The organisation keeps its margin or budget, but the people it serves may be paying in waiting or effort. That tends to show up later, in trust.' },
    { k: 'hR', t: 'Performing well, at a cost', when: r => r.health >= 6 && r.room < 40,
      m: 'The layers work, but at a load that is hard to keep up. Protect capacity before it shows in quality or in people.' },
    { k: 'all', t: 'Friction in all three layers', when: r => r.L.S < 5 && r.L.T < 5 && r.L.O < 5,
      m: 'When every layer feels it, the cause rarely sits in one place. It usually starts closer to direction and decision rights.' }
  ];

  window.NPIRubric = { LEVELS, CUT, level, AREAS, ZONES, PATTERNS,
    entry: (k, v) => { const A = AREAS[k], l = level(v); return A && l ? { n: A.n, about: A.about, level: l, name: LEVELS[l], ...A[l] } : null; },
    patterns: r => PATTERNS.filter(p => { try { return p.when(r); } catch (e) { return false; } }) };
})();
