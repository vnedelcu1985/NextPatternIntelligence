# Changes · 5 December 2026 (night): the intake, case files and private links

The assessment is now called the **Intake**. It is honest about what it is: one person's answers give an indicative read that shows where to look first. The deeper look happens in a new **case file** in the Studio, and the client sees our readout through a private link for 30 days.

## What changed for visitors

- **Renamed to Intake** everywhere (menu, home page, About). `#intake` also opens it. Headline: "Where to look first".
- **Honest framing at the top of every result:** "This is an intake, not an assessment…"
- **Scores show as a level and a likely range**, not a final number: e.g. *Low · about 30 / 100 · likely between 20 and 40*. The range is wider for the quick version, for "Don't know" answers, and when the value answers rest on assumption.
- **The map shows a shaded "likely here" area** instead of a single point.
- **"Your answers suggest Stuck…"** instead of a verdict as the headline.
- **Keep these results:** a private link that works for 30 days. A tick box asks whether Next Pattern Intel may keep an **anonymised copy** afterwards (no organisation name, no city). Unticked: everything is deleted after 30 days.
- **What a deeper look adds:** a short panel at the end, with "Talk it through with us".
- The private link (`#r-<token>`) skips the intro animation.

## What changed in the Studio

New tabs: **Case files · Intakes · Post-it walls**.

- **Intakes:** every saved intake, with indicative scores. Start a case file from one, add it to an existing case, or delete it.
- **Case file** (one per organisation):
  - **Notes:** interview, observation, where it hurts, what's working, data, other; tagged by layer (Strategic, Tactical, Operational, Value, Whole organisation), an optional cause, and a source written as a role, not a name. Edit or delete; filter by layer.
  - **Their view and yours:** their intakes (averaged) beside your own read of each layer, Value and Breathing room (Low / Mixed / Good / Strong). Rows where they differ are marked.
  - **Intakes and walls** linked to the case.
  - **Readout:** "Draft with AI" (or "Write it myself"), then edit every field, preview what the client will see, and publish. The AI never sees the organisation's name, the city or people's names. Every AI draft is kept in `case_ai_runs`.
  - **Client access:** publishing opens the client link for 30 days. Extend 30 days, or end access now (this also ends the links people got when they saved their intake).
  - **Close the case:** "Close and anonymise" (only if the client agreed) or "Delete the case file".
- **Client view:** our read (their intake beside our read, layer by layer), what's working, where it hurts, where to look first, questions for the deeper look, their walls, their intakes, and a tick box to change their consent.

## Files

| File | |
|---|---|
| `public/assets/cases.js` | **New.** Case files, intakes tab, private links, the AI draft. |
| `public/assets/assess.js` | Intake wording, ranges, likely-here area, save box. The old Studio table moved to `cases.js`. |
| `public/assets/assess.css` | Styles for the above. |
| `public/assets/store.js` | `json()` on the claude.ai preview store (AI drafts in the demo). |
| `public/assets/postit.js` | Exposes the main store to the Studio (`PostIt.main`). |
| `public/assets/chrome.js` | No intro on private links. |
| `public/index.html` | Intake wording, Studio tabs, `#r-` and `#intake` routes. |
| `public/api/lib.php` | Helpers: UTC times, answer checks, readout checks, clean-up, rate limit, Gemini call. |
| `public/api/intakes.php` | **New.** Save an intake (public, rate-limited); list, link, delete (hosts). |
| `public/api/client.php` | **New.** The private link (public, by token); the client's consent. |
| `public/api/cases.php` | **New.** Case files (hosts). |
| `public/api/case_notes.php` | **New.** Notes (hosts). |
| `public/api/case_ai.php` | **New.** AI draft of the readout (hosts, Gemini, key stays on the server). |
| `public/api/cleanup.php` | **New.** Daily clean-up (command line only). |
| `db/migrate-2026-12-05-intake.sql` | **New.** Tables `case_files`, `intakes`, `case_notes`, `case_ai_runs`, `rate_events`. Also added to `db/schema.sql`. |

`config.js` is unchanged (yours). `api/config.php` is not in the zip; no new settings are needed.

## To go live

1. Upload the files (or push through the deploy workflow).
2. In phpMyAdmin, import `db/migrate-2026-12-05-intake.sql` once.
3. SiteGround **Site Tools → Devs → Cron Jobs**, once a day:
   `php /home/YOUR_USER/www/nextpatternintelligence.com/public_html/api/cleanup.php`
   (Use the path SiteGround shows for your site. The clean-up also runs whenever a host opens the Intakes tab.)

## Privacy, as built

- Intake **scores are never stored**; only the answers. The site recomputes scores, so the scoring can be recalibrated later without touching the data.
- Answers are checked on the server: only known questions, values and causes are kept.
- The AI gets the organisation's type, sector, size and region, the intake numbers, and your notes. **Never** the organisation's name, its city or people's names. Write notes with roles ("Manager, intake team"), not names.
- Outside a case file, an intake is deleted after 30 days, or anonymised if the person agreed.
- Case files stay until you close them. Closing anonymises (with agreement) or deletes everything.
- Private links use 24-character random tokens. Opening links and saving intakes are rate-limited per connection.

## Tested

- PHP and MariaDB: saving (and refusing incomplete answers), answer cleaning, host-only listing, private link before and after publishing, readout visible through both the case link and the intake link, consent change from the client, anonymise refused without consent, ending access (both links), clean-up (delete and anonymise), notes refused on closed cases, delete cascades. The AI prompt was checked to contain no organisation name or city, and unknown note ids, bad confidence values and extra fields from the AI are dropped.
- Browser, desktop and phone, in the offline preview and against PHP: intake → save → private link; Studio → start a case from an intake → notes → your read → AI draft → edit → publish → client view. No page errors.

## Not done yet

- Patterns across organisations (the anonymised library). The fields are in place: sector, size, region, layer, cause, your read against theirs.
- Inviting several people from one organisation to the same intake (each saves their own for now; add each to the case).
- First steps after the readout.
- Client sign-in. The private link does the job for now.

---

## Late update (5 December, after midnight): Next Pattern Studio, wall picker, phone case files, coral names

- **Next Pattern Studio** is the name of the hosts' side. It is no longer in the public menu: hosts reach it from **Host sign-in** in the footer (or on the Post-it Intel page), or at `#studio`.
  - Live site: the sign-in screen asks for a username and password (unchanged accounts, `api/create_user.php`).
  - Preview on claude.ai: the same screen, with "Enter the Studio" for the page's owner and editors. It can't hold real passwords; it is for the look only.
  - "Sign out" returns to the tools.
- **Post-it walls tab:** choose the wall from a list at the top, with **+ New wall** beside it. The settings, Share, people, AI and notes panels follow below as before. The list at the bottom is gone.
- **Case files on a phone:** four sections, one at a time: **Notes · Read · Readout · Access** (sticky at the top).
  - Notes show the latest five, with "Show all".
  - "Your read" buttons sit on their own line, full width.
  - The readout is a set of cards that read like the final text. Tap **Edit** on one card to change it; the box grows with the text. Each card saves on its own. This is the same on a computer.
- **One strong last word, in coral:** Next Pattern **Intelligence**, Next Pattern **Intake**, Next Pattern **Canvas**, Post-it **Intel**, Next Pattern **Studio**. Use the `.pk` class for it.

Files changed: `index.html`, `assets/assess.js`, `assets/assess.css`, `assets/cases.js`, `assets/postit.js`, `assets/postit.css`. No database or PHP changes since the intake update above.
