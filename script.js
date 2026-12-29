(() => {
  const root = document.documentElement;
  const toggle = document.getElementById('theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function updateTheme(theme) {
    root.dataset.theme = theme;
    toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    themeColor.content = getComputedStyle(root).getPropertyValue('--paper-target').trim();
  }

  updateTheme(root.dataset.theme);
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.classList.add('switching');
    updateTheme(next);
    try { localStorage.setItem('theme', next); } catch {}
    // A second click can reverse the fade, or reduced motion can cancel it.
    const paperFade = () => root.getAnimations?.().find(a => a.transitionProperty === '--paper');
    const fade = paperFade();
    function finish() {
      if (!paperFade()) root.classList.remove('switching');
    }
    if (fade) fade.finished.then(finish, finish);
    else finish();
  });
})();
