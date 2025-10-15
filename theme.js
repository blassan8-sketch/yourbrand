// Theme toggler: adds/removes 'dark-mode' class on <html> to switch styles.
(function(){
  const storageKey = 'yourbrand-theme';
  const htmlEl = document.documentElement;

  function applyTheme(theme){
    if(theme === 'dark'){
      htmlEl.classList.add('dark-mode');
    } else {
      htmlEl.classList.remove('dark-mode');
    }
    updateButtons(theme);
  }

  function updateButtons(theme){
    document.querySelectorAll('[data-theme-btn]').forEach(btn => {
      const t = btn.getAttribute('data-theme-btn');
      if(t === theme){
        btn.classList.add('active');
        btn.setAttribute('aria-pressed','true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed','false');
      }
    });
  }

  function init(){
    const saved = localStorage.getItem(storageKey);
    if(saved){
      applyTheme(saved);
    }

    // Delegate clicks
    document.addEventListener('click', function(e){
      const btn = e.target.closest('[data-theme-btn]');
      if(!btn) return;
      const theme = btn.getAttribute('data-theme-btn');
      localStorage.setItem(storageKey, theme);
      applyTheme(theme);
    });

    // apply initial state to any buttons on DOMContentLoaded
    updateButtons(saved || 'light');
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
