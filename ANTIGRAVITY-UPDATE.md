# For Antigravity: how to apply this update

This update was written and tested outside Antigravity. Apply it as is: copy files, don't rewrite them.

1. Copy every file from this zip over the repository, keeping the same paths. Overwrite existing files.
2. Do not edit, reformat, rename or "improve" any copied file. Don't run formatters or linters that change files.
3. Do not touch `public/config.js` if it differs from the copy here. Keep the repository's version.
4. Never create or commit `public/api/config.php`.
5. Do not run any SQL. The database change (`db/migrate-2026-12-06.sql`) is applied by hand in phpMyAdmin after the deploy.
6. Commit everything with the message `Update from 2026-12-06 release (layout, sliders, Next Pattern Sticky, moderation, prints, canvas pages, Let's talk)` and push to `main`.
7. Check that the **Deploy to SiteGround** action in GitHub's Actions tab finishes green. If it fails, report the error text; don't change code to fix it.

New files in this update:
- `public/assets/print.js`
- `public/assets/talk.js`
- `public/api/contact.php`
- `public/api/lib/smtp.php`
- `public/api/lib/.htaccess`
- `db/migrate-2026-12-06.sql`
- `CHANGES-2026-12-06.md`
- `ANTIGRAVITY-UPDATE.md`

No files were removed.
