# Changes for Antigravity · 5 December 2026 (evening)

Copy everything in `public/` except `config.js`: this package now carries your Antigravity `config.js` (it switches to the live API on nextpatternintelligence.com by itself), plus `SITEGROUND-SETUP.md` and the deploy workflow from your repository, unchanged.

## New files
| File | What it is |
|---|---|
| `public/assets/chrome.css`, `chrome.js` | Header, phone menu button and opening intro, taken from nextpatternintel.com (`site.css`, `page-chrome.js`, intro in `site.js`) so both sites behave the same. Dark theme left out. |
| `public/assets/img/npi-mark.png` | The Next Pattern Intel mark used in the header and menu button. |

## What changed
- **Header and menu**: same as nextpatternintel.com. Desktop tabs with **Let’s talk**; on phones the round menu button bottom right, which shows "Menu" after you scroll. Pages: Tools, Assessment, Canvas, Post-it Intel, About, Studio. Results is reached from the assessment.
- **Opening intro**: plays once per visit (skipped when joining a session): "Free tools to read your organisation’s patterns and act on them."
- **About page** (`#about`): first draft of the wording, to finalise together.
- **Post-it page**: the three entry points and the "How it works" steps use the sticky colours.
- **One sticky screen everywhere**: colour dots on every wall; on canvases the colour’s meaning shows on the sticky (Friction, Strength, Question, Idea). "**Goes in: … ▾**" opens a list of the fields; in step-by-step sessions it shows the current layer.
- **Three views on phones**: Write · Wall · Canvas. The Wall list is grouped by field or layer on canvases, by theme after AI grouping.
- **Editing**: the author (same phone or browser) and hosts can edit or delete a note: Edit on the Wall list, double-click (or Enter) on the board, Edit on the note cards in Studio.
- **Room screen**: QR code in a pop-up on phones, **+ Add a note**, Full screen hidden where the device can’t do it.
- **Canvas page**: a gallery of canvases (templates marked `public: true`). "Open the canvas" opens it in the same three views; practice stickies stay in the browser. The pattern readout sits underneath.
- **AI grouping on canvases**: themes are made inside each field or layer, never across them; the summary covers each section, then the whole.
- **Studio**: on/off switches (Posting open, Public, People can move notes, No expiry); the new-wall form sits behind **+ New wall**; notes as cards with Edit and Hide; on phones the selected wall comes first and long links are hidden.
- **30-day expiry**: new walls end after 30 days unless the host ticks "Keep until I delete it" (or turns on **No expiry** later). Ended walls refuse new notes and leave the public list. Nothing is deleted.

## Server and database
- `notes.php`: PATCH and DELETE (author or host); refuses posts to ended walls.
- `canvases.php`: `keep` on create, `expiresAt` on PATCH, ended walls left out of the public list.
- `ai.php`: notes carry their field; themes stay within a field.
- `lib.php`: `expiresAt` setting, `wall_ended()`.
- No database change since `migrate-2026-12-05.sql`.
