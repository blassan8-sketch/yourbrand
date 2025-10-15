// cookie-consent.js
// Simple cookie consent banner for static sites.
// Stores choice in localStorage under 'cookieConsent' and sets a document.cookie for compatibility.
(function(){
    if (window.__cookieConsentLoaded) return;
    window.__cookieConsentLoaded = true;

    const KEY = 'cookieConsent';
    const existing = localStorage.getItem(KEY);
    if (existing) return; // already set

    // Styles
    const style = document.createElement('style');
    style.textContent = `
    /* Darkened cookie consent banner */
    #cookie-consent { position: fixed; left: 20px; right: 20px; bottom: 20px; max-width: 980px; margin: 0 auto; background: #111827; border-radius: 12px; box-shadow: 0 10px 30px rgba(2,6,23,.45); display:flex; gap:16px; align-items:center; padding:16px; z-index:99999; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial; }
    /* Make all primary banner text white */
    #cookie-consent .cc-text { flex:1; color: #ffffff }
    #cookie-consent .cc-text div { color: #ffffff }
    #cookie-consent .cc-actions { display:flex; gap:8px; align-items:center }
    #cookie-consent .cc-btn { padding:8px 12px; border-radius:8px; border:1px solid transparent; cursor:pointer; font-weight:600 }
    #cookie-consent .cc-accept { background:#0ea5e9; color:white }
    #cookie-consent .cc-reject { background:transparent; color:#ffffff; border:1px solid rgba(255,255,255,0.12) }
    #cookie-consent a.cc-link { color:#60a5fa; text-decoration:underline; font-weight:500 }
    @media (max-width:640px){ #cookie-consent{ left:12px; right:12px; padding:12px; flex-direction:column; align-items:flex-start } #cookie-consent .cc-actions{ width:100%; justify-content:flex-end } }
    `;
    document.head.appendChild(style);

    // Markup
    const banner = document.createElement('div');
    banner.id = 'cookie-consent';
    banner.setAttribute('role','dialog');
    banner.setAttribute('aria-live','polite');
    banner.innerHTML = `
        <div class="cc-text">
            <div style="font-weight:700;margin-bottom:6px">We use cookies</div>
            <div style="font-size:14px;color:#ffffff">We use cookies to improve your experience. You can accept or reject optional cookies. You can change your choice later.</div>
        </div>
        <div class="cc-actions">
            <a href="#" class="cc-link" id="cc-learn">Learn more</a>
            <button class="cc-btn cc-reject" id="cc-reject">Reject</button>
            <button class="cc-btn cc-accept" id="cc-accept">Accept</button>
        </div>
    `;
    document.body.appendChild(banner);

    const acceptBtn = document.getElementById('cc-accept');
    const rejectBtn = document.getElementById('cc-reject');
    const learn = document.getElementById('cc-learn');

    function setChoice(val) {
        try { localStorage.setItem(KEY, val); } catch(e){}
        // set a compatibility cookie for 1 year
        const days = 365; const d = new Date(); d.setTime(d.getTime() + (days*24*60*60*1000));
        document.cookie = `cookieConsent=${val};expires=${d.toUTCString()};path=/`;

        // hide banner
        banner.style.display = 'none';

        // optional: fire events for app code
        window.dispatchEvent(new CustomEvent('cookie-consent-changed', { detail: { choice: val } }));
    }

    acceptBtn.addEventListener('click', function(e){ e.preventDefault(); setChoice('accepted'); });
    rejectBtn.addEventListener('click', function(e){ e.preventDefault(); setChoice('rejected'); });
    learn.addEventListener('click', function(e){ e.preventDefault();
        // show a small details modal (quick inline)
        showDetails();
    });

    function showDetails(){
        const modal = document.createElement('div');
        modal.style.position = 'fixed'; modal.style.left='0'; modal.style.top='0'; modal.style.right='0'; modal.style.bottom='0'; modal.style.background='rgba(2,6,23,0.6)'; modal.style.display='flex'; modal.style.alignItems='center'; modal.style.justifyContent='center'; modal.style.zIndex='100000';
        modal.innerHTML = `
            <div style="max-width:720px;background:white;border-radius:12px;padding:20px;box-shadow:0 20px 40px rgba(2,6,23,0.2)">
                <h3 style="margin-top:0;margin-bottom:8px;color:#0f172a">Cookie settings</h3>
                <p style="color:#475569">This site uses essential cookies to make the site work. Optional cookies may be used for analytics and features. Accepting optional cookies enables a better experience.</p>
                <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
                    <button id="cc-details-cancel" style="padding:8px 12px;border-radius:8px;border:1px solid #e6eef8;background:white">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('cc-details-cancel').focus();
        document.getElementById('cc-details-cancel').addEventListener('click', ()=>modal.remove());
        modal.addEventListener('click', (e)=>{ if (e.target===modal) modal.remove(); });
    }

    // Focus accept button for keyboard users
    acceptBtn.focus();

    // If user had already set via cookie (older browsers), hide
    const cookieMatch = document.cookie.match(/(?:^|; )cookieConsent=([^;]+)/);
    if (cookieMatch && cookieMatch[1]) {
        try { localStorage.setItem(KEY, cookieMatch[1]); } catch(e){}
        banner.style.display = 'none';
    }
})();
