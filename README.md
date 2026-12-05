# Next Pattern Intelligence

The Next Pattern Intelligence website (nextpatternintelligence.com): one site with one menu and one Studio sign-in.

| Section | Address | Status |
|---|---|---|
| Tools (home) | `#home` | Live |
| S/T/O/F Assessment and Results | `#assess`, `#results` | Preview: draft questions and scoring, nothing saved yet |
| Next Pattern Canvas | `#canvas` | Practice canvas in the browser (saved in this browser only). Live sessions: create a wall with the **Next Pattern Canvas** template in Studio |
| Next Pattern Sticky | `#postit` (three doors: join by code, public walls, host sign-in), `#join-<id>` (phone or desktop), `#wall-<id>` (room screen), `#view-<id>` (public page) | **Live**: PHP API + MySQL |
| Studio (hosts only) | `#studio`: tabs **Post-it walls** and **Assessments** | Post-it walls live; Assessments is a preview |

The site is one page (`public/index.html`) whose sections are chosen by the address. The assessment, results and canvas code sits inside `index.html`; Next Pattern Sticky is a module (`assets/postit.js`, `assets/postit.css`, `assets/store.js`) that the site's router calls with `PostIt.show(element, route)`. The phone and wall screens hide the site header so they fill the screen.

**Next steps for the other tools:** move the assessment and canvas code out of `index.html` into their own modules the same way, and give them tables and API endpoints that use the same Studio sign-in (`studio_users`).

---

## Next Pattern Sticky

A live sticky-note wall for Next Pattern Intel sessions. **One question = one canvas = one QR code.** People scan the code, type notes on their phone, and the notes appear live on the big screen. Hosts can group the notes into themes with AI and write a synthesis.

The first live tool. It shares one MySQL database and one host sign-in with the tools that follow. In the interface each question is a **wall**; in the code and database it is a `canvas`.

## Screens

Post-it screens, chosen by the address:

| Address | Who | What it does |
|---|---|---|
| `#studio` → Post-it walls | Hosts, signed in | Create canvases (question + optional session name); open or close posting; make private or public; QR code and links; who is taking part; AI theme generation; AI synthesis; wall layout (free or by theme); takeaways on the wall; hide notes; copy as CSV or JSON |
| `#postit` | Everyone | Three doors: **Join a session** (type the short code, e.g. `NPI-4821` or just `4821`), **Public walls** (list of public walls), **Hosting a session?** (to Studio) |
| `#join-<id>` on a desktop or laptop (900 px and wider) | Participants | The live wall with a side panel to post, the site header and a Back button. Notes can be dragged around |
| `#join-<id>` on a phone | One screen: the question, a large sticky to type on, colour, name or "Stay anonymous" (always switchable, remembered), Post. A fresh sticky appears after each post. Swipe left (or tap "Canvas") for the live notes, two per row, newest first, loaded 40 at a time, with a "Mine" filter. A− / A+ text size |
| `#wall-<id>` | The room's screen | Viewer only: no posting. Question, QR code and short code, live notes, ← Back and Esc. Free layout, or theme columns after AI grouping. Notes shrink to fit as the count grows; past one screen, pages rotate every 8 seconds. Full-screen button |
| `#view-<id>` | Anyone, public canvases only | Read-only page: question, synthesis, notes by theme. Never shows names |

## Shared pieces (one design for every tool)

- `assets/sticky.js` + `sticky.css`: the sticky and the posting form. Your name is set once with **Posting as … ✎ Change** and remembered; the sticky keeps its full size either way. The canvas is always anonymous.
- `assets/board.js` + `board.css`: the board. It grows with the notes; zoom with − / + / **Fit all**, pinch or Ctrl + scroll; drag empty space to move around; drag notes when allowed. Keyboard: + and − zoom, 0 fits, arrows pan or move a selected note.
- `assets/templates.js`: what the board looks like. **Blank wall** (free scatter), **Next Pattern Canvas** (nine fields; colours mean friction, strength, question, idea), **Layered pyramid (sample)** (step by step: the host presses **Next step** and every phone switches to the next question). The pyramid's layers and questions are placeholders.

## Rules built in

- **Short codes.** Every wall gets a code like `NPI-4821` when it is created (`postit_canvases.code`). It shows under the QR code and in Studio. `canvases.php?code=` turns it into the wall's id.
- **Moving notes.** Notes land in a natural scatter. Anyone viewing the wall can then drag them; the new spot is saved (`positions.php`, table `postit_positions`) and everyone sees it within a few seconds. Hosts can switch this off per wall (the **People can move notes** button in Studio); the server then refuses moves from anyone but hosts. Moving is off while a wall is grouped by theme.

- **Names.** Private canvas: a name shows with the note if the person gave one. Public canvas: names are never shown anywhere. Hosts always see names in the host panel. On the server, `notes.php` strips names before they leave the server for public canvases.
- **Hidden notes** never reach participants, the wall or the AI. Only hosts see them.
- **AI.** Theme generation and synthesis are separate, optional buttons. Names are never sent to the AI. Its answer is checked: unknown note ids are dropped, each note sits in one theme, leftovers go to "Other". Every run is kept in `postit_ai_runs`.
- **Private canvases** have long random ids, so their links can't be guessed.
- **Spam limit:** a few notes per phone per minute (`notes_per_minute`).
- **Host sign-in:** individual accounts (email + password, stored as secure hashes), sessions in an HTTP-only cookie, slowed and limited failed attempts.
- **Accessibility:** text size control, the phone's own text size respected, strong contrast on every note colour, labelled controls, a spoken "Posted" confirmation.

