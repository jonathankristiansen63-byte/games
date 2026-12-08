// Friminutt player progress: XP and levels, coins, a daily bonus, avatar frames from the shop,
// game saves for the grind games, and an account in Redis so all of it follows you to another computer.
(function () {
  'use strict';
  const KEY = 'friminutt.player', AKEY = 'friminutt.account';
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
  let acct = load(AKEY, null);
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
    get account() { return acct ? { id: acct.id, code: acct.id + '-' + acct.secret } : null; },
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

  // ---------- account sync ----------
  let saveT = 0, saving = false;
  function queueSave() { if (!acct) return; clearTimeout(saveT); saveT = setTimeout(save, 2500); }
  async function save() {
    if (!acct || !window.Api || saving) return;
    saving = true;
    try { await Api.post('account/save', { id: acct.id, secret: acct.secret, data: snapshot() }); P.synced = Date.now(); } catch (e) { if (e.status === 401) { acct = null; put(AKEY, null); } }
    saving = false;
  }
  const snapshot = () => Object.assign({}, d, { name: (window.Profile && Profile.name) || d.name || '', code: load('friminutt.code', null), friends: load('friminutt.friends', []) });
  // full = logging in with a sync code: keep the best of both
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
    if (r.name && window.Profile && r.name !== Profile.name) Profile.set(r.name);
    lvlNow = prog().lvl;
    put(KEY, d);
    emit();
  }
  P.ready = (async () => {
    if (!window.Api || !(await Api.ready)) return false;
    try {
      if (!acct) { const r = await Api.post('account/create', { data: snapshot() }); acct = { id: r.id, secret: r.secret }; put(AKEY, acct); }
      else { const r = await Api.post('account/load', { id: acct.id, secret: acct.secret }); mergeIn(r.data, false); }
      P.synced = Date.now();
      emit();
      return true;
    } catch (e) { if (e.status === 401) { acct = null; put(AKEY, null); } return false; }
  })();
  // log in with a sync code from another computer: brings its name, friend code, friends, XP, coins and saves here
  P.login = async (code) => {
    const m = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (m.length !== 20) throw new Error('A sync code looks like ABCD2345-EFGH6789JKLM');
    const id = m.slice(0, 8), secret = m.slice(8);
    const r = await Api.post('account/load', { id, secret });
    acct = { id, secret }; put(AKEY, acct);
    mergeIn(r.data, true);
    if (r.data && r.data.code) put('friminutt.code', r.data.code);
    if (r.data && Array.isArray(r.data.friends)) {
      const mine = load('friminutt.friends', []), seen = new Set(mine.map((f) => f.code));
      put('friminutt.friends', mine.concat(r.data.friends.filter((f) => f && f.code && !seen.has(f.code))));
    }
    d.t = Date.now(); put(KEY, d);
    await save();
    return true;
  };
  addEventListener('pagehide', () => { if (acct && window.Api && Api.on) Api.beacon('account/save', { id: acct.id, secret: acct.secret, data: snapshot() }); });
  if (window.Profile) Profile.onChange(() => changed());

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


  // ---------- profile window: level, shop, sync ----------
  P.open = (tab) => {
    if (document.getElementById('plModal')) return;
    tab = tab || 'me';
    const m = document.createElement('div');
    m.id = 'plModal'; m.className = 'pf-modal';
    m.innerHTML = `<div class="lb-card pl-card" role="dialog" aria-label="Profile">
      <div class="lb-top"><h2>PROFILE</h2><button class="lb-x" title="Close">✕</button></div>
      <div class="lb-modes pl-tabs"><button data-tab="me">YOU</button><button data-tab="shop">FRAME SHOP</button><button data-tab="sync">SYNC</button></div>
      <div class="pl-body"></div></div>`;
    document.body.appendChild(m);
    const body = m.querySelector('.pl-body');
    const draw = () => {
      m.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
      const p = prog(), name = (window.Profile && Profile.name) || 'Player';
      if (tab === 'me') {
        const plays = Object.values(d.plays).reduce((a, b) => a + b, 0);
        body.innerHTML = `<div class="pl-me">${window.Profile ? Profile.avatar(null, 'xl') : ''}<div><h3>${esc(name)}</h3><button class="ghost-btn small" data-act="rename">CHANGE NAME</button></div></div>
          <div class="pl-bar"><div class="pl-bar-top"><b>LEVEL ${p.lvl}</b><span>${fmt(p.into)} / ${fmt(p.need)} XP</span></div><div class="pl-track"><i style="width:${(p.pct * 100).toFixed(1)}%"></i></div></div>
          <div class="pl-stats"><div><b>${fmt(d.coins)}</b>coins</div><div><b>${fmt(d.xp)}</b>total XP</div><div><b>${fmt(plays)}</b>games played</div><div><b>${d.daily.streak || 0}</b>day streak</div></div>
          <p class="pl-note">Every finished game gives XP and coins. Level up for bonus coins, then spend them on frames in the shop.</p>`;
      } else if (tab === 'shop') {
        body.innerHTML = `<div class="pl-wallet"><i class="coin"></i>${fmt(d.coins)} coins</div><div class="pl-shop">${FRAMES.map((f) => {
          const own = !f.id || d.owned.includes(f.id), on = d.badge === f.id, locked = p.lvl < f.lvl;
          const btn = on ? '<em>WEARING</em>' : own ? `<button class="fr-btn" data-wear="${f.id}">WEAR</button>` : locked ? `<em class="lock">LEVEL ${f.lvl}</em>` : `<button class="fr-btn main" data-buy="${f.id}" ${d.coins < f.price ? 'disabled' : ''}><i class="coin"></i>${fmt(f.price)}</button>`;
          return `<div class="pl-item${on ? ' on' : ''}">${window.Profile ? Profile.avatar(name, 'lg', f.id) : ''}<b>${f.name}</b>${btn}</div>`;
        }).join('')}</div>`;
      } else {
        const a = P.account;
        body.innerHTML = !window.Api || !Api.on ? '<div class="lb-empty">Sync needs the online server. Your progress is saved in this browser.</div>' :
          `<p class="pl-note">Your progress is saved online. To play on another computer, open Friminutt there, go to <b>Profile → Sync</b> and type this code. Keep it secret: anyone with it can use your progress.</p>
          <div class="fr-code"><div><div class="k-label">YOUR SYNC CODE</div><b class="pl-code">${a ? a.code : 'creating…'}</b></div><button class="ghost-btn" data-act="copy">COPY</button></div>
          <div class="k-label fr-h">GOT A CODE FROM ANOTHER COMPUTER?</div>
          <div class="fr-add"><input id="plIn" maxlength="24" placeholder="ABCD2345-EFGH6789JKLM" autocomplete="off" spellcheck="false" data-nopanic><button class="btn-play small" data-act="login">LOAD</button></div>
          <div class="lb-foot" id="plMsg">${P.synced ? 'Saved online ✓' : ''}</div>`;
        const inp = body.querySelector('#plIn');
        if (inp) { inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') body.querySelector('[data-act="login"]').click(); }); inp.addEventListener('keyup', (e) => e.stopPropagation()); }
      }
    };
    const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 200); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    m.addEventListener('click', async (e) => {
      if (e.target === m || e.target.closest('.lb-x')) { close(); return; }
      const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); return; }
      const b = e.target.closest('[data-buy]'); if (b) { if (P.buy(b.dataset.buy)) toast('<span>New frame! You\'re wearing it now.</span>'); draw(); return; }
      const w = e.target.closest('[data-wear]'); if (w) { P.setBadge(w.dataset.wear); draw(); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'rename') { close(); if (window.Profile) Profile.ask(); }
      if (a.dataset.act === 'copy' && P.account && navigator.clipboard) navigator.clipboard.writeText(P.account.code).then(() => toast('<span>Sync code copied</span>'));
      if (a.dataset.act === 'login') {
        const msg = body.querySelector('#plMsg'); msg.textContent = 'Loading…';
        try { await P.login(body.querySelector('#plIn').value); msg.textContent = 'Loaded! Reloading…'; setTimeout(() => location.reload(), 700); }
        catch (err) { msg.textContent = err.status === 401 ? 'That code didn\'t work. Check it and try again.' : err.message; }
      }
    });
    P.onChange(() => { if (document.body.contains(m) && !m.querySelector('#plIn:focus')) draw(); });
    draw();
  };

  window.Player = P;
})();
