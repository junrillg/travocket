// Applies the Appearance choice before first paint (the CSP forbids inline scripts, so this
// is a separate file loaded synchronously in <head>). The choice stays on this phone.
// 'system' (default): no data-theme, CSS follows prefers-color-scheme.
// 'light' | 'dark': data-theme pins color-scheme, and both theme-color metas follow.
(function () {
  var KEY = 'travocket-theme';
  var BG = { light: '#f2f9fe', dark: '#0b0f15' }; // --color-bg in each theme

  function apply(choice) {
    var root = document.documentElement;
    var pinned = choice === 'light' || choice === 'dark';
    if (pinned) root.dataset.theme = choice;
    else delete root.dataset.theme;
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var own = /dark/.test(metas[i].media) ? 'dark' : 'light';
      metas[i].content = BG[pinned ? choice : own];
    }
  }

  function get() {
    try {
      var v = localStorage.getItem(KEY);
      return v === 'light' || v === 'dark' ? v : 'system';
    } catch (e) {
      return 'system';
    }
  }

  function set(choice) {
    try {
      if (choice === 'light' || choice === 'dark') localStorage.setItem(KEY, choice);
      else localStorage.removeItem(KEY);
    } catch (e) {
      // Storage refused (private mode): still apply for this session.
    }
    apply(choice);
  }

  window.travocketTheme = { get: get, set: set };
  apply(get());
})();
