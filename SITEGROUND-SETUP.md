# SiteGround Setup & Auto-Deploy (`www.nextpatternintelligence.com`)

Once Namecheap finishes linking to SiteGround, follow these one-time steps to publish the site and enable automatic deploys on every push to `main`.

---

## Step 1: Confirm DNS & enable HTTPS in SiteGround

1. Open **SiteGround → Websites → `nextpatternintelligence.com` → Site Tools**.
2. Go to **Security → SSL Manager** and issue **Let's Encrypt** (or **Let's Encrypt Wildcard**) for `nextpatternintelligence.com`.
3. Go to **Security → HTTPS Enforce** and turn **HTTPS Enforce** ON.

---

## Step 2: Connect GitHub Actions auto-deploy via SSH

Every push to `main` runs `.github/workflows/deploy-siteground.yml`, which lints `public/api/*.php`, syncs `public/` into SiteGround `public_html/`, preserves `api/config.php` and `.well-known/`, and flushes SiteGround Dynamic Cache.

1. In **Site Tools → Devs → SSH Keys Manager**:
   - Under **Add New → GENERATE**, enter a Key Name (e.g. `github-deploy`), generate or enter a strong password (save it), and click **CREATE**.
   - Under **Manage SSH Keys**, click the three dots (`⋮`) next to `github-deploy` → **Private Key** and copy the entire key (`-----BEGIN ...-----` to `-----END ...-----`).
   - Note **Hostname**, **Username**, and **Port** (`18765`) under **SSH Credentials**.
2. In GitHub (`https://github.com/vnedelcu1985/NextPatternIntelligence`):
   - Go to **Settings → Secrets and variables → Actions → New repository secret**.
   - Add these secrets:
     - `SG_SSH_HOST` = Hostname from SiteGround SSH Credentials
     - `SG_SSH_USER` = Username from SiteGround SSH Credentials
     - `SG_SSH_KEY` = Full Private Key copied above
     - `SG_SSH_PASSPHRASE` = Password you set when creating the key *(omit if you imported a passphrase-less key)*
     - *(Optional)* `SG_REMOTE_PATH` = only needed if your document root is not `www/nextpatternintelligence.com/public_html/`
     - *(Optional)* `SG_SSH_PORT` = only needed if your SSH port is not `18765`
3. Open the **Actions** tab on GitHub → **Deploy to SiteGround** → **Run workflow** to publish `public/` to SiteGround.

---

## Step 3: Set up MySQL & `api/config.php` (for Post-it Intel, the intake and Next Pattern Studio)

**A new, empty database needs one file: `db/schema.sql`.** It contains every table (hosts, Post-it walls, intakes, case files, notes, AI runs, rate limits). Do **not** also import the `migrate-*.sql` files: they are only for a database created before 5 December 2026.

1. In **Site Tools → Site → MySQL**:
   - **Databases tab:** create a database. Note its full name (SiteGround adds a prefix, e.g. `dbabc123_npi`).
   - **Users tab:** create a user (save the password) and click **Add to Database** with **All Privileges**.
   - **phpMyAdmin tab:** open phpMyAdmin, select your new database on the left, click **Import**, choose `db/schema.sql` from your computer, and click **Import** (or **Go**) at the bottom.
   - Check: the left-hand list now shows 11 tables: `case_ai_runs`, `case_files`, `case_notes`, `intakes`, `postit_ai_runs`, `postit_canvases`, `postit_notes`, `postit_positions`, `rate_events`, `studio_login_attempts`, `studio_users`.
2. In **Site Tools → Site → File Manager**:
   - Open `www/nextpatternintelligence.com/public_html/api/` (it appears after the first deploy in Step 2).
   - Copy `config.example.php` to `config.php`.
   - Edit `config.php`:
     - `dsn`: replace `YOUR_DB` with the full database name, e.g. `mysql:host=localhost;dbname=dbabc123_npi;charset=utf8mb4`
     - `user` and `pass`: the MySQL user and password from the Users tab
     - `gemini_api_key`: your Google Gemini API key (from Google AI Studio). Leave it empty to run without AI for now; everything else still works.
   - *(Note: `api/config.php` is gitignored and excluded from `rsync --delete`, so future GitHub deploys never overwrite or delete it. Never commit it.)*

If phpMyAdmin shows an error on import, copy the error text and the line it names; don't run the file a second time on a half-built database.

---

## Step 4: Create Next Pattern Studio host accounts

Connect via SSH in Site Tools (or your terminal using your SSH key) and run:

