# Next Pattern Intelligence: build brief for Antigravity

One website, one menu, one Studio sign-in. Next Pattern Sticky is the first live tool; the assessment and canvas are previews to be connected next, using the same pattern (module + PHP API + tables, Studio sign-in from `studio_users`).

## Next Pattern Sticky

## Agreed behaviour (4 December 2026)

1. One question = one canvas = one QR code and link. Grouping canvases under an event is for later.
2. Each canvas: posting **Open / Closed**, visibility **Private / Public**. Only signed-in hosts (Valentin, Oksana) control these.
3. Names: private canvas shows a name if given; public canvas never shows names anywhere. Hosts always see names.
4. Phone: one screen, no vertical scroll: question, large sticky, colour, name or "Stay anonymous" (always switchable, remembered), Post. A fresh sticky appears after each post. Swipe left for the live notes list (two per row, newest first, batches of 40, "Mine" filter).
5. Accessibility: A− / A+ text size; the phone's own text size respected; strong contrast; screen-reader friendly.
6. Desktop wall is a viewer only, with a full-screen button. Hosts post through the QR code like everyone else.
7. Notes use Inter Tight, the same as the Next Pattern Canvas.
8. AI theme generation and AI synthesis are separate, optional buttons.

## Agreed behaviour (5 December 2026)

9. The Post-it page has three doors: join by short code, public walls list, host sign-in (Studio, username and password).
10. Phone (under 900 px): the posting screen plus a back arrow. Desktop or laptop: the live wall with a side posting panel, the site header and a Back button. Room screen (`#wall-`): full-screen viewer only, with Back and Esc.
11. Every wall has a short code (`NPI-4821`) under its QR code.
12. Notes post into a natural scatter; then anyone can drag them, and moves are shared live. Hosts can switch moving off per wall.
13. The Next Pattern Canvas uses the same sticky look and text-size control. Stickies are created on the canvas itself (+ in each field, or double-click an empty spot) and typed inline; Enter saves, Esc cancels, double-click or Enter edits, Delete removes.

## Agreed behaviour (5 December 2026, evening)

14. One sticky, one posting form and one board for every tool (`sticky.js`, `board.js`). Tools differ only by template (`templates.js`).
15. Name is set once ("Posting as … ✎ Change") so the sticky always fills the screen. The canvas is always anonymous.
16. Desktop: the posting form slides in from the right; phones: full screen.
17. The board grows with the notes and zooms; no more paging on the room screen.
18. Templates can be step by step: the host moves the room through the zones in order; phones follow automatically.
19. Future: real canvases (e.g. a leadership pyramid) are designed as templates; the assessment can later recommend a template.

## Agreed behaviour (5 December 2026, late evening)

20. Header, phone menu and intro are the nextpatternintel.com ones (`chrome.css`, `chrome.js`). A different tone for Intelligence comes later.
21. Three views everywhere: Write · Wall · Canvas. Wall is grouped by field or layer on canvases.
22. Only the author and hosts edit or delete a note.
23. Walls end after 30 days unless the host chooses no expiry. Canvases for teams are arranged with us (Let’s talk); self-serve team rooms come later.
24. AI grouping on canvases stays within each field or layer.

## Rules for changes

0. **Look and posting live in `sticky.js`/`sticky.css`, the board in `board.js`/`board.css`.** Change them there, never per tool.
1. **Screens call `store.js` only.** No `fetch` in `postit.js` or `index.html`. New data needs go into `ApiStore` and `LocalStore` at least.
2. **AI instructions live in two places** (`PROMPTS` in `store.js` and the `$rules`/`$task` text in `api/ai.php`). Change both together and keep the result shapes.
3. **Privacy rules are enforced on the server** (`notes.php`, `canvases.php`). Never rely on the browser to hide names or hidden notes in production.
4. **Every value from the database or the AI is text, never HTML.** Use the `esc()` helpers.
5. Keep the palette and components in `postit.css` (`.btn`, `.panel`, `.field`, `.pill`, `.note`). British English in all interface text.
6. Tables keep their prefixes: `studio_` for shared host accounts, `postit_` for this tool.

7. **The intake is indicative, never a verdict.** Show a level and a likely range; keep the "This is an intake, not an assessment" line on every result. Scores are recomputed from stored answers, never stored.
8. **Case-file AI** (`RULES` in `assets/cases.js` and `$rules` in `api/case_ai.php`) must stay in step, and must never receive the organisation's name, its city or people's names. The host always edits before publishing.
9. **Retention:** intakes outside a case are deleted after 30 days, or anonymised with consent (`cleanup_intakes()` in `lib.php`); closing a case anonymises (with consent) or deletes.

## Next steps, in order

1. **Deploy** following `README.md`; create both host accounts; test with five real phones.
2. **Test Gemini** with a real key on 20 to 50 real notes; tune the instructions if themes are too broad or narrow.
3. **PDF report:** a separate print page (A4/letter): question, themes with notes, synthesis, date; names only for private canvases. Do not screenshot the wall.
4. **Theme editing:** rename a theme, move a note between themes.
5. **Remote mode:** review queue (approve before showing), longer-running canvases.
6. **Several questions in one session** sharing one link, with phones following the active question.
7. **Participant accounts** (optional sign-in with Google or email) only if needed; host accounts already exist in `studio_users`.

## Known limits

- Shared note positions are saved per note (last move wins). Two people dragging the same note at once simply take turns.

- Live updates use polling every 3 seconds, which suits SiteGround shared hosting.
- The host panel redraws on each refresh; fine for hundreds of notes.
- The claude.ai live preview needs everyone signed in to claude.ai and applies the name rules in the browser only. It is for trying the flow, not for real sessions.
