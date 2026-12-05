<?php
// Daily clean-up. Intakes outside a case file: after 30 days, anonymised if the person agreed, otherwise deleted.
// SiteGround: Site Tools > Devs > Cron Jobs, once a day:  php /home/USER/www/nextpatternintelligence.com/public_html/api/cleanup.php
// It also runs whenever a host opens the Intakes tab, so nothing waits long if the cron job is missing.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
cleanup_intakes();
echo "Clean-up done\n";
