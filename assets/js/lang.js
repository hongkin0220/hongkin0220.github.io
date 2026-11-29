/* KO/EN/JA 전환: data-lang="ko|en|ja" 요소를 언어에 맞게 보여 줍니다.
   우선순위: ?lang= → localStorage → 기본 ko
   페이지에 data-langs가 있으면 그 목록만 쓰고, 없으면 ko,en.
   저장된 언어가 이 페이지에 없으면 ko로 되돌립니다. */
(function () {
  var KEY = 'appbee-lang', root = document.documentElement;
  var ALL = { ko: 1, en: 1, ja: 1 };
  function supported() {
    var attr = root.getAttribute('data-langs');
    var s = {};
    if (attr) {
      var parts = attr.split(',');
      for (var i = 0; i < parts.length; i++) {
        var x = parts[i].trim();
        if (ALL[x]) s[x] = true;
      }
    }
    if (!Object.keys(s).length) { s.ko = true; s.en = true; }
    return s;
  }
  function pick() {
    var supp = supported();
    var q = new URLSearchParams(location.search).get('lang');
    if (ALL[q]) {
      try { localStorage.setItem(KEY, q); } catch (e) {}
      if (supp[q]) return q;
    }
    try {
      var stored = localStorage.getItem(KEY);
      if (supp[stored]) return stored;
    } catch (e) {}
    return supp.ko ? 'ko' : Object.keys(supp)[0];
  }
  function apply(lang) {
    var supp = supported();
    if (!supp[lang]) lang = supp.ko ? 'ko' : Object.keys(supp)[0];
    root.lang = lang;
    var t = root.getAttribute('data-title-' + lang);
    if (t) document.title = t;
    var imgs = document.querySelectorAll('img[data-alt-en], img[data-alt-ja], img[data-alt-ko]');
    for (var j = 0; j < imgs.length; j++) {
      var im = imgs[j];
      if (!im.hasAttribute('data-alt-ko')) im.setAttribute('data-alt-ko', im.alt);
      var alt = im.getAttribute('data-alt-' + lang);
      if (alt != null) im.alt = alt;
    }
    var btns = document.querySelectorAll('[data-set-lang]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-set-lang') === lang ? 'true' : 'false');
    }
  }
  apply(pick());
  document.addEventListener('DOMContentLoaded', function () {
    apply(root.lang);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-set-lang]');
      if (!b) return;
      var lang = b.getAttribute('data-set-lang');
      try { localStorage.setItem(KEY, lang); } catch (err) {}
      apply(lang);
    });
  });
})();
