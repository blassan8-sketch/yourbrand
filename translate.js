// translate.js
// Initializes Google Translate element and provides a small API to switch languages
(function () {
  // Called by Google's translate script
  window.googleTranslateElementInit = function () {
    try {
      new google.translate.TranslateElement({
        pageLanguage: 'en',
        autoDisplay: false,
        includedLanguages: 'en,ar'
      }, 'google_translate_element');
    } catch (e) {
      console.warn('Google Translate init failed', e);
    }
  };

  // Try to change language using the injected select (.goog-te-combo)
  function setComboLanguage(lang) {
    const combo = document.querySelector('.goog-te-combo');
    if (combo) {
      combo.value = lang;
      combo.dispatchEvent(new Event('change'));
      return true;
    }
    return false;
  }

  // Fallback: attempt to click language link inside iframe
  function clickIframeLang(lang) {
    const iframe = document.querySelector('iframe.goog-te-menu-frame');
    if (!iframe) return false;
    try {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      // look for anchor with lang attribute or href fragment
      let el = doc.querySelector("a[lang='" + lang + "']");
      if (!el) {
        el = Array.from(doc.querySelectorAll('a')).find(a => a.href && a.href.indexOf('#' + lang) !== -1);
      }
      if (el) {
        el.click();
        return true;
      }
    } catch (e) {
      // cross-origin may block access
    }
    return false;
  }

  function translateTo(lang) {
    if (!lang || lang === 'en') {
      // reset to original English by setting to English
      // setComboLanguage('en') should work
    }
    if (setComboLanguage(lang)) return true;
    if (clickIframeLang(lang)) return true;

    return false;
  }

  // Set page direction and lang attribute immediately when user chooses Arabic
  function setPageDirection(lang) {
    try {
      if (lang === 'ar') {
        document.documentElement.lang = 'ar';
        document.documentElement.dir = 'rtl';
        document.body.classList.add('rtl');
      } else {
        document.documentElement.lang = 'en';
        document.documentElement.dir = 'ltr';
        document.body.classList.remove('rtl');
      }
    } catch (e) {
      // ignore
    }
  }

  // Bind simple language buttons with data-lang attribute
  function bindLangButtons() {
    // buttons
    document.querySelectorAll('[data-lang]').forEach(el => {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        const lang = this.getAttribute('data-lang');
        try { localStorage.setItem('site_lang', lang); } catch (e) {}
        // apply direction immediately so UI flips while translation loads
        setPageDirection(lang);
        // set google translate cookie for persistence (format: /source/target)
        try { document.cookie = 'googtrans=/en/' + lang + ';path=/;'; } catch (e) {}
        applyLangWithRetries(lang);
        // reload so google translate reads the cookie and applies translation
        setTimeout(() => { window.location.reload(); }, 80);
      });
    });

    // select#site-lang (dropdown)
    const sel = document.getElementById('site-lang');
    const selMobile = document.getElementById('site-lang-mobile');
    function handleSelectChange(lang) {
      try { localStorage.setItem('site_lang', lang); } catch (e) {}
      setPageDirection(lang);
      // set googtrans cookie so Google Translate respects selection on reload
      try { document.cookie = 'googtrans=/en/' + lang + ';path=/;'; } catch (e) {}
      applyLangWithRetries(lang);
      // reload so the cookie is applied by Google Translate
      setTimeout(() => { window.location.reload(); }, 80);
    }
    if (sel) sel.addEventListener('change', function () { handleSelectChange(this.value); });
    if (selMobile) selMobile.addEventListener('change', function () { handleSelectChange(this.value); });
  }

  function applyLangWithRetries(lang) {
    if (!translateTo(lang)) {
      let attempts = 0;
      const t = setInterval(() => {
        attempts++;
        if (translateTo(lang) || attempts > 10) clearInterval(t);
      }, 600);
    }
  }

  // Apply saved language on load
  function applySavedLanguage() {
    let saved;
    try { saved = localStorage.getItem('site_lang'); } catch (e) { saved = null; }
    if (saved && saved !== 'en') {
      // set select value if present
      const sel = document.getElementById('site-lang');
      if (sel) sel.value = saved;
      // set page direction immediately
      setPageDirection(saved);
      // attempt translation immediately and with retries
      applyLangWithRetries(saved);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindLangButtons();
    applySavedLanguage();
  });

  // Public API
  window.YourBrandTranslate = {
    translateTo
  };
})();
