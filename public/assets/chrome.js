/* Next Pattern Intelligence · header, phone menu and opening intro.
   Same behaviour as nextpatternintel.com (assets/js/page-chrome.js + the intro in site.js), without the dark theme. */
(function () {
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var headWrap = document.querySelector('.ab-headwrap');
  var fab = document.querySelector('.np-mfab');
  var fabBtn = document.querySelector('.np-mfab-btn');
  var mback = document.querySelector('.np-mback');
  var mcard = document.querySelector('.np-mcard');

  var menuOpen = false;
  function setMenu(open) {
    menuOpen = !!open;
    if (fabBtn) { fabBtn.setAttribute('aria-expanded', menuOpen ? 'true' : 'false'); fabBtn.setAttribute('aria-label', menuOpen ? 'Close menu' : 'Open menu'); }
    if (fab) fab.setAttribute('data-flip', menuOpen ? '1' : '0');
    if (mback) mback.hidden = !menuOpen;
    if (mcard) mcard.hidden = !menuOpen;
  }
  if (fabBtn) fabBtn.addEventListener('click', function () { setMenu(!menuOpen); });
  if (mback) mback.addEventListener('click', function () { setMenu(false); });
  if (mcard) mcard.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuOpen) setMenu(false); });

  // the site's router calls this to mark the current page in both menus
  window.NPIChrome = {
    setCurrent: function (v) {
      document.querySelectorAll('.ab-tab[data-v], .ab-mtab[data-v], .ab-signin[data-v]').forEach(function (a) {
        if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      setMenu(false);
    }
  };

  var scrolled = false;
  function syncHeader() {
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var nextSc = scrolled ? y > 16 : y > 54;
    if (nextSc !== scrolled) { scrolled = nextSc; if (headWrap) headWrap.setAttribute('data-sc', scrolled ? '1' : '0'); }
    if (fab && window.innerWidth <= 760) {
      var lbl = y > vh * 1.1 && !menuOpen ? '1' : '0';
      if (fab.getAttribute('data-lbl') !== lbl) fab.setAttribute('data-lbl', lbl);
    }
  }
  window.addEventListener('scroll', syncHeader, { passive: true });
  window.addEventListener('resize', syncHeader, { passive: true });
  syncHeader();

  // ---- opening intro: once per visit, skipped when arriving from another page of this site ----
  var intro = document.querySelector('.np-intro');
  function introMode() {
    if (reduce || !intro) return false;
    if (/^#(join|wall|view|r)-/.test(location.hash)) return false;   // people joining a session or opening a private link go straight in
    var seen = false;
    try {
      seen = sessionStorage.getItem('npi2-intro') === '1';
      if (!seen && document.referrer) { var h = new URL(document.referrer, location.href).host; if (h && h === location.host) seen = true; }
      sessionStorage.setItem('npi2-intro', '1');
    } catch (e) {}
    return seen ? false : (window.innerWidth <= 760 ? 'm' : 'd');
  }
  var im = introMode(), introT;
  function introPlace() {
    var lg = document.querySelector('header .npi-logo'); if (!lg) return;
    var r = lg.getBoundingClientRect();
    intro.style.setProperty('--tx', Math.round(r.left + r.width / 2) + 'px');
    intro.style.setProperty('--ty', Math.round(r.top + r.height / 2) + 'px');
    intro.style.setProperty('--tw', Math.round(r.width) + 'px');
  }
  function endIntro() { clearTimeout(introT); if (intro) intro.hidden = true; if (fab) fab.setAttribute('data-intro', 'off'); }
  if (im) {
    intro.setAttribute('data-mode', im); intro.hidden = false;
    if (im === 'm' && fab) fab.setAttribute('data-intro', 'on');
    if (im === 'd') { introPlace(); requestAnimationFrame(introPlace); }
    intro.addEventListener('click', endIntro);
    introT = setTimeout(endIntro, im === 'm' ? 5850 : 5800);
  } else if (intro) intro.hidden = true;
})();