```bash
cd ~/www/nextpatternintelligence.com/public_html
php api/create_user.php valentin valentin@nextpatternintel.com "Valentin"
php api/create_user.php oksana oksana@nextpatternintel.com "Oksana"
```

Enter a password of at least 12 characters for each host when prompted.

---

## Step 5: Daily clean-up (intakes older than 30 days)

Intakes outside a case file are deleted after 30 days, or anonymised if the person agreed. A daily job does this.

1. In **Site Tools → Devs → Cron Jobs**, create a job:
   - **Command:** `php ~/www/nextpatternintelligence.com/public_html/api/cleanup.php`
     (if SiteGround asks for a full path, use the one File Manager shows for `public_html`, e.g. `/home/customer/www/nextpatternintelligence.com/public_html/api/cleanup.php`)
   - **Interval:** once a day (for example 03:00).
2. The clean-up also runs whenever a host opens the Intakes tab, so nothing is missed if the job fails once.

---

## Step 6: Verify live

1. Visit `https://www.nextpatternintelligence.com/` and check `#home`, `#assess`, `#canvas` and `#postit`.
2. **Intake:** take the quick intake (or "Fill with an example"), then **Get my private link**. Open the link in a private browser window: it should show the results.
3. **Next Pattern Studio:** go to **Host sign-in** in the footer (or `#studio`) and sign in.
   - **Intakes** shows the test intake. Click **Start a case file**, add three notes, and try **Draft with AI** (needs the Gemini key).
   - Edit one readout card, **Publish to client**, and open the client link in a private window.
   - **Post-it walls:** create a test wall, scan its QR code from your phone and post a note.
4. Clean up the tests: delete the test case file and the test wall.
   - `public/config.js` automatically enables `api: 'api/'` and `publicUrl: 'https://www.nextpatternintelligence.com/'` on `nextpatternintelligence.com`, while staying in offline preview mode locally.

### If something doesn't work

| What you see | Usually means |
|---|---|
| A blank page, or "Request failed: 500" | `api/config.php` is missing or has a typo. Check the database name, user and password. |
| "Host sign-in required" after signing in | Cookies blocked, or the site is open on `http://` instead of `https://`. Turn on HTTPS Enforce (Step 1). |
| "AI is not configured on the server" | `gemini_api_key` is empty in `config.php`. |
| "The AI service did not answer" | The Gemini key is wrong, or the model name in `config.php` isn't available to your key. |
| The old version still shows | The cache: wait a minute, or **Site Tools → Speed → Caching → Flush**. |

---

## Working with Antigravity

Antigravity edits the files and pushes to GitHub; GitHub Actions copies them to SiteGround (Step 2). The database and `config.php` live only on SiteGround: Antigravity never sees or changes them.

To update the site from a new zip:

1. In Antigravity, open your clone of `vnedelcu1985/NextPatternIntelligence` (clone it first if needed, and sign in to GitHub when Antigravity asks).
2. Unzip the update and copy its contents over the repository folder. Keep your own `public/config.js` if Antigravity changed it since.
3. Commit and push to `main`. The **Deploy to SiteGround** action runs by itself; watch it in GitHub's **Actions** tab.
4. If the update's CHANGES file mentions a `migrate-*.sql` file, import it once in phpMyAdmin **after** the deploy. (Not needed on a database created from the current `schema.sql`.)
5. Give Antigravity `ANTIGRAVITY-UPDATE.md` from the zip: it tells it to copy the files without changing them.

## Email for the Let's talk form

Create **hello@nextpatternintelligence.com** in **Site Tools → Email** (a forwarder to your usual inbox is enough). The form sends there with PHP mail(). To send through the mailbox itself, add the optional `smtp` block from `config.example.php` to `config.php`.

## Updates since launch: database changes
Each update that changes the database ships a `db/migrate-YYYY-MM-DD.sql`. Run each one once, in order, in phpMyAdmin (SQL tab):
- `migrate-2026-12-06.sql` (done)
- `migrate-2026-12-07.sql`: intake codes, emails and link times, case file owners and team links, markings, the canvas editor, intake counts.

## Emails from the intake (7 December 2026)
The intake sends a thank-you email to the person (when they give an email) and tells the hosts about every finished intake.
Add to `api/config.php`:
- `'notify' => ['valentin@…', 'oksana@…']`: who hears about each finished intake (your real addresses).
- `'site_url' => 'https://www.nextpatternintelligence.com/'`: the address used for links in emails.
- `'smtp' => [...]` as in `config.example.php`, with hello@nextpatternintelligence.com set up as a real mailbox. With SPF and DKIM on (SiteGround → Email → Authentication), emails are far less likely to land in spam.
