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

## Step 3: Set up MySQL & `api/config.php` (for Post-it Intel & Studio)

1. In **Site Tools → Site → MySQL**:
   - **Databases tab:** Create a database.
   - **Users tab:** Create a user (save the password) and click **Add to Database** with **All Privileges**.
   - **phpMyAdmin tab:** Open phpMyAdmin, select your new database, click **Import**, and upload `db/schema.sql`.
2. In **Site Tools → Site → File Manager**:
   - Open `www/nextpatternintelligence.com/public_html/api/`.
   - Copy `config.example.php` to `config.php`.
   - Edit `config.php` with your SiteGround MySQL database name, username, password, and your Google Gemini API key (`gemini_api_key`).
   - *(Note: `api/config.php` is gitignored and excluded from `rsync --delete`, so future GitHub deploys will never overwrite or delete it.)*

---

## Step 4: Create Studio host accounts

Connect via SSH in Site Tools (or your terminal using your SSH key) and run:

```bash
cd ~/www/nextpatternintelligence.com/public_html
php api/create_user.php valentin valentin@nextpatternintel.com "Valentin"
php api/create_user.php oksana oksana@nextpatternintel.com "Oksana"
```

Enter a password of at least 12 characters for each host when prompted.

---

## Step 5: Verify live

1. Visit `https://www.nextpatternintelligence.com/` and check `#home`, `#assess`, `#canvas`, and `#postit`.
2. Visit `https://www.nextpatternintelligence.com/#studio`, sign in with your host account, create a test Post-it wall, and scan its QR code from your phone.
   - `public/config.js` automatically enables `api: 'api/'` and `publicUrl: 'https://www.nextpatternintelligence.com/'` on `nextpatternintelligence.com`, while staying in offline `LocalStore` preview mode locally.