## Folders

```
public/                     upload this folder's contents to the site
  index.html                the whole site: header, menu, sections, router, assessment, results, canvas, Studio
  config.js                 settings: API path, public address, refresh rate
  assets/postit.css         styles (nextpatternintel.com palette, Inter Tight)
  assets/store.js           data layer: one interface, three back ends; the AI instructions
  assets/postit.js          Post-it module: phone, wall, public page and the Studio's Post-it walls tab
  assets/qrcode.js          QR code generator (MIT licence, Kazuhiko Arase), served locally
  api/                      PHP API
    config.example.php      copy to config.php and fill in (never commit config.php)
    lib.php                 database, sessions, helpers
    auth.php                host sign-in and sign-out
    create_user.php         command line only: create or reset a host account
    canvases.php            list, read, create, update canvases
    notes.php               read and add notes (applies the name and hidden rules)
    ai.php                  theme generation or synthesis with Gemini
    export.php              CSV or JSON download for a canvas
    .htaccess               blocks web access to the server-only files
db/schema.sql               tables: studio_users, studio_login_attempts, postit_canvases, postit_notes, postit_ai_runs
BRIEF.md                    build brief and next steps for Antigravity
```

## The data layer

The screens never talk to a back end directly. They call `store.js`, which picks one of three back ends:

| Back end | When | Notes |
|---|---|---|
| `ApiStore` | `config.js` sets `api` (production) | PHP + MySQL. The wall and host panel refresh every 3 seconds; phones only send requests when someone posts |
| `ArtifactStore` | The claude.ai live preview | For trying the flow only. Everyone must be signed in to claude.ai, and the name rules are applied in the browser, not on a server |
| `LocalStore` | Opened from disk with no API | This browser only; tabs sync with each other. No AI |

## Deploying to SiteGround

1. **Database.** In Site Tools, create a MySQL database and user. Import `db/schema.sql` with phpMyAdmin.
2. **Upload.** Upload the contents of `public/` to nextpatternintelligence.com (for example `public_html/postit/`).
3. **Configure the API.** Copy `api/config.example.php` to `api/config.php` and fill in the database details, `gemini_api_key` and `gemini_model`.
4. **Create host accounts.** In Site Tools, open SSH (or the terminal) in the folder and run, once for each host:
   `php api/create_user.php valentin valentin@nextpatternintel.com "Valentin"` and enter a password of at least 12 characters. Do the same for Oksana.
5. **Configure the page.** In `config.js`, set `api:'api/'` and `publicUrl` to the page's address (for example `https://nextpatternintelligence.com/postit/`). The QR codes use `publicUrl`.
6. **HTTPS.** Turn on SiteGround's free certificate and force HTTPS. The sign-in cookie is secure on HTTPS.
7. **Test.** Open `#studio`, sign in, create a canvas, scan its QR code with your phone, open the wall on a laptop.

Requirements: PHP 8.1+ with `pdo_mysql`, `curl` and `mbstring` (standard on SiteGround), MySQL 5.7+ or MariaDB 10.3+.

## Intake and case files

- Visitors take the **Intake** (`#assess` or `#intake`) and can save a private link (`#r-<token>`) for 30 days.
- Hosts work in the Studio: **Case files** (notes, their view against yours, AI draft, readout, client access) and **Intakes**.
- Database: import `db/migrate-2026-12-05-intake.sql` once. Add a daily cron job for `php api/cleanup.php`.
- See `CHANGES-2026-12-05-intake.md` for the details and the privacy rules.

## Running it locally

- **No server:** open `public/index.html` in a browser (runs on `LocalStore`).
- **With PHP and MySQL:** create a database from `db/schema.sql`, fill in `api/config.php`, set `api:'api/'` in `config.js`, run `php api/create_user.php you you@example.com "You"`, then `php -S 127.0.0.1:8090` inside `public/` and open `http://127.0.0.1:8090/#studio`.

## Tested so far (5 December 2026)

- Against MariaDB: creating a wall gives a short code; joining by typing the code in lower case or digits only; the public walls list; dragging a note on the desktop join screen saves its position; with moving switched off the server refuses the move (403); AI themes still work.
- Canvas: adding with +, double-click to add in place, editing an existing sticky, dragging into another field, A+.

## Tested earlier (4 December 2026)

- Against MariaDB: sign-in (wrong and right password), creating canvases, posting from several phones, name rules on private and public canvases, hidden notes, the people count, both AI buttons with a stand-in for Gemini (including dropping an invented note id), CSV export.
- In the browser: phone screen at normal and large text, swipe to the canvas list, wall with 7 and 160 notes (pages), wall grouped by theme with takeaways.
- **Not yet tested:** the live Gemini API with a real key, and real phones on a real network.


## Updating the site

The style and script files in `public/index.html` carry a version tag (`?v=20261206c`). Change it (one search-and-replace) whenever a CSS or JS file changes, so browsers load the new files instead of old copies. `public/.htaccess` makes browsers always check for a new `index.html`.
