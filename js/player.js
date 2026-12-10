// Friminutt player progress: XP and levels, coins, a daily bonus, avatar frames from the shop,
// game saves for the grind games, and accounts (username + name + password, kept in Redis) so all of it follows you anywhere.
(function () {
  'use strict';
  const KEY = 'friminutt.player', SKEY = 'friminutt.session';
  // the Tax Games game page only shows your level; the game in its frame does the account syncing
  let PASSIVE = !!window.TAX_PASSIVE;
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const day = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // avatar frames: cosmetic, shown on leaderboards, friends lists and name tags
  const FRAMES = [
    { id: '', name: 'Plain', price: 0, lvl: 0 },
    { id: 'ice', name: 'Ice', price: 150, lvl: 1 },
    { id: 'leaf', name: 'Leaf', price: 250, lvl: 2 },
    { id: 'flame', name: 'Flame', price: 450, lvl: 4 },
    { id: 'gold', name: 'Gold', price: 900, lvl: 6 },
    { id: 'neon', name: 'Neon', price: 1500, lvl: 9 },
    { id: 'galaxy', name: 'Galaxy', price: 2800, lvl: 13 },
    { id: 'crown', name: 'Crown', price: 6000, lvl: 20 },
  ];
  const BLANK = () => ({ xp: 0, coins: 0, badge: '', owned: [], daily: { last: '', streak: 0 }, saves: {}, plays: {}, t: 0 });

  let d = Object.assign(BLANK(), load(KEY, {}));
  // logged in: { token, username }
  let sess = load(SKEY, null);
  if (sess && !(sess.token && sess.username)) sess = null;
  const listeners = [];
  // XP needed to go from level L to L+1
  const need = (L) => 60 + 35 * L + 4 * L * L;
  function prog() {
    let L = 1, x = d.xp;
    while (x >= need(L)) { x -= need(L); L++; }
    return { lvl: L, into: x, need: need(L), pct: x / need(L) };
  }
  let lvlNow = prog().lvl;
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

  function changed() {
    d.t = Date.now();
    if (window.Profile && Profile.name) d.name = Profile.name;
    put(KEY, d);
    emit();
    queueSave();
  }

  // ---------- toasts ----------
  function toast(html, ms) {
    if (window.Net && Net.toast) return Net.toast(html, null, ms);
    let tray = document.querySelector('.nt-tray');
    if (!tray) { tray = document.createElement('div'); tray.className = 'nt-tray'; document.body.appendChild(tray); }
    const t = document.createElement('div'); t.className = 'nt-toast'; t.innerHTML = `<div class="nt-msg">${html}</div>`;
    tray.appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, ms || 4000);
  }

  const P = {
    FRAMES, synced: 0,
    get xp() { return d.xp; }, get coins() { return d.coins; }, get badge() { return d.badge; },
    get level() { return prog().lvl; },
    progress: prog,
    get user() { return sess ? sess.username : null; },
    get token() { return sess ? sess.token : null; },
    onChange(f) { listeners.push(f); },
    toast,
    // give XP / coins. Returns { xp, coins, lvl, ups }
    award(o) {
      const xp = Math.max(0, Math.round(o.xp || 0)), coins = Math.max(0, Math.round(o.coins || 0));
      d.xp += xp; d.coins += coins;
      if (o.game) d.plays[o.game] = (d.plays[o.game] || 0) + 1;
      const p = prog(), ups = p.lvl - lvlNow;
      if (ups > 0) {
        lvlNow = p.lvl;
        const bonus = 40 * p.lvl; d.coins += bonus;
        setTimeout(() => toast(`<span class="lvl-toast"><b>LEVEL ${p.lvl}!</b> +${fmt(bonus)} bonus coins</span>`, 5000), 300);
      }
      changed();
      return { xp, coins, lvl: p.lvl, ups };
    },
    spend(n) { n = Math.round(n); if (n <= 0 || d.coins < n) return false; d.coins -= n; changed(); return true; },
    // game saves (clicker, fishing...): kept in this browser and in the account
    gameSave(id) { const s = d.saves[id]; return s ? s.d : null; },
    setGameSave(id, data) { d.saves[id] = { t: Date.now(), d: data }; changed(); },
    setBadge(id) { if (id && !d.owned.includes(id)) return false; d.badge = id; changed(); return true; },
    buy(id) {
      const f = FRAMES.find((x) => x.id === id);
      if (!f || !f.id || d.owned.includes(id) || prog().lvl < f.lvl || d.coins < f.price) return false;
      d.coins -= f.price; d.owned.push(id); d.badge = id; changed(); return true;
    },
    // small top-bar widget: level ring + coins
    chipHTML() {
      const p = prog();
      return `<span class="pl-lvl" style="--p:${(p.pct * 100).toFixed(1)}%" title="${fmt(p.into)} / ${fmt(p.need)} XP to level ${p.lvl + 1}"><b>${p.lvl}</b></span><span class="pl-coins"><i class="coin"></i>${fmt(d.coins)}</span>`;
    },
    // once a day: coins for coming back, more for a streak
    daily() {
      const t = day(Date.now());
      if (d.daily.last === t) return null;
      const streak = d.daily.last === day(Date.now() - 864e5) ? d.daily.streak + 1 : 1;
      const coins = 60 + 30 * Math.min(streak - 1, 6);
      d.daily = { last: t, streak }; d.coins += coins; changed();
      setTimeout(() => toast(`<span class="lvl-toast"><b>DAILY BONUS · DAY ${streak}</b> +${coins} coins. ${streak > 1 ? 'Keep the streak going!' : 'Come back tomorrow for more.'}</span>`, 6000), 900);
      return { coins, streak };
    },
  };

  // ---------- account ----------
  let saveT = 0, saving = false;
  function queueSave() { if (!sess || PASSIVE) return; clearTimeout(saveT); saveT = setTimeout(save, 2500); }
  const dropSession = () => { sess = null; put(SKEY, null); emit(); };
  async function save() {
    if (!sess || !window.Api || saving) return;
    saving = true;
    try { await Api.post('account/save', { token: sess.token, data: snapshot(), name: (window.Profile && Profile.name) || '', lvl: prog().lvl }); P.synced = Date.now(); } catch (e) { if (e.status === 401) dropSession(); }
    saving = false;
  }
  const snapshot = () => Object.assign({}, d, { name: (window.Profile && Profile.name) || d.name || '', pic: window.Profile ? Profile.pic : '', friends: load('friminutt.friends', []) });
  // the account's picture comes with it
  const takePic = (data) => { if (window.Profile && data && typeof data.pic === 'string') Profile.setPic(data.pic); };
  // full = just logged in on this computer: keep the best of both
  function mergeIn(r, full) {
    if (!r || typeof r !== 'object') return;
    if (!full && (r.t || 0) <= (d.t || 0)) return;
    const keep = d;
    d = Object.assign(BLANK(), r);
    delete d.code; delete d.friends;
    if (full) {
      d.xp = Math.max(d.xp, keep.xp); d.coins = Math.max(d.coins, keep.coins);
      d.owned = Array.from(new Set([].concat(d.owned || [], keep.owned || [])));
      for (const k in keep.saves) if (!d.saves[k] || (keep.saves[k].t || 0) > (d.saves[k].t || 0)) d.saves[k] = keep.saves[k];
    }
    lvlNow = prog().lvl;
    put(KEY, d);
    emit();
  }
  // a fresh login or signup: remember it, take the account's name and friends
  function begin(r, full) {
    sess = { token: r.token, username: r.username }; put(SKEY, sess);
    mergeIn(r.data, full);
    put('friminutt.friends', r.data && Array.isArray(r.data.friends) ? r.data.friends : []);
    takePic(r.data);
    if (window.Profile && r.name) Profile.set(r.name);
    d.t = Date.now(); put(KEY, d);
  }
  P.ready = (async () => {
    if (PASSIVE || !sess || !window.Api || !(await Api.ready)) return false;
    try {
      const r = await Api.post('auth/me', { token: sess.token });
      mergeIn(r.data, false);
      if ((r.t || 0) > (d.t || 0) - 1) takePic(r.data);
      if (window.Profile && r.name && r.name !== Profile.name) Profile.set(r.name);
      P.synced = Date.now();
      emit();
      return true;
    } catch (e) { if (e.status === 401) dropSession(); return false; }
  })();
  const needApi = async () => { if (!window.Api || !(await Api.ready)) throw new Error('Can\'t reach Tax Games right now. Check your internet and try again.'); };
  P.signup = async (username, name, password) => {
    await needApi();
    const r = await Api.post('auth/signup', { username, name, password, data: Object.assign(snapshot(), { name, friends: [] }) });
    begin(r, false);
    return r;
  };
  P.login = async (username, password) => {
    await needApi();
    const r = await Api.post('auth/login', { username, password });
    begin(r, true);
    await save();
    return r;
  };
  // log out: this computer goes back to a blank guest, so the next person doesn't get your progress
  P.logout = async () => {
    if (sess && window.Api) { await save(); Api.post('auth/logout', { token: sess.token }).catch(() => {}); }
    sess = null;
    ['friminutt.session', 'friminutt.player', 'friminutt.name', 'friminutt.friends', 'friminutt.boards'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
  };
  // another tab, or the game frame on the game page, changed progress: pick it up so nobody saves an old copy
  addEventListener('storage', (e) => {
    if (e.key === KEY) { const v = load(KEY, null); if (v && (v.t || 0) >= (d.t || 0)) { d = Object.assign(BLANK(), v); lvlNow = prog().lvl; emit(); } }
    else if (e.key === SKEY) { sess = load(SKEY, null); emit(); }
  });
  addEventListener('pagehide', () => { if (!PASSIVE && sess && window.Api && Api.on) Api.beacon('account/save', { token: sess.token, data: snapshot(), name: (window.Profile && Profile.name) || '', lvl: prog().lvl }); });
  if (window.Profile) Profile.onChange(() => changed());

  // the game page normally leaves saving to the game in its frame; a GameDistribution or ported game has
  // no Tax Games scripts inside, so the page itself keeps the account up to date while it runs
  P.wake = () => { if (!PASSIVE) return; PASSIVE = false; if (sess) queueSave(); };

  // ---------- first visit: pick your panic button ----------
  const ASKED = 'tax.keyAsked';
  P.askKey = (force) => {
    const D = window.DocsDisguise;
    if (!D || !D.setKey || document.getElementById('pkModal')) return;
    if (!force) { try { if (localStorage.getItem(ASKED)) return; } catch (e) { return; } }
    if (document.querySelector('.pf-modal')) return; // another window is open: ask next time
    const m = document.createElement('div');
    m.id = 'pkModal'; m.className = 'pf-modal';
    m.innerHTML = `<div class="au-card pk-card" role="dialog" aria-label="Panic button">
      <h2>Pick your panic button</h2>
      <p class="au-sub">Press it any time and the screen turns into a school doc. Press it again to go back to your game.</p>
      <kbd class="pk-key" id="pkKey">${esc(D.keyName)}</kbd>
      <p class="pk-hint" id="pkHint">Press any key to change it</p>
      <button class="btn-play au-go" id="pkGo">USE ${esc(D.keyName)}</button>
      <small class="pk-note">You can change it later in Profile → Settings.</small></div>`;
    document.body.appendChild(m);
    const key = m.querySelector('#pkKey'), hint = m.querySelector('#pkHint'), go = m.querySelector('#pkGo');
    const onKey = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      e.preventDefault(); e.stopPropagation();
      if (D.setKey(e.key)) {
        key.textContent = D.keyName; go.textContent = 'USE ' + D.keyName;
        hint.textContent = 'Nice. Press another key to change it again'; hint.className = 'pk-hint good';
        key.classList.remove('pop'); void key.offsetWidth; key.classList.add('pop');
      } else { hint.textContent = "That one's used to play games. Pick another key"; hint.className = 'pk-hint bad'; }
    };
    const close = () => {
      try { localStorage.setItem(ASKED, '1'); } catch (e) { /* private mode */ }
      document.removeEventListener('keydown', onKey, true);
      m.classList.add('out'); setTimeout(() => m.remove(), 220);
    };
    document.addEventListener('keydown', onKey, true);
    go.addEventListener('click', close);
  };

  // ---------- log in / sign up window ----------
  // first = the welcome on a first visit (has "play as a guest" instead of a close button)
  P.auth = (mode, first) => {
    if (document.getElementById('auModal')) return;
    mode = mode || 'signup';
    const m = document.createElement('div');
    m.id = 'auModal'; m.className = 'pf-modal';
    m.innerHTML = `<div class="au-card" role="dialog" aria-label="Log in">
      ${first ? '' : '<button class="lb-x au-x" title="Close">✕</button>'}
      <div class="au-logo"><svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="aug" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#43f5a0"/><stop offset="1" stop-color="#0ea85b"/></linearGradient></defs><path d="M7 3h18a2 2 0 0 1 2 2v24l-3.67-2.2L19.67 29 16 26.8 12.33 29 8.67 26.8 5 29V5a2 2 0 0 1 2-2z" fill="url(#aug)"/><path d="M5 5a2 2 0 0 1 2-2h18a2 2 0 0 1 2 2v3H5z" fill="#fff" opacity=".18"/><path d="M10 9h12v3.5h-4.1V22h-3.8v-9.5H10z" fill="#06210f"/></svg></div>
      <h2 id="auH"></h2><p class="au-sub" id="auSub"></p>
      <div class="au-tabs"><button data-mode="signup">Sign up</button><button data-mode="login">Log in</button></div>
      <form class="au-form" autocomplete="on" novalidate>
        <label class="au-field" data-for="signup"><span>Name</span><input name="name" maxlength="16" placeholder="Taxman" autocomplete="nickname" spellcheck="false" data-nopanic><small>Shows on your profile picture, the leaderboards and the panic doc.</small></label>
        <label class="au-field"><span>Username</span><div class="au-at"><i>@</i><input name="username" maxlength="16" placeholder="Taxman" autocomplete="username" autocapitalize="off" spellcheck="false" data-nopanic></div><small id="auUser">Friends add you with this. Letters, numbers and _.</small></label>
        <label class="au-field"><span>Password</span><div class="au-pw"><input name="password" type="password" maxlength="200" placeholder="At least 6 characters" data-nopanic><button type="button" class="au-eye" title="Show password">Show</button></div></label>
        <div class="au-err" id="auErr" role="alert"></div>
        <button class="btn-play au-go" id="auGo" type="submit"></button>
      </form>
      ${first ? '<button class="au-guest" id="auGuest">Just play as a guest</button>' : ''}
    </div>`;
    document.body.appendChild(m);
    const f = m.querySelector('form'), err = m.querySelector('#auErr'), go = m.querySelector('#auGo'), hint = m.querySelector('#auUser');
    const uIn = f.elements.username, nIn = f.elements.name, pIn = f.elements.password;
    const draw = () => {
      m.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
      m.querySelectorAll('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== mode; });
      m.querySelector('#auH').textContent = mode === 'signup' ? (first ? 'Welcome to Tax Games!' : 'Make your account') : 'Welcome back!';
      m.querySelector('#auSub').textContent = mode === 'signup' ? 'Save your levels, coins and frames, and add friends by username.' : 'Log in to get your progress and friends on this computer.';
      go.textContent = mode === 'signup' ? 'CREATE ACCOUNT' : 'LOG IN';
      pIn.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
      hint.textContent = mode === 'signup' ? 'Friends add you with this. Letters, numbers and _.' : '';
      hint.className = '';
      err.textContent = '';
      pIn.placeholder = mode === 'signup' ? 'At least 6 characters' : 'Your password';
      const field = mode === 'signup' && !nIn.value ? nIn : uIn;
      field.focus(); setTimeout(() => { if (!m.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') field.focus(); }, 60);
    };
    // fill the username from the name, and check it's free while typing
    let userTouched = false, checkT = 0;
    const tidy = (v) => v.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '').slice(0, 16);
    const check = () => {
      clearTimeout(checkT);
      if (mode !== 'signup') return;
      const u = uIn.value;
      if (!u) { hint.textContent = 'Friends add you with this. Letters, numbers and _.'; hint.className = ''; return; }
      if (window.TaxWords && TaxWords.rude(u)) { hint.textContent = "That username isn't allowed"; hint.className = 'bad'; return; }
      if (u.length < 3 || !/^[a-z0-9]+(_[a-z0-9]+)*$/.test(u) || u.startsWith('g_')) { hint.textContent = u.length < 3 ? 'At least 3 characters' : 'Letters and numbers, with _ only between them'; hint.className = 'bad'; return; }
      checkT = setTimeout(async () => {
        try { const r = await Api.get('auth/check', { u }); if (uIn.value !== u) return; hint.textContent = r.free ? '@' + u + ' is free ✓' : r.rude ? "That username isn't allowed" : '@' + u + ' is taken'; hint.className = r.free ? 'good' : 'bad'; } catch (e) { /* offline: the signup will say */ }
      }, 350);
    };
    nIn.addEventListener('input', () => { if (!userTouched) { uIn.value = tidy(nIn.value.replace(/\s+/g, '_')).replace(/_+/g, '_').replace(/^_|_$/g, ''); check(); } });
    uIn.addEventListener('input', () => { userTouched = true; const t = tidy(uIn.value); if (t !== uIn.value) uIn.value = t; check(); });
    m.querySelector('.au-eye').addEventListener('click', (e) => { const show = pIn.type === 'password'; pIn.type = show ? 'text' : 'password'; e.target.textContent = show ? 'Hide' : 'Show'; });
    m.querySelectorAll('input').forEach((i) => { i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && !first) close(); }); i.addEventListener('keyup', (e) => e.stopPropagation()); });
    const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 220); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape' && !first) { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.textContent = '';
      const shake = (el, msg) => { err.textContent = msg; el.classList.add('shake'); el.focus(); setTimeout(() => el.classList.remove('shake'), 400); };
      if (mode === 'signup' && !(window.Profile ? Profile.clean(nIn.value) : nIn.value.trim())) return shake(nIn, 'Type the name you want people to see.');
      if (mode === 'signup' && window.Profile && Profile.rude(Profile.clean(nIn.value))) return shake(nIn, "That name isn't allowed. Pick another one.");
      if (mode === 'signup' && window.TaxWords && TaxWords.rude(uIn.value)) return shake(uIn, "That username isn't allowed. Pick another one.");
      if (uIn.value.length < 3) return shake(uIn, 'Type a username (at least 3 characters).');
      if (pIn.value.length < (mode === 'signup' ? 6 : 1)) return shake(pIn, mode === 'signup' ? 'Your password needs at least 6 characters.' : 'Type your password.');
      go.disabled = true; go.textContent = mode === 'signup' ? 'CREATING…' : 'LOGGING IN…';
      try {
        if (mode === 'signup') await P.signup(uIn.value, nIn.value, pIn.value);
        else await P.login(uIn.value, pIn.value);
        go.textContent = 'DONE ✓';
        // reload so friends and multiplayer start as the new account
        setTimeout(() => location.reload(), 450);
      } catch (x) {
        go.disabled = false; draw();
        err.textContent = x.message || 'Something went wrong. Try again.';
      }
    });
    m.addEventListener('click', (e) => {
      if (!first && (e.target === m || e.target.closest('.au-x'))) { close(); return; }
      const t = e.target.closest('[data-mode]'); if (t) { mode = t.dataset.mode; draw(); return; }
      if (e.target.closest('#auGuest')) { close(); if (window.Profile) setTimeout(() => Profile.ask(true), 230); }
    });
    draw();
  };

  // XP + coins for a finished game, drawn into el (an animated level bar). About 1 XP a second, bonuses for a new best and for parties
  P.reward = (el, game, secs, newBest, party) => {
    const before = P.progress();
    let xp = 8 + Math.min(secs, 300) * 1.1 + (newBest ? 35 : 0);
    if (party) xp *= 1.25;
    const r = P.award({ xp, coins: xp * 0.6, game });
    if (!el) return r;
    const after = P.progress();
    el.innerHTML = `<div class="xp-row"><span class="xp-lvl">LV <b>${after.lvl}</b></span><div class="xp-track"><i style="width:${(r.ups ? 0 : before.pct * 100).toFixed(1)}%"></i></div><span class="xp-num">+${r.xp} XP</span><span class="xp-coins"><i class="coin"></i>+${r.coins}</span></div>${r.ups ? `<div class="xp-up">LEVEL UP! You are level ${after.lvl}</div>` : ''}`;
    requestAnimationFrame(() => requestAnimationFrame(() => { const t = el.querySelector('.xp-track i'); if (t) t.style.width = (after.pct * 100).toFixed(1) + '%'; }));
    return r;
  };


  // ---------- profile window: level, shop, account ----------
  P.open = (tab) => {
    if (document.getElementById('plModal')) return;
    tab = tab || 'me';
    const m = document.createElement('div');
    m.id = 'plModal'; m.className = 'pf-modal';
    m.innerHTML = `<div class="lb-card pl-card" role="dialog" aria-label="Profile">
      <div class="lb-top"><h2>PROFILE</h2><button class="lb-x" title="Close">✕</button></div>
      <div class="lb-modes pl-tabs"><button data-tab="me">YOU</button><button data-tab="shop">FRAME SHOP</button><button data-tab="acct">ACCOUNT</button><button data-tab="set">SETTINGS</button></div>
      <div class="pl-body"></div></div>`;
    document.body.appendChild(m);
    const body = m.querySelector('.pl-body');
    const draw = () => {
      m.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
      const p = prog(), name = (window.Profile && Profile.name) || 'Player';
      if (tab === 'me') {
        const plays = Object.values(d.plays).reduce((a, b) => a + b, 0);
        body.innerHTML = `<div class="pl-me">${window.Profile ? Profile.avatar(null, 'xl') : ''}<div><h3>${esc(name)}</h3>${sess ? `<div class="pl-user">@${esc(sess.username)}</div>` : '<div class="pl-user">Guest</div>'}<div class="pl-me-btns"><button class="ghost-btn small" data-act="rename">CHANGE NAME</button><button class="ghost-btn small" data-tab="pic">CHANGE PICTURE</button></div></div></div>
          <div class="pl-bar"><div class="pl-bar-top"><b>LEVEL ${p.lvl}</b><span>${fmt(p.into)} / ${fmt(p.need)} XP</span></div><div class="pl-track"><i style="width:${(p.pct * 100).toFixed(1)}%"></i></div></div>
          <div class="pl-stats"><div><b>${fmt(d.coins)}</b>coins</div><div><b>${fmt(d.xp)}</b>total XP</div><div><b>${fmt(plays)}</b>games played</div><div><b>${d.daily.streak || 0}</b>day streak</div></div>
          <p class="pl-note">Every finished game gives XP and coins. Level up for bonus coins, then spend them on frames in the shop.</p>`;
      } else if (tab === 'pic' && window.Profile) {
        const cur = /^(\d+)\.(\d+)$/.exec(Profile.pic) || [0, '0', String(Math.max(0, Profile.COLORS.indexOf(Profile.color())))];
        const e = +cur[1], c = +cur[2];
        body.innerHTML = `<div class="pl-pic-top">${Profile.avatar(null, 'xl')}<div><b>Pick a picture</b><span>Everyone sees it on the leaderboard and in friends lists.</span></div></div>
          <div class="k-label">PICTURE</div>
          <div class="pl-pics">${Profile.PICS.map((x, i) => `<button class="pl-pic${i === e ? ' on' : ''}" data-pic="${i}" title="${i ? '' : 'Your first letter'}" style="background:${Profile.COLORS[c]}">${i ? x : esc(Profile.initial())}</button>`).join('')}</div>
          <div class="k-label">COLOUR</div>
          <div class="pl-cols">${Profile.COLORS.map((x, i) => `<button class="pl-col${i === c ? ' on' : ''}" data-col="${i}" style="background:${x}"></button>`).join('')}</div>
          <div class="lb-foot pl-acct-foot"><span>${sess ? 'Saved to your account.' : 'Make an account to keep it on every computer.'}</span><button class="ghost-btn small" data-tab="me">DONE</button></div>`;
      } else if (tab === 'set') {
        const D = window.DocsDisguise;
        body.innerHTML = `<div class="pl-set"><div><b>Panic key</b><span>Press it any time to hide the screen behind a fake doc. Press it again to come back.</span></div>
            ${D && D.setKey ? `<div class="pl-set-key"><kbd class="pl-key" id="plKey">${esc(D.keyName)}</kbd><button class="ghost-btn small" data-act="setkey">CHANGE</button></div>` : '<em>Not on this page</em>'}</div>
          <div class="pl-set-msg" id="plSetMsg"></div>`;
      } else if (tab === 'shop') {
        body.innerHTML = `<div class="pl-wallet"><i class="coin"></i>${fmt(d.coins)} coins</div><div class="pl-shop">${FRAMES.map((f) => {
          const own = !f.id || d.owned.includes(f.id), on = d.badge === f.id, locked = p.lvl < f.lvl;
          const btn = on ? '<em>WEARING</em>' : own ? `<button class="fr-btn" data-wear="${f.id}">WEAR</button>` : locked ? `<em class="lock">LEVEL ${f.lvl}</em>` : `<button class="fr-btn main" data-buy="${f.id}" ${d.coins < f.price ? 'disabled' : ''}><i class="coin"></i>${fmt(f.price)}</button>`;
          return `<div class="pl-item${on ? ' on' : ''}">${window.Profile ? Profile.avatar(name, 'lg', f.id) : ''}<b>${f.name}</b>${btn}</div>`;
        }).join('')}</div>`;
      } else if (sess) {
        body.innerHTML = `<div class="pl-acct"><div class="k-label">LOGGED IN AS</div><div class="pl-acct-row">${window.Profile ? Profile.avatar(null, 'lg') : ''}<div><b>${esc(name)}</b><span>@${esc(sess.username)}</span></div><button class="ghost-btn small" data-act="copy">COPY USERNAME</button></div></div>
          <p class="pl-note">Your levels, coins, frames and friends are saved to your account. Log in on any computer to get them back.</p>
          <p class="pl-note">Friends add you with <b>@${esc(sess.username)}</b>. Your name (<b>${esc(name)}</b>) is what people see.</p>
          <div class="lb-foot pl-acct-foot"><span>${P.synced ? 'Saved online ✓' : ''}</span><button class="ghost-btn small danger" data-act="logout">LOG OUT</button></div>`;
      } else {
        body.innerHTML = `<div class="pl-guest"><b>You're playing as a guest</b><p>Your progress is only on this computer. Make an account to keep it everywhere and add friends by username.</p>
          <div class="pl-guest-btns"><button class="btn-play small" data-act="signup">SIGN UP</button><button class="ghost-btn" data-act="login">LOG IN</button></div></div>`;
      }
    };
    const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 200); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    m.addEventListener('click', async (e) => {
      if (e.target === m || e.target.closest('.lb-x')) { close(); return; }
      const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); return; }
      const pk = e.target.closest('[data-pic]'), ck = e.target.closest('[data-col]');
      if ((pk || ck) && window.Profile) {
        const cur = /^(\d+)\.(\d+)$/.exec(Profile.pic) || [0, '0', String(Math.max(0, Profile.COLORS.indexOf(Profile.color())))];
        Profile.setPic((pk ? pk.dataset.pic : cur[1]) + '.' + (ck ? ck.dataset.col : cur[2]));
        draw(); return;
      }
      const b = e.target.closest('[data-buy]'); if (b) { if (P.buy(b.dataset.buy)) toast('<span>New frame! You\'re wearing it now.</span>'); draw(); return; }
      const w = e.target.closest('[data-wear]'); if (w) { P.setBadge(w.dataset.wear); draw(); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'rename') { close(); if (window.Profile) Profile.ask(); }
      if (a.dataset.act === 'setkey' && window.DocsDisguise) {
        // the next key pressed becomes the panic key
        const k = body.querySelector('#plKey'), msg = body.querySelector('#plSetMsg');
        k.textContent = '…'; k.classList.add('wait'); a.textContent = 'PRESS A KEY'; msg.textContent = '';
        const pick = (ev) => {
          ev.preventDefault(); ev.stopPropagation();
          document.removeEventListener('keydown', pick, true);
          if (ev.key === 'Escape') { draw(); return; }
          const ok = DocsDisguise.setKey(ev.key);
          draw();
          const m2 = body.querySelector('#plSetMsg');
          if (m2) { m2.textContent = ok ? 'Saved. Press ' + DocsDisguise.keyName + ' to hide the screen.' : "That key can't be the panic key (it's used to play). Try another one."; m2.className = 'pl-set-msg ' + (ok ? 'good' : 'bad'); }
        };
        setTimeout(() => document.addEventListener('keydown', pick, true), 0);
      }
      if (a.dataset.act === 'copy' && sess && navigator.clipboard) navigator.clipboard.writeText('@' + sess.username).then(() => toast('<span>Username copied</span>'));
      if (a.dataset.act === 'signup' || a.dataset.act === 'login') { close(); setTimeout(() => P.auth(a.dataset.act), 210); }
      if (a.dataset.act === 'logout') { a.disabled = true; a.textContent = 'LOGGING OUT…'; await P.logout(); location.reload(); }
    });
    P.onChange(() => { if (document.body.contains(m)) draw(); });
    draw();
  };

  window.Player = P;
})();
