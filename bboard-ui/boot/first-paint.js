// The page's first moments, before the app's own files arrive (index.html, head). Plain old
// JavaScript with no imports, a few hundred bytes, fetched with the page. It does two things:
//
// 1. Picks the language the same way the app does (src/i18n/index.tsx initialLanguage: a ?lang=
//    link, the language kept on this device, then the browser's list), so the "Loading" word that
//    shows while the app's files come is in that language, not in the English summary that is
//    there for readers without JavaScript. Marks <html> so index.html's styles show it.
// 2. On the three app screens a first-time visitor is sent to (/new, /records, /restore), asks the
//    browser for those screens' files now, with the page, instead of after the first 360 KB has
//    run and found out (the list is written into index.html by vite.config.ts).
//
// It is fetched with the page but never holds up its first paint (async): index.html draws the name
// and a spinner at once, and this adds the word. Nothing here sends anything, reads a record or sets
// a cookie. The Content-Security-Policy allows it as a same-origin script file; it writes no HTML
// (only attributes and <link> elements).
// A test (src/first-paint.test.ts) runs this file against initialLanguage, so the two cannot drift.
(function () {
  var doc = document;
  var root = doc.documentElement;
  try {
    var LANGS = ['en', 'ja', 'es', 'de', 'fr'];
    var lang = '';
    var asked = '';
    try {
      asked = (new URLSearchParams(location.search).get('lang') || '').toLowerCase();
    } catch (e) {}
    if (LANGS.indexOf(asked) >= 0) lang = asked;
    if (!lang) {
      var kept = '';
      try {
        kept = localStorage.getItem('veilcore.lang') || '';
      } catch (e) {}
      if (LANGS.indexOf(kept) >= 0) lang = kept;
    }
    if (!lang) {
      var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
      for (var i = 0; i < list.length && !lang; i++) {
        var base = String(list[i] || '')
          .toLowerCase()
          .split('-')[0];
        if (LANGS.indexOf(base) >= 0) lang = base;
      }
    }
    lang = lang || 'en';
    root.setAttribute('data-boot-lang', lang);
    root.lang = lang;
    preload(lang);
  } catch (e) {
    // Never in the way: without this file the page is as it was.
  }

  // The list of files is a data block just before this script's tag (vite.config.ts).
  function preload(lang) {
    try {
      var el = doc.getElementById('vc-preload');
      var data = el ? JSON.parse(el.textContent || '{}') : {};
      var path = location.pathname.replace(/\/+$/, '') || '/';
      var route = data.routes && data.routes[path];
      var words = data.langs && data.langs[lang];
      var wanted = (route || []).concat(words ? (words.pack || []).concat(route ? words.app || [] : []) : []);
      var seen = {};
      for (var j = 0; j < wanted.length; j++) {
        if (seen[wanted[j]]) continue;
        seen[wanted[j]] = 1;
        var link = doc.createElement('link');
        link.rel = 'modulepreload';
        link.href = '/' + wanted[j];
        doc.head.appendChild(link);
      }
    } catch (e) {
      // Never in the way.
    }
  }
})();
