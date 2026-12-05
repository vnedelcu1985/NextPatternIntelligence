# Changes for Antigravity · the assessment (5 December 2026)

## New files (copy into `public/assets/`)
| File | What it is |
|---|---|
| `assess.js` | The whole assessment: questions, scoring, results, the layer stack drawing, the value balance, the value-against-load map, and the Studio "Assessments" tab. Wording and thresholds sit in constants at the top. |
| `assess.css` | Styles for the form and the results. |

## Changed
- `public/index.html`: the old inline assessment code is gone; the page calls `NPIAssess.form`, `NPIAssess.results`, `NPIAssess.studio` and `NPIAssess.hero`. Home and About text no longer mention Foundations.

## What the assessment is now
- **Three layers**: Strategic, Tactical, Operational. Foundations is no longer scored; it shows up as causes ("systems and data", "rules and approvals").
- **Four lenses, the same for every layer**: Clarity, Delivery, Load, Connection (12 questions, answered 1 to 5 with labels, plus "Don’t know").
- **Value**: delivered (what clients receive, 5 questions incl. an evidence check) and realised (what the organisation keeps: revenue and margin direction, cost per unit, keeping value, productive time, cash, return on investments). Wording switches for public sector and non-profit. Value = 60% delivered + 40% realised.
- **Growth story** from revenue and margin: Healthy growth, Growing but leaking, Getting leaner, Declining (public: serving more but costing more, and so on).
- **Readiness**: Reactive, Responsive, Adaptive, Anticipating; capped at Responsive when load is 60 or more.
- **What gets in the way**: up to two causes per layer and for value; the most common one becomes the first move.
- **Profile**: type (business, public, non-profit), sector, size, city, region, role.
- **Quick** (15 questions: the 12 layer questions, client promise, revenue and margin) and **Full** (28 questions plus causes).

## Results
- Layer stack with three layers: each layer’s side lines carry its own colour; the rails blend downwards; the load gauge takes the final blended colour.
- Layer-by-layer grid (layers × lenses) and the biggest gap.
- Value against load map, engine layout (value right, load up, rupture line at 50): Sustainable Flow, Stuck, Breaking Point, Incubating, with a first-move arrow.
- Value balance: delivered against realised; tilts when value leaks.
- Readiness stages, the causes grid, questions for the team.

## Not done yet
- Answers are kept in the browser only; saving to MySQL (a new `assessments` table and `api/assessments.php`) is the next step for Studio.
- Trends research is not included.

## Update: results layout and scoring (5 December 2026, late)
Only `public/assets/assess.js` and `assess.css` changed.
- **Everything out of 100**, whole numbers: layers, each question in the layer table (1 = 0, 3 = 50, 5 = 100), value, breathing room.
- **Breathing room** replaces organisational load as the headline score: breathing room = 100 − organisational load, so higher is better everywhere. The name is one constant (`ROOM`) at the top of `assess.js`.
- **The drawing**: the three layers inside a value ring. Each layer’s colour comes out of its sides and blends on the way down; one pipe feeds the ring. Delivered (external) climbs the left half, realised (internal) the right; a full circle is both at 100. Teal ticks mark the target (80).
- **Two score cards** under the drawing: Breathing room and Value, both “higher is better”.
- **Map**: value to the right, breathing room upwards; better is up and to the right; rupture line at 50.
- **Lenses**: Clarity, Delivery, **Capacity** (was Load), Connection.
- **New questions (full version)**: a decision-rights Clarity question for each layer (averaged into Clarity), and two capability questions in Readiness (skills for where we’re heading; critical knowledge not held by one or two people). Full version: 33 questions.
- The value balance drawing is removed; the Value panel shows delivered and realised as two bars with the growth story.
