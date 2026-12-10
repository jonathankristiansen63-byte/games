// Tax Games portal: the top bar, the sidebar, game cards, the home and category pages (index.html)
// and the game page with its loading screen (game.html). Games come from js/catalog.js, ad ids from js/config.js.
(function () {
  'use strict';
  const C = window.TaxCatalog;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAGE = document.body.dataset.page || 'home';
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('tax.' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tax.' + k, JSON.stringify(v)); } catch (e) {} },
  };
  const svg = (p, cls) => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}><path d="${p}"/></svg>`;
  const I = {
    burger: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    search: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.090-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    recent: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
    fresh: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
    hot: 'M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.630-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z',
    all: 'M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z',
    trophy: 'M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5.01 5.01 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5.01 5.01 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z',
    friends: 'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
    doc: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
    play: 'M8 5v14l11-7z',
    full: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
    sound: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
    mute: 'M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z',
    link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
    like: 'M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z',
    left: 'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',
    right: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    reload: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.990 5.990 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
    mp: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  };
  const catIcon = (c) => svg(c.icon);
  const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="txg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#43f5a0"/><stop offset="1" stop-color="#0ea85b"/></linearGradient></defs><path d="M7 3h18a2 2 0 0 1 2 2v24l-3.67-2.2L19.67 29 16 26.8 12.33 29 8.67 26.8 5 29V5a2 2 0 0 1 2-2z" fill="url(#txg)"/><path d="M5 5a2 2 0 0 1 2-2h18a2 2 0 0 1 2 2v3H5z" fill="#fff" opacity=".18"/><path d="M10 9h12v3.5h-4.1V22h-3.8v-9.5H10z" fill="#06210f"/></svg>`;
  const WORD = '<span class="tx-word">TAX <b>GAMES</b></span>';

  // ---------- small helpers ----------
  const recent = () => store.get('recent', []).map((id) => C.GAMES.find((g) => g.id === id)).filter(Boolean); // listed games only
  const pushRecent = (id) => store.set('recent', [id].concat(store.get('recent', []).filter((x) => x !== id)).slice(0, 12));
  const inCat = (cat) => C.GAMES.filter((g) => g.cats.includes(cat));
  const hotFirst = (list) => list.slice().sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || a.order - b.order);
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
  const toast = (html, ms) => { if (window.Net && Net.toast) Net.toast(html, null, ms); };
  const gameUrl = (g) => 'game.html?id=' + encodeURIComponent(g.id);

  function badges(g) {
    let h = '';
    if (g.hot) h += '<span class="tx-badge hot">HOT</span>';
    if (g.isNew) h += '<span class="tx-badge new">NEW</span>';
    if (g.mp) h += `<span class="tx-badge mp" title="Play online with friends">${svg(I.mp)}ONLINE</span>`;
    return h ? `<div class="tx-badges">${h}</div>` : '';
  }
  function card(g, big) {
    const info = big ? `<div class="big-info"><h3>${esc(g.title)}</h3><p>${esc(g.desc || '')}</p><span class="tx-play">${svg(I.play)}PLAY NOW</span></div>` : '';
    return `<a class="tx-card" href="${gameUrl(g)}" style="--c:${esc(g.color || '#2a3040')}" data-id="${esc(g.id)}"><div class="tx-thumb"><div class="fb">${esc(g.title)}</div><img src="${esc(big ? g.wide : g.thumb)}" alt="${esc(g.title)}" loading="lazy" draggable="false">${badges(g)}<div class="tx-cap">${esc(g.title)}</div>${info}</div></a>`;
  }
  // a thumbnail that fails to load leaves the coloured title card behind it
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.tx-thumb')) t.remove(); }, true);

  // ---------- ads: hidden until js/config.js has an AdSense client + slot id ----------
  const AD = Object.assign({ client: '', banner: '', box: '', loading: '', h5preroll: false }, window.TAX_ADS || {});
  let adsLoaded = false;
  function loadAdsScript() {
    if (adsLoaded || !AD.client) return;
    adsLoaded = true;
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    if (document.querySelector('script[src*="adsbygoogle.js"]')) return; // already in the page head (AdSense site check)
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(AD.client);
    if (AD.h5preroll) s.setAttribute('data-ad-frequency-hint', '120s');
    document.head.appendChild(s);
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
  }
  const Ads = {
    mount(el, kind) {
      if (!el || !AD.client || !AD[kind]) return false;
      loadAdsScript();
      const fixed = kind === 'box' || kind === 'loading';
      el.classList.add('on');
      el.innerHTML = `<ins class="adsbygoogle" style="display:${fixed ? 'inline-block;width:300px;height:250px' : 'block'}" data-ad-client="${esc(AD.client)}" data-ad-slot="${esc(AD[kind])}"${fixed ? '' : ' data-ad-format="horizontal" data-full-width-responsive="true"'}></ins>`;
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
      return true;
    },
    // Google H5 Games Ads preroll (only once the site is approved for it); calls done either way
    preroll(done) {
      if (!AD.client || !AD.h5preroll) { done(); return; }
      loadAdsScript();
      let called = false; const fin = () => { if (!called) { called = true; done(); } };
      try { window.adBreak({ type: 'preroll', adBreakDone: fin }); } catch (e) { fin(); }
      setTimeout(fin, 8000);
    },
  };

  // counts this page view for the admin page: which page, a first visit or not, the site they came
  // from and phone or computer. No names, nothing personal.
  function countVisit() {
    if (!window.Api) return;
    let first = false, ref = '';
    try { first = !localStorage.getItem('tax.seen'); localStorage.setItem('tax.seen', '1'); } catch (e) { /* private mode */ }
    try { const r = document.referrer && new URL(document.referrer).hostname; if (r && r !== location.hostname) ref = r; } catch (e) { /* no referrer */ }
    const game = PAGE === 'game' ? new URLSearchParams(location.search).get('id') || '' : '';
    Api.post('hit', { page: PAGE, game, first, ref, m: matchMedia('(pointer: coarse)').matches }).catch(() => {});
  }

  // show the player's panic key in every <kbd class="panic-key"> (docs.js)
  const keys = () => { if (window.DocsDisguise && DocsDisguise.showKeys) DocsDisguise.showKeys(); };

  // ---------- shell: top bar + sidebar ----------
  let game = null;
  function shell() {
    const root = document.createElement('div');
    root.className = 'tx' + (store.get('mini', PAGE === 'game') ? ' mini' : '');
    root.id = 'tx';
    const nav = (href, icon, label, key, n) => `<a class="tx-nav" href="${href}" data-nav="${key}" title="${esc(label)}">${icon}<span>${esc(label)}</span>${n != null ? `<span class="n">${n}</span>` : ''}</a>`;
    const cats = C.CATS.filter((c) => inCat(c.id).length).map((c) => nav('index.html#/c/' + c.id, catIcon(c), c.name, 'c/' + c.id, inCat(c.id).length)).join('');
    root.innerHTML = `
      <header class="tx-top">
        <button class="tx-burger" id="txBurger" title="Menu">${svg(I.burger)}</button>
        <a class="tx-logo" href="index.html" title="Tax Games home">${LOGO}${WORD}</a>
        <form class="tx-search" id="txSearch" role="search">${svg(I.search)}<input id="txQ" type="search" placeholder="Search games" autocomplete="off" spellcheck="false" data-nopanic></form>
        <div class="tx-right">
          <button class="tx-ibtn tx-online" id="txOnline" title="Players online now" hidden><i class="live-dot"></i><b>0</b> online</button>
          <button class="tx-ibtn icon" id="txFriends" title="Friends" hidden>${svg(I.friends)}</button>
          <button class="tx-ibtn icon" id="txBoards" title="Leaderboards" hidden>${svg(I.trophy)}</button>
          <button class="tx-ibtn icon" id="txPanic" title="Hide the screen behind a doc (or press the panic key)">${svg(I.doc)}</button>
          <button class="pl-chip" id="txPlayer" title="Level, coins and frame shop" hidden></button>
          <button class="pf-chip" id="txProfile" title="Your profile" hidden></button>
          <button class="tx-login" id="txLogin" hidden>Log in</button>
        </div>
      </header>
      <aside class="tx-side" id="txSide">
        ${nav('index.html#/', svg(I.home), 'Home', 'home')}
        ${nav('index.html#/recent', svg(I.recent), 'Recently played', 'recent')}
        ${nav('index.html#/new', svg(I.fresh), 'New', 'new')}
        ${nav('index.html#/hot', svg(I.hot), 'Popular', 'hot')}
        ${nav('index.html#/all', svg(I.all), 'All games', 'all', C.GAMES.length)}
        <div class="tx-sep"></div>
        ${cats}
        <div class="tx-sep"></div>
        <button class="tx-nav" id="txSideBoards" title="Leaderboards">${svg(I.trophy)}<span>Leaderboards</span></button>
        <div class="tx-side-foot">Press <kbd class="panic-key">O</kbd> any time to hide the screen behind a doc. Press it again to come back.</div>
      </aside>
      <main class="tx-main" id="txMain"></main>`;
    document.body.prepend(root);

    $('txBurger').addEventListener('click', () => {
      if (innerWidth <= 860) { root.classList.toggle('open'); return; }
      root.classList.toggle('mini'); store.set('mini', root.classList.contains('mini'));
    });
    root.addEventListener('click', (e) => { if (e.target.closest('.tx-nav') && innerWidth <= 860) root.classList.remove('open'); });
    $('txSearch').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('txQ').value.trim();
      if (PAGE === 'home') location.hash = q ? '#/search/' + encodeURIComponent(q) : '#/';
      else location.href = 'index.html#/search/' + encodeURIComponent(q);
    });
    if (PAGE === 'home') $('txQ').addEventListener('input', () => { const q = $('txQ').value.trim(); history.replaceState(null, '', q ? '#/search/' + encodeURIComponent(q) : '#/'); route(); });
    $('txPanic').addEventListener('click', () => window.DocsDisguise && DocsDisguise.show());
    const boards = () => window.Scores && Scores.open(game && Scores.BOARDS[game.id] ? game.id : undefined);
    $('txSideBoards').addEventListener('click', boards);
    if (window.Scores) { $('txBoards').hidden = false; $('txBoards').addEventListener('click', boards); } else $('txSideBoards').hidden = true;
    if (window.Net && Net.openFriends) { $('txFriends').hidden = false; $('txFriends').addEventListener('click', () => Net.openFriends()); }

    // player chip + avatar
    const me = () => {
      if (window.Player) { $('txPlayer').hidden = false; $('txPlayer').innerHTML = Player.chipHTML(); }
      if (window.Profile) { $('txProfile').hidden = false; $('txProfile').innerHTML = Profile.avatar(); $('txProfile').title = Profile.name ? Profile.name + (window.Player && Player.user ? ' · @' + Player.user : ' (guest)') : 'Your profile'; }
      // guests get a log in button
      $('txLogin').hidden = !(window.Player && Player.auth && !Player.user);
    };
    me();
    if (window.Player) { Player.onChange(me); $('txPlayer').addEventListener('click', () => Player.open('shop')); }
    if (window.Profile) Profile.onChange(me);
    $('txProfile').addEventListener('click', () => (window.Player ? Player.open('me') : window.Profile && Profile.ask()));
    $('txLogin').addEventListener('click', () => Player.auth('login'));

    // players online (heartbeat in net.js, or one look at the API on the game page)
    const online = (n) => { if (n == null || !(window.Api && Api.on)) return; $('txOnline').hidden = false; $('txOnline').querySelector('b').textContent = n; const s = $('txMpSub'); if (s) s.textContent = n + ' online now'; };
    if (window.Net && Net.on) { Net.on('online', online); $('txOnline').addEventListener('click', () => Net.openFriends()); }
    else if (window.Api) Api.ready.then((ok) => ok && Api.get('online').then((r) => online(r.online)).catch(() => {}));
    return root;
  }
  function setNav(key) { document.querySelectorAll('.tx-nav[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === key)); }

  // ---------- home + category pages (index.html) ----------
  function rowHTML(title, list, opts) {
    if (!list.length) return '';
    opts = opts || {};
    const arrows = list.length > 4 ? `<button class="arr" data-scroll="-1" title="Back">${svg(I.left)}</button><button class="arr" data-scroll="1" title="More">${svg(I.right)}</button>` : '';
    return `<section><div class="tx-h"><h2>${esc(title)}</h2>${opts.sub ? `<span class="sub">${opts.sub}</span>` : ''}${opts.more ? `<a class="more" href="${opts.more}">View all</a>` : ''}${arrows}</div><div class="tx-row">${list.map((g) => card(g)).join('')}</div></section>`;
  }
  const gridPage = (head, list, empty) => head + (list.length ? `<div class="tx-grid">${list.map((g) => card(g)).join('')}</div>` : `<div class="tx-empty">${empty}</div>`);
  const catHead = (icon, title, text) => `<div class="tx-cathead"><div class="ic">${icon}</div><div><h1>${esc(title)}</h1><p>${text}</p></div></div>`;
  const CAT_TEXT = {
    multiplayer: 'Add friends by username, start a party and play together, or hit Quick Play to join anyone online.',
    racing: 'Karts, traffic, sleds and bikes. Beat your best lap and climb the leaderboards.',
    sports: 'Skiing, skating, golf and hockey with tricks, combos and scores to beat.',
    action: 'Fast reflexes and lots of things flying through the air.',
    board: 'Classic board games against the computer or a friend online.',
    puzzle: 'Think first, then move. Easy to learn, hard to put down.',
    arcade: 'Short runs, high scores, one more try.',
    winter: 'Snow, ice and cold air. Our winter collection.',
    casual: 'Relaxed games you can play in a few minutes.',
  };

  function home() {
    const main = $('txMain');
    if (!C.GAMES.length) { main.innerHTML = '<div class="tx-empty"><b>New games are on the way</b>Check back soon.</div>'; return; }
    const feat = hotFirst(C.GAMES).slice(0, 5);
    const rows = [
      rowHTML('Continue playing', recent(), { more: '#/recent' }),
      '<div class="tx-ad banner" id="adHome"></div>',
      rowHTML('Multiplayer games', hotFirst(inCat('multiplayer')), { more: '#/c/multiplayer', sub: '<span id="txMpSub"></span>' }),
    ];
    for (const c of ['board', 'puzzle', 'racing', 'sports', 'winter', 'arcade', 'action', 'casual']) {
      const list = hotFirst(inCat(c)), cat = C.CATS.find((x) => x.id === c);
      if (cat && list.length >= 2) rows.push(rowHTML(cat.name + ' games', list, { more: '#/c/' + c }));
    }
    main.innerHTML = `<div class="tx-feat">${feat.map((g, i) => card(g, i === 0)).join('')}</div>${rows.join('')}<section id="txFeedSec" hidden><div class="tx-h"><h2>Fresh records</h2><span class="sub">New high scores from everyone on Tax Games</span></div><div class="tx-feed" id="txFeed"></div></section>`;
    Ads.mount($('adHome'), 'banner');
    if (window.Net && Net.onlineCount && window.Api && Api.on && $('txMpSub')) $('txMpSub').textContent = Net.onlineCount + ' online now';
    if (window.Api) {
      Api.ready.then(async (ok) => {
        if (!ok) return;
        try {
          const f = await Api.get('feed');
          const el = $('txFeed'), feed = (f.feed || []).filter((r) => C.GAMES.some((g) => g.id === r.game)); if (!el || !feed.length) return;
          el.innerHTML = feed.slice(0, 8).map((r) => {
            const g = C.get(r.game), b = window.Scores && Scores.board(r.game, r.mode), fmt = b && Scores.FMT[b.fmt];
            return `<a class="tx-feed-item" href="${g ? gameUrl(g) : '#'}">${window.Profile ? Profile.avatar(r.name, 'sm') : ''}<span class="t"><b>${esc(r.name)}</b> ${r.rank === 1 ? 'took #1' : 'scored'} <em>${esc(fmt ? fmt(r.value) : r.value)}</em> in ${esc(g ? g.title : r.game)}${b ? ' · ' + esc(b.name) : ''}</span><span class="ago">${ago(r.t)}</span></a>`;
          }).join('');
          $('txFeedSec').hidden = false;
        } catch (e) { /* no feed */ }
      });
    }
  }
  function route() {
    const main = $('txMain');
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [kind, ...rest] = h.split('/');
    const arg = rest.join('/');
    if (kind !== 'search' && document.activeElement !== $('txQ')) $('txQ').value = '';
    let title = 'Tax Games - Free online games';
    if (kind === 'c' && C.CATS.some((c) => c.id === arg)) {
      const c = C.CATS.find((x) => x.id === arg);
      setNav('c/' + arg);
      main.innerHTML = gridPage(catHead(catIcon(c), c.name + ' games', CAT_TEXT[c.id] || ''), hotFirst(inCat(c.id)), '<b>Nothing here yet</b>New games are on the way.');
      title = c.name + ' games - Tax Games';
    } else if (kind === 'recent') {
      setNav('recent');
      main.innerHTML = gridPage(catHead(svg(I.recent), 'Recently played', 'The games you played last on this computer.'), recent(), '<b>No games played yet</b>Pick one from the home page and it shows up here.');
      title = 'Recently played - Tax Games';
    } else if (kind === 'new') {
      setNav('new');
      main.innerHTML = gridPage(catHead(svg(I.fresh), 'New games', 'The latest games on Tax Games.'), C.GAMES.filter((g) => g.isNew).concat(C.GAMES.filter((g) => !g.isNew).reverse()), '');
      title = 'New games - Tax Games';
    } else if (kind === 'hot') {
      setNav('hot');
      main.innerHTML = gridPage(catHead(svg(I.hot), 'Popular games', 'What everyone is playing right now.'), hotFirst(C.GAMES), '');
      title = 'Popular games - Tax Games';
    } else if (kind === 'all') {
      setNav('all');
      main.innerHTML = gridPage(catHead(svg(I.all), 'All games', C.GAMES.length + ' games, all free, nothing to download.'), C.GAMES.slice().sort((a, b) => a.title.localeCompare(b.title)), '');
      title = 'All games - Tax Games';
    } else if (kind === 'search') {
      setNav('');
      const q = arg.toLowerCase().trim();
      if (document.activeElement !== $('txQ')) $('txQ').value = arg;
      const words = q.split(/\s+/).filter(Boolean);
      const hay = (g) => (g.title + ' ' + g.cats.join(' ') + ' ' + (g.desc || '')).toLowerCase();
      const list = C.GAMES.filter((g) => words.every((w) => hay(g).includes(w))).sort((a, b) => (b.title.toLowerCase().includes(q) ? 1 : 0) - (a.title.toLowerCase().includes(q) ? 1 : 0));
      main.innerHTML = gridPage(`<div class="tx-h"><h2>${list.length ? 'Results for' : 'No results for'} “${esc(arg)}”</h2><span class="sub">${list.length} game${list.length === 1 ? '' : 's'}</span></div>`, list, '<b>No games match that</b>Try another word, like racing, winter or golf.');
      title = 'Search - Tax Games';
    } else {
      setNav('home');
      home();
    }
    document.title = title;
    if (kind !== 'search') main.scrollTop = 0;
  }
  // row arrows
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-scroll]'); if (!b) return;
    const row = b.closest('section').querySelector('.tx-row');
    row.scrollBy({ left: Math.sign(+b.dataset.scroll) * row.clientWidth * 0.85, behavior: 'smooth' });
  });

  // ---------- game page (game.html?id=...) ----------
  const TIPS = [
    'Press <kbd class="panic-key">O</kbd> to hide the game behind a doc. Press it again to come back.',
    'Send friends your code from the friends menu and play together.',
    'Every game you finish gives XP and coins. Spend coins on avatar frames.',
    'Beat your best to climb the leaderboard.',
    'Quick Play drops you into a game with anyone who is online.',
    'Press <kbd>Esc</kbd> in a game to pause.',
  ];
  function gamePage() {
    const q = new URLSearchParams(location.search);
    game = C.get(q.get('id'));
    // a GameDistribution game that isn't allowed on this site would only show their "not available here" page
    if (!game || (game.gd && C.gdBlocked(game.id))) { location.replace('index.html'); return; }
    pushRecent(game.id);
    document.title = game.title + ' - Play free on Tax Games';
    const join = (q.get('join') || '').replace(/[^A-Za-z0-9-]/g, '');
    const src = game.embed || (game.src + (join ? '?join=' + encodeURIComponent(join) : ''));
    const shared = (g) => g.cats.filter((c) => game.cats.includes(c)).length;
    const more = hotFirst(C.GAMES.filter((g) => g !== game)).sort((a, b) => shared(b) - shared(a)).slice(0, 8);
    const hasBoard = !!(window.Scores && Scores.BOARDS[game.id]);
    const liked = !!store.get('likes', {})[game.id];
    $('txMain').innerHTML = `
      <div class="gp">
        <div class="gp-col">
          <div class="gp-frame" id="gpFrame">
            <div class="ld" id="ld"><div class="ld-bg" style="background-image:url('${esc(game.wide)}')"></div>
              <div class="ld-in" id="ldIn">
                <div class="ld-logo">${LOGO}${WORD}</div>
                <div class="ld-bar"><i id="ldBar"></i></div>
                <div class="ld-pct" id="ldPct">LOADING 0%</div>
                <div class="ld-tip" id="ldTip">${TIPS[0]}</div>
                <div class="tx-ad box" id="adLoading"></div>
              </div>
            </div>
          </div>
          <div class="gp-bar">
            <img src="${esc(game.thumb)}" alt="">
            <div class="ttl"><h1>${esc(game.title)}</h1><div class="by">${game.cats.filter((c) => c !== 'multiplayer').slice(0, 2).map((c) => (C.CATS.find((k) => k.id === c) || { name: c }).name).join(' · ')}${game.mp ? ' · online multiplayer' : ''}</div></div>
            <div class="sp"></div>
            <button class="tx-ibtn${liked ? ' liked' : ''}" id="gpLike" title="I like this game">${svg(I.like)}<span>${liked ? 'Liked' : 'Like'}</span></button>
            ${hasBoard ? `<button class="tx-ibtn icon" id="gpBoards" title="Leaderboards">${svg(I.trophy)}</button>` : ''}
            ${game.gd ? '' : `<button class="tx-ibtn icon" id="gpMute" title="Mute">${svg(I.sound)}</button>`}
            <button class="tx-ibtn icon" id="gpReload" title="Restart the game">${svg(I.reload)}</button>
            <button class="tx-ibtn icon" id="gpLink" title="Copy link">${svg(I.link)}</button>
            <button class="tx-ibtn icon" id="gpFull" title="Fullscreen">${svg(I.full)}</button>
          </div>
          <div class="tx-ad banner" id="adGame"></div>
          <div class="gp-info">
            <div class="gp-card"><h2>About ${esc(game.title)}</h2><p>${esc(game.desc || '')}</p>
              <div class="gp-tags">${game.cats.map((c) => C.CATS.find((x) => x.id === c)).filter(Boolean).map((c) => `<a href="index.html#/c/${c.id}">${esc(c.name)}</a>`).join('')}</div></div>
            <div class="gp-card"><h2>Controls</h2><ul class="gp-ctl">${(game.controls || ['Follow the instructions in the game']).map((c) => `<li>${c}</li>`).join('')}</ul></div>
          </div>
          ${hasBoard ? '<div class="gp-card gp-lb" style="margin-top:16px"><h2>Leaderboard</h2><div class="lb-modes" id="gpModes"></div><div class="lb-list" id="gpList"></div></div>' : ''}
        </div>
        <aside class="gp-rail"><div class="tx-ad box" id="adBox"></div><h2>More games</h2><div class="tx-grid">${more.map((g) => card(g)).join('')}</div></aside>
      </div>`;
    Ads.mount($('adGame'), 'banner');
    Ads.mount($('adBox'), 'box');
    Ads.mount($('adLoading'), 'loading');

    // the game itself
    const frame = $('gpFrame');
    const ifr = document.createElement('iframe');
    ifr.title = game.title;
    ifr.allow = 'fullscreen; autoplay; gamepad; clipboard-write';
    ifr.setAttribute('allowfullscreen', '');
    frame.appendChild(ifr);

    // loading screen: the bar follows the frame's load, then a big PLAY button (the click also unlocks sound)
    let pct = 0, loaded = false, done = false, tip = 0;
    const t0 = performance.now(), bar = $('ldBar'), pctEl = $('ldPct');
    const tipT = setInterval(() => { const el = $('ldTip'); if (!el) return; tip = (tip + 1) % TIPS.length; el.style.opacity = 0; setTimeout(() => { el.innerHTML = TIPS[tip]; keys(); el.style.opacity = 1; }, 300); }, 3200);
    const tick = () => {
      const target = loaded ? 100 : 92;
      pct = Math.min(target, pct + (target - pct) * (loaded ? 0.12 : 0.025) + (loaded ? 0.6 : 0));
      bar.style.width = pct.toFixed(1) + '%';
      pctEl.textContent = 'LOADING ' + Math.floor(pct) + '%';
      if (loaded && pct >= 99.5 && performance.now() - t0 > 1400) { done = true; bar.style.width = '100%'; pctEl.textContent = 'READY'; setTimeout(() => (game.gd ? (clearInterval(tipT), start()) : Ads.preroll(showPlay)), 250); return; } // GameDistribution games have their own play screen (and ad), so ours fades straight into it
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    ifr.addEventListener('load', () => { loaded = true; });
    ifr.src = src;
    // GameDistribution and ported games have no Tax Games scripts inside, so the page pays for the time
    // played: 10 coins and 15 XP a minute while the game is on screen (our own games pay when a round ends)
    let paid = false;
    function playTime() {
      if (paid || !window.Player || (game.src && game.src.startsWith('play/'))) return;
      paid = true;
      Player.wake();
      let mins = 0;
      setInterval(() => {
        if (document.hidden || !document.hasFocus() || (window.DocsDisguise && DocsDisguise.visible)) return;
        mins++;
        Player.award({ xp: 15, coins: 10, game: mins === 1 ? game.id : undefined }); // counts as one game played
        if (mins % 5 === 0) Player.toast(`<span class="lvl-toast"><b>${mins} MINUTES PLAYED</b> +${mins * 10} coins so far</span>`, 4000);
      }, 60000);
    }
    function showPlay() {
      clearInterval(tipT);
      $('ldIn').innerHTML = `<div class="ld-card" style="--c:${esc(game.color || '#222')};background-image:url('${esc(game.thumb)}')"></div><h2 class="ld-title">${esc(game.title)}</h2><button class="tx-play" id="ldPlay">${svg(I.play)}PLAY NOW</button><div class="ld-small">Press <kbd class="panic-key">O</kbd> any time to hide the game</div>`;
      keys();
      $('ldPlay').addEventListener('click', start);
      $('ldPlay').focus();
    }
    function start() {
      playTime();
      $('ld').classList.add('out');
      setTimeout(() => { const l = $('ld'); if (l) l.remove(); }, 400);
      ifr.focus();
      try { ifr.contentWindow.focus(); } catch (e) {}
    }

    // bar buttons
    $('gpFull').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (frame.requestFullscreen) frame.requestFullscreen().then(() => ifr.focus()).catch(() => {});
    });
    $('gpReload').addEventListener('click', () => { ifr.src = src; ifr.focus(); });
    // mute: our games and the ports have TaxSound inside (kit.js, port.js); a GameDistribution game is
    // on another site, so the page can't reach its sound and shows no button
    const snd = () => { try { return ifr.contentWindow.TaxSound || null; } catch (e) { return null; } };
    const showMute = () => {
      const b = $('gpMute'), s = snd(); if (!b) return;
      const m = s ? s.muted : false;
      b.innerHTML = svg(m ? I.mute : I.sound); b.classList.toggle('off', m);
      b.title = m ? 'Unmute (sound is off)' : 'Mute';
    };
    if ($('gpMute')) {
      $('gpMute').addEventListener('click', () => {
        const s = snd(); if (!s) return;
        s.set(!s.muted); showMute(); ifr.focus();
        toast(`<span>${s.muted ? 'Sound off' : 'Sound on'}</span>`, 1500);
      });
      ifr.addEventListener('load', showMute);
      // M inside one of our games changes it too
      addEventListener('storage', (e) => { if (e.key === 'peakrush.sound' || e.key === 'tax.mute') showMute(); });
      showMute();
    }
    $('gpLink').addEventListener('click', async () => {
      const url = location.origin + location.pathname + '?id=' + encodeURIComponent(game.id);
      try { await navigator.clipboard.writeText(url); toast('<span>Link copied. Send it to a friend!</span>', 2500); } catch (e) { prompt('Copy this link:', url); }
    });
    $('gpLike').addEventListener('click', () => {
      const l = store.get('likes', {}); l[game.id] = !l[game.id]; store.set('likes', l);
      $('gpLike').classList.toggle('liked', l[game.id]); $('gpLike').querySelector('span').textContent = l[game.id] ? 'Liked' : 'Like';
    });
    if (hasBoard) {
      $('gpBoards').addEventListener('click', () => Scores.open(game.id));
      let mode = Scores.BOARDS[game.id].boards[0].mode;
      const draw = async () => {
        $('gpModes').innerHTML = Scores.BOARDS[game.id].boards.map((b) => `<button data-m="${b.mode}" class="${b.mode === mode ? 'on' : ''}">${esc(b.name)}</button>`).join('');
        const m = mode, res = await Scores.top(game.id, m);
        if (m === mode) $('gpList').innerHTML = Scores.tableHTML(game.id, m, res, 10);
      };
      $('gpModes').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; draw(); } });
      draw();
      // a finished run writes the local board from inside the frame: refresh after it
      addEventListener('storage', (e) => { if (e.key === 'friminutt.boards') setTimeout(draw, 900); });
    }

    // panic key: the game in the frame asks this page to show the doc over everything, and hears when it shows/hides
    if (window.DocsDisguise) {
      DocsDisguise.onChange((vis) => {
        try { const w = ifr.contentWindow; if (w && w.DocsDisguise && w.DocsDisguise.external) w.DocsDisguise.external(vis); } catch (e) {}
        if (!vis) setTimeout(() => ifr.focus(), 0);
      });
    }
  }
  window.TAX_HOST = true;

  // ---------- start ----------
  document.body.classList.add('tx-body');
  window.Tax = { card, Ads, store, LOGO };
  const boot = () => {
    shell();
    if (PAGE === 'game') gamePage();
    else { addEventListener('hashchange', route); route(); }
    keys();
    countVisit();
    if (PAGE === 'home' && window.Player && window.Profile) { const go = () => Player.daily(); if (Profile.name) setTimeout(go, 700); else Profile.onChange(function once() { go(); }); }
    // the first visit, once they have a name: which key is the panic button?
    if (window.Player && Player.askKey && window.Profile) {
      const ask = () => { if (Profile.name) setTimeout(() => Player.askKey(), 600); };
      ask(); Profile.onChange(ask);
    }
  };
  // first visit: wait (up to 2.5 s) to hear which GameDistribution games this site may show (catalog.js)
  if (C.pending) Promise.race([C.ready, new Promise((ok) => setTimeout(ok, 2500))]).then(boot);
  else boot();
})();
