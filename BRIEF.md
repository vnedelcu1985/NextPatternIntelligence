# Next Pattern Intelligence: build brief for Antigravity

One website, one menu, one Studio sign-in. Post-it Intel is the first live tool; the assessment and canvas are previews to be connected next, using the same pattern (module + PHP API + tables, Studio sign-in from `studio_users`).

## Post-it Intel

## Agreed behaviour (4 December 2026)

1. One question = one canvas = one QR code and link. Grouping canvases under an event is for later.
2. Each canvas: posting **Open / Closed**, visibility **Private / Public**. Only signed-in hosts (Valentin, Oksana) control these.
3. Names: private canvas shows a name if given; public canvas never shows names anywhere. Hosts always see names.
4. Phone: one screen, no vertical scroll: question, large sticky, colour, name or "Stay anonymous" (always switchable, remembered), Post. A fresh sticky appears after each post. Swipe left for the live notes list (two per row, newest first, batches of 40, "Mine" filter).
5. Accessibility: A− / A+ text size; the phone's own text size respected; strong contrast; screen-reader friendly.
6. Desktop wall is a viewer only, with a full-screen button. Hosts post through the QR code like everyone else.
7. Notes use Inter Tight, the same as the Next Pattern Canvas.
8. AI theme generation and AI synthesis are separate, optional buttons.

## Rules for changes

1. **Screens call `store.js` only.** No `fetch` in `postit.js` or `index.html`. New data needs go into `ApiStore` and `LocalStore` at least.
2. **AI instructions live in two places** (`PROMPTS` in `store.js` and the `$rules`/`$task` text in `api/ai.php`). Change both together and keep the result shapes.
3. **Privacy rules are enforced on the server** (`notes.php`, `canvases.php`). Never rely on the browser to hide names or hidden notes in production.
4. **Every value from the database or the AI is text, never HTML.** Use the `esc()` helpers.
5. Keep the palette and components in `postit.css` (`.btn`, `.panel`, `.field`, `.pill`, `.note`). British English in all interface text.
6. Tables keep their prefixes: `studio_` for shared host accounts, `postit_` for this tool.

## Next steps, in order

1. **Deploy** following `README.md`; create both host accounts; test with five real phones.
2. **Test Gemini** with a real key on 20 to 50 real notes; tune the instructions if themes are too broad or narrow.
3. **Short join code** beside the QR code (for example `NPI-4821`) for people who can't scan.
4. **PDF report:** a separate print page (A4/letter): question, themes with notes, synthesis, date; names only for private canvases. Do not screenshot the wall.
5. **Theme editing:** rename a theme, move a note between themes.
6. **Remote mode:** review queue (approve before showing), longer-running canvases.
7. **Several questions in one session** sharing one link, with phones following the active question.
8. **Participant accounts** (optional sign-in with Google or email) only if needed; host accounts already exist in `studio_users`.

## Known limits

- Live updates use polling every 3 seconds, which suits SiteGround shared hosting.
- The host panel redraws on each refresh; fine for hundreds of notes.
- The claude.ai live preview needs everyone signed in to claude.ai and applies the name rules in the browser only. It is for trying the flow, not for real sessions.
