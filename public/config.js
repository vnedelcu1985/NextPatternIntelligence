/* Next Pattern Intelligence configuration.
   api:       PHP API folder in production ('api/'). Empty locally for offline browser preview (LocalStore).
              For local PHP + MySQL testing, temporarily set api: 'api/'.
   publicUrl: the site's public address, used in Post-it join links and QR codes. Empty = current address.
   pollMs:    refresh rate of live views in production (milliseconds). */
(function () {
  var host = typeof location !== 'undefined' ? location.hostname : '';
  var isProd = /(^|\.)nextpatternintelligence\.com$/i.test(host);
  window.NPI_CONFIG = {
    api: isProd ? 'api/' : '',
    publicUrl: isProd ? 'https://www.nextpatternintelligence.com/' : '',
    pollMs: 3000
  };
})();
