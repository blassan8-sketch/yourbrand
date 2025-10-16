// ai-chat.js
// Simple floating AI Chat widget for static sites.
// - Stores history in localStorage under 'aiChatHistory'
// - Provides a mock AI response by default
// - Instructions included to wire a real API (OpenAI or other) via fetch

(function(){
    // Avoid double-injection
    if (window.__aiChatLoaded) return;
    window.__aiChatLoaded = true;

    const style = document.createElement('style');
    style.innerHTML = `
    .ai-chat-btn {position:fixed;right:20px;bottom:20px;background:#0ea5e9;color:white;border-radius:9999px;width:56px;height:56px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 25px rgba(2,6,23,0.2);cursor:pointer;z-index:99999}
    .ai-chat-panel {position:fixed;right:20px;bottom:90px;width:360px;max-width:calc(100% - 40px);background:white;border-radius:12px;box-shadow:0 10px 30px rgba(2,6,23,0.15);z-index:99999;display:flex;flex-direction:column;overflow:hidden}
    .ai-chat-header {padding:12px 16px;background:#f8fafc;border-bottom:1px solid #e6eef8;display:flex;align-items:center;justify-content:space-between}
    .ai-chat-body {padding:12px;display:flex;flex-direction:column;gap:8px;max-height:300px;overflow:auto;background:#ffffff}
    .ai-chat-input {display:flex;border-top:1px solid #eef2ff;padding:8px}
    .ai-message {padding:8px 12px;border-radius:12px;max-width:80%}
    .ai-message.user {align-self:flex-end;background:#0ea5e9;color:white}
    .ai-message.bot {align-self:flex-start;background:#f3f4f6;color:#111827;border:1px solid #e6eef8}
    .ai-small {font-size:12px;color:#6b7280}

    /* Dark mode styles for the widget (matches site dark-mode) */
    .dark-mode .ai-chat-panel { background:#0b0b0b !important; color: #e5e7eb !important; box-shadow: 0 10px 30px rgba(0,0,0,0.6) !important }
    .dark-mode .ai-chat-header { background:#111827 !important; border-bottom-color: #1f2937 !important; }
    .dark-mode .ai-chat-body { background: #0b0b0b !important; }
    .dark-mode .ai-chat-input { border-top-color: #1f2937 !important; }
    .dark-mode .ai-chat-input input { background: #0b1116 !important; color: #e5e7eb !important; border-color: #24303a !important }
    .dark-mode .ai-message.bot { background:#111827 !important; color: #e5e7eb !important; border-color: #1f2937 !important }
    .dark-mode .ai-message.user { background:#374151 !important; color: #e5e7eb !important }
    .dark-mode .ai-chat-btn { box-shadow:0 10px 25px rgba(0,0,0,0.6) }
    `;
    document.head.appendChild(style);

    function createWidget(){
        const btn = document.createElement('button');
        btn.className = 'ai-chat-btn';
        btn.title = 'Open AI chat';
        btn.setAttribute('aria-label','Open AI chat');
        btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
        document.body.appendChild(btn);

        const panel = document.createElement('div');
        panel.className = 'ai-chat-panel';
        panel.style.display = 'none';
        panel.innerHTML = `
            <div class="ai-chat-header">
                <div style="display:flex;align-items:center;gap:10px">
                    <strong>AI Assistant</strong>
                    <span class="ai-small">Chat</span>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                    <div style="display:flex;gap:6px;align-items:center">
                        <button data-theme-btn="light" title="Light mode" class="ai-small" aria-pressed="false">Light</button>
                        <button data-theme-btn="dark" title="Dark mode" class="ai-small" aria-pressed="false">Dark</button>
                    </div>
                    <button id="ai-clear" class="ai-small">Clear</button>
                    <button id="ai-close" aria-label="Close chat" class="ai-small">✕</button>
                </div>
            </div>
            <div class="ai-chat-body" id="ai-body"></div>
            <div class="ai-chat-input">
                <input id="ai-input" placeholder="Ask me about your project, e.g. 'I need a website'" style="flex:1;padding:8px;border-radius:8px;border:1px solid #e6eef8;outline:none" />
                <button id="ai-send" style="margin-left:8px;background:#0ea5e9;color:white;padding:8px 10px;border-radius:8px;border:none">Send</button>
            </div>
        `;
        document.body.appendChild(panel);

        // Keyboard: open with Ctrl+K
        document.addEventListener('keydown', (e)=>{
            if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k'){
                e.preventDefault(); toggle();
            }
        });

        btn.addEventListener('click', toggle);
        document.getElementById('ai-close').addEventListener('click', toggle);
        document.getElementById('ai-clear').addEventListener('click', ()=>{
            localStorage.removeItem('aiChatHistory');
            renderMessages([]);
        });

        const input = document.getElementById('ai-input');
        const send = document.getElementById('ai-send');
        send.addEventListener('click', submitMessage);
        input.addEventListener('keydown', (e)=>{ if (e.key==='Enter') submitMessage(); });

        // Pages config
        const PAGES = [
            {label:'Home', href:'index.html'},
            {label:'About', href:'about.html'},
            {label:'Services', href:'services.html'},
            {label:'Contact', href:'contact.html'}
        ];

        // Preload headings (h1-h4) and title/description for each configured page.
        // Stored in pageHeadings[href] = {title, desc, headings: [..], href}
        const pageHeadings = {};
        (async function preloadPages(){
            for (const p of PAGES){
                try{
                    const res = await fetch(p.href, {cache:'no-store'});
                    if (!res.ok){ pageHeadings[p.href] = {title:p.label, desc:'', headings:[], href:p.href}; continue; }
                    const txt = await res.text();
                    const doc = new DOMParser().parseFromString(txt, 'text/html');
                    const title = doc.querySelector('title')?.textContent?.trim() || p.label;
                    const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
                    const headings = [];
                    ['h1','h2','h3','h4'].forEach(tag=>{
                        doc.querySelectorAll(tag).forEach(h=>{ const t = (h.textContent||'').trim(); if (t) headings.push({tag, text:t}); });
                    });
                    pageHeadings[p.href] = {title, desc, headings, href:p.href};
                }catch(e){
                    // fallback on failure
                    pageHeadings[p.href] = {title:p.label, desc:'', headings:[], href:p.href};
                }
            }
        })();

        // Load history
        const history = JSON.parse(localStorage.getItem('aiChatHistory')||'[]');
        // If history empty, show initial menu
        if (history.length===0){
            const welcome = createBotMenuMessage('Welcome! I can help you browse this site. Where would you like to go?', getMainMenuButtons());
            history.push(welcome);
            localStorage.setItem('aiChatHistory', JSON.stringify(history));
        }
        renderMessages(history);

        function toggle(){
            if (panel.style.display==='none'){
                panel.style.display='flex';
                input.focus();
            } else {
                panel.style.display='none';
            }
        }

        function renderMessages(list){
            const body = document.getElementById('ai-body');
            body.innerHTML='';
            list.forEach(item=>{
                const container = document.createElement('div');
                container.className = item.role==='user' ? 'ai-message user' : 'ai-message bot';

                // message text
                const text = document.createElement('div');
                text.textContent = item.content || '';
                container.appendChild(text);

                // render preview block if present
                if (item.preview){
                    const pv = document.createElement('div');
                    pv.style.display='flex';
                    pv.style.gap='8px';
                    pv.style.alignItems='flex-start';

                    if (item.preview.image){
                        const img = document.createElement('img');
                        img.src = item.preview.image;
                        img.alt = item.preview.title || 'preview';
                        img.style.width='64px';
                        img.style.height='64px';
                        img.style.objectFit='cover';
                        img.style.borderRadius='6px';
                        pv.appendChild(img);
                    }

                    const meta = document.createElement('div');
                    const t = document.createElement('div');
                    t.style.fontWeight='600';
                    t.style.marginBottom='6px';
                    t.textContent = item.preview.title || '';
                    meta.appendChild(t);
                    const d = document.createElement('div');
                    d.style.fontSize='13px';
                    d.style.color='#374151';
                    d.style.marginBottom='6px';
                    d.textContent = item.preview.desc || '';
                    meta.appendChild(d);
                    const u = document.createElement('a');
                    u.href = item.preview.url || '#';
                    u.textContent = item.preview.url || '';
                    u.style.fontSize='12px';
                    u.style.color='#0ea5e9';
                    u.target = '_self';
                    meta.appendChild(u);

                    pv.appendChild(meta);
                    container.appendChild(pv);
                }

                // render quick-reply buttons if present
                if (item.buttons && Array.isArray(item.buttons)){
                    const btnWrap = document.createElement('div');
                    btnWrap.style.display='flex';
                    btnWrap.style.flexWrap='wrap';
                    btnWrap.style.gap='6px';
                    btnWrap.style.marginTop='8px';
                    item.buttons.forEach(b=>{
                        const btn = document.createElement('button');
                        btn.textContent = b.label;
                        btn.className = 'ai-small';
                        btn.style.padding='6px 8px';
                        btn.style.borderRadius='8px';
                        btn.style.border='1px solid #e6eef8';
                        btn.style.background='#f8fafc';
                        btn.style.cursor='pointer';
                        btn.addEventListener('click', ()=> handleButtonClick(b));
                        btnWrap.appendChild(btn);
                    });
                    container.appendChild(btnWrap);
                }

                body.appendChild(container);
            });
            body.scrollTop = body.scrollHeight;
        }

        function createBotMenuMessage(text, buttons){
            return {role:'bot', content:text, ts:Date.now(), buttons: buttons};
        }

        function getMainMenuButtons(){
            // map configured pages to open buttons
            const list = PAGES.map(p=>({type:'open', label:p.label, href:p.href}));
            list.push({type:'action', label:'Show all pages', action:'list-pages'});
            return list;
        }

        function getAllPagesButtons(){
            const list = PAGES.map(p=>({type:'open', label:p.label, href:p.href}));
            list.push({type:'action', label:'Back to menu', action:'main-menu'});
            return list;
        }

        function submitMessage(){
            const text = input.value.trim();
            if (!text) return;
            const history = JSON.parse(localStorage.getItem('aiChatHistory')||'[]');
            history.push({role:'user',content:text,ts:Date.now()});
            localStorage.setItem('aiChatHistory', JSON.stringify(history));
            renderMessages(history);
            input.value='';

            // Mock AI reply
            const body = document.getElementById('ai-body');
            const typing = document.createElement('div');
            typing.className='ai-message bot';
            typing.textContent='AI is typing...';
            body.appendChild(typing);
            body.scrollTop = body.scrollHeight;

            // You can replace the mock below with a real API call.
            // Example (pseudo):
            // fetch('/api/ai-chat', {method:'POST', body: JSON.stringify({prompt:text})})
            //   .then(r=>r.json()).then(data=>{showReply(data.reply)})

            setTimeout(async ()=>{
                typing.remove();
                // For message texts that match our menu triggers, show menu
                const lower = text.toLowerCase();
                // Check if the user typed a heading that appears on any configured page (match headings h1-h4)
                const matches = [];
                const q = text.toLowerCase();
                for (const href in pageHeadings){
                    const meta = pageHeadings[href];
                    if (!meta) continue;
                    const found = (meta.headings||[]).find(h=> h.text && h.text.toLowerCase().includes(q));
                    if (found){
                        matches.push({href: meta.href, title: meta.title, heading: found.text});
                    }
                }
                if (matches.length > 0){
                    // Create a bot message listing matching pages with quick link buttons
                    const buttons = matches.map(m=>({type:'link', label: m.title + (m.heading?(' — '+m.heading):''), href: m.href}));
                    buttons.push({type:'action', label:'Back to menu', action:'main-menu'});
                    history.push(createBotMenuMessage('I found these pages that contain that heading:', buttons));
                    localStorage.setItem('aiChatHistory', JSON.stringify(history));
                    renderMessages(history);
                    return; // we've answered the user's heading query
                }
                if (lower.includes('menu') || lower.includes('pages') || lower.includes('browse') || lower.includes('site map') || lower.includes('sitemap') || lower.includes('nav') || lower.includes('navigation')){
                    const menu = createBotMenuMessage('Choose a page to open:', getAllPagesButtons());
                    history.push(menu);
                } else if (lower.includes('about') || lower.includes('our story') || lower.includes('story') || lower.includes('about us') || lower.includes('our mission') || lower.includes('our vision') || lower.includes('mission') || lower.includes('vision')){
                    // show preview for about page
                    const preview = await fetchPagePreview('about.html');
                    history.push(preview);
                } else if (lower.includes('home') || lower==='index' || lower.includes('home page')){
                    const preview = await fetchPagePreview('index.html');
                    history.push(preview);
                } else if (lower.includes('services')){
                    const preview = await fetchPagePreview('services.html');
                    history.push(preview);
                } else if (lower.includes('contact')){
                    const preview = await fetchPagePreview('contact.html');
                    history.push(preview);
                } else if (lower.includes('address') || lower.includes('contact info') || lower.includes('message') || lower.includes('feedback') || lower.includes('office address') || lower.includes('office') || lower.includes('phone') || lower.includes('email') || lower.includes('hours')|| lower.includes('location')){
                    // Show absolute contact URL and a Contact Us button
                    const contactHref = new URL('contact.html', window.location.href).href;
                    const contactBtn = {type:'link', label:'Contact Us', href:'contact.html'};
                    history.push(createBotMenuMessage('Contact page: ' + contactHref, [contactBtn, {type:'action',label:'Back to menu',action:'main-menu'}]));
                } else if (lower.includes('popup') || lower.includes('popups') || lower.includes('get started')){
                    // only show the Get Started popup option (no fetch)
                    const popupButton = {type:'modal', label:'Get Started', href:'#getstarted-modal'};
                    history.push(createBotMenuMessage('Open the Get Started popup:', [popupButton, {type:'action',label:'Back to menu',action:'main-menu'}]));
                } else if (lower.includes('form') || lower.includes('forms') || lower.includes('contact form') || lower.includes('get started form')){
                    // Show form-related quick replies:
                    // - Contact Us Form: navigates to contact page
                    // - Get Started Form: opens existing in-page modal with id 'getstarted-modal' (no network fetch)
                        const contactHref = new URL('contact.html', window.location.href).href;
                        const contactBtn = {type:'link', label:'Contact Us Form', href: contactHref};
                    const getStartedBtn = {type:'modal', label:'Get Started Form', href:'#getstarted-modal'};
                    history.push(createBotMenuMessage('Which form would you like to open?', [contactBtn, getStartedBtn, {type:'action',label:'Back to menu',action:'main-menu'}]));
                } else {
                    // Don't echo user's input back. Provide a neutral acknowledgement.
                    history.push({role:'bot',content:"Thanks — I've noted that. Type 'menu' to browse site pages or ask another question.",ts:Date.now()});
                }
                localStorage.setItem('aiChatHistory', JSON.stringify(history));
                renderMessages(history);
            }, 1000 + Math.random()*900);
        }

        // Handle structured button clicks from bot messages
        function handleButtonClick(button){
            const history = JSON.parse(localStorage.getItem('aiChatHistory')||'[]');
            // push a user-like entry to indicate the selection
            if (button.type === 'open' && button.href){
                history.push({role:'user',content:`Open ${button.label}`,ts:Date.now()});
                // show loading placeholder
                const placeholder = {role:'bot',content:`Fetching preview for ${button.label}...`,ts:Date.now(), temp:true};
                history.push(placeholder);
                localStorage.setItem('aiChatHistory', JSON.stringify(history));
                renderMessages(history);
                // fetch preview and replace placeholder
                fetchPagePreview(button.href).then(preview=>{
                    // read latest history, remove temp placeholders, append preview
                    let latest = JSON.parse(localStorage.getItem('aiChatHistory')||'[]');
                    latest = latest.filter(h=>!h.temp);
                    latest.push(preview);
                    localStorage.setItem('aiChatHistory', JSON.stringify(latest));
                    renderMessages(latest);
                }).catch(err=>{
                    let latest = JSON.parse(localStorage.getItem('aiChatHistory')||'[]');
                    latest = latest.filter(h=>!h.temp);
                    latest.push(createBotMenuMessage(`Could not fetch preview for ${button.label}. Open directly:`, [{type:'link',label:`Open ${button.label}`,href:button.href},{type:'action',label:'Back to menu',action:'main-menu'}]));
                    localStorage.setItem('aiChatHistory', JSON.stringify(latest));
                    renderMessages(latest);
                });
                return;
            }
            if (button.type === 'link' && button.href){
                history.push({role:'user',content:`Go to ${button.label}`,ts:Date.now()});
                localStorage.setItem('aiChatHistory', JSON.stringify(history));
                renderMessages(history);
                window.open(button.href, '_self');
                return;
            }
            // open existing modal element in-page (no fetch)
            if (button.type === 'modal' && button.href){
                history.push({role:'user',content:`Open ${button.label}`,ts:Date.now()});
                localStorage.setItem('aiChatHistory', JSON.stringify(history));
                renderMessages(history);
                // determine fragment id (support '#id' or 'page.html#id')
                const href = button.href || '';
                const frag = href.startsWith('#') ? href.slice(1) : (href.split('#')[1] || 'getstarted-modal');
                const idCandidates = [frag, 'getstarted-modal'];
                let found = null;
                for (const id of idCandidates){
                    if (!id) continue;
                    const el = document.getElementById(id);
                    if (el){ found = el; break; }
                }
                if (found){
                    // If using Tailwind utility 'hidden', remove it and add 'flex' to center; otherwise set display
                    try{
                        found.classList.remove('hidden');
                        found.classList.add('flex');
                    }catch(e){
                        found.style.display = 'flex';
                    }
                    found.setAttribute('aria-hidden','false');
                    // if it's a dialog element, call showModal
                    if (typeof found.showModal === 'function'){
                        try{ found.showModal(); } catch(e){}
                    }
                    return;
                }
                // fallback: show helpful chat message
                history.push(createBotMenuMessage(`Could not find the Get Started popup on this page. Open directly:`, [{type:'link',label:`Open ${button.label}`,href:button.href},{type:'action',label:'Back to menu',action:'main-menu'}]));
                localStorage.setItem('aiChatHistory', JSON.stringify(history));
                renderMessages(history);
                return;
            }
            if (button.type === 'action'){
                if (button.action === 'list-pages'){
                    history.push(createBotMenuMessage('Here are all pages:', getAllPagesButtons()));
                } else if (button.action === 'main-menu' || button.action === 'back'){
                    history.push(createBotMenuMessage('Main menu:', getMainMenuButtons()));
                }
                localStorage.setItem('aiChatHistory', JSON.stringify(history));
                renderMessages(history);
                return;
            }
            // default fallback: echo selection
            history.push({role:'user',content:button.label||'Selected',ts:Date.now()});
            history.push({role:'bot',content:`You selected: ${button.label||'option'}`,ts:Date.now()});
            localStorage.setItem('aiChatHistory', JSON.stringify(history));
            renderMessages(history);
        }

        // Fetch a page and return a bot message with a short preview and open link
        async function fetchPagePreview(href){
            const absolute = new URL(href, window.location.href).href;
            try{
                const res = await fetch(href, {cache:'no-store'});
                if (!res.ok) throw new Error('Fetch failed');
                const text = await res.text();
                const parser = new DOMParser();
                const doc = parser.parseFromString(text, 'text/html');
                // try meta description
                let desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
                if (!desc){
                    // fallback to first paragraph text
                    const p = doc.querySelector('p');
                    if (p) desc = p.textContent.trim().slice(0,220);
                }
                // try title
                const title = doc.querySelector('title')?.textContent || href;
                // try open graph image
                const image = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null;
                return {role:'bot', preview:{title:title, desc:desc||'(No summary available)', url:absolute, image:image}, ts:Date.now(), buttons:[{type:'link',label:`Open ${title}`,href:absolute},{type:'action',label:'Back to menu',action:'main-menu'}]};
            }catch(e){
                // likely CORS or file://; return a simple link message
                return createBotMenuMessage(`Could not fetch preview for ${href}. You can open it directly:`, [{type:'link',label:`Open ${href}`,href:absolute},{type:'action',label:'Back to menu',action:'main-menu'}]);
            }
        }
    }

    // Initialize after DOM ready
    if (document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', createWidget);
    } else {
        createWidget();
    }
})();
