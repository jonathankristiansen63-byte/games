// Friminutt multiplayer: friends by username, who's online, invites and parties, peer to peer over WebRTC (PeerJS).
// Game traffic goes browser to browser (WebRTC through the free PeerJS broker). A party is the host's browser plus up to 7 guests.
// When the Friminutt API is up (js/api.js + Redis) it also carries presence, the online count, friend status,
// invites and open parties for Quick Play, so those work even when a direct connection can't be made.
(function () {
  'use strict';
  const PREFIX = 'frim1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const GAMES = { sled: 'Sled Rush', hockey: 'Ice Shootout', snowball: 'Snowball Fight', kart: 'Kart Racing', skate: 'Skate Park', plane: 'Paper Plane', golf: 'Mini Golf', wheelie: 'Wheelie Run', highway: 'Highway Rush', wave: 'Neon Wave', bow: 'Bow Duel' };
  const MAX_PARTY = 8;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('friminutt.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('friminutt.' + k, JSON.stringify(v)); } catch (e) {} },
  };
  // who we are online: the account's username, or a guest id ("g_k3m8x2pq") that can play but can't have friends
  const ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
  const isId = (c) => typeof c === 'string' && c.length >= 3 && c.length <= 16 && ID.test(c);
  const user = window.Player && Player.user;
  let code = user;
  if (!code) {
    code = store.get('guest', null);
    if (!isId(code) || !code.startsWith('g_')) { code = 'g_' + Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('').toLowerCase(); store.set('guest', code); }
  }
  const pretty = (c) => (c.startsWith('g_') ? 'Guest' : '@' + c);
  const clean = (s) => String(s || '').trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '');
  const idOf = (c) => PREFIX + c;
  const codeOf = (id) => String(id).slice(PREFIX.length);
  const page = (() => { const m = location.pathname.match(/play\/(\w+)\.html/); return m ? m[1] : 'hub'; })();
  const base = page === 'hub' ? '' : '../';
  // open a game (and join a party) through the Tax Games game page, in the whole tab even from inside the game frame
  const go = (game, join) => {
    const to = new URL(base + 'game.html?id=' + encodeURIComponent(game) + (join ? '&join=' + encodeURIComponent(join) : ''), location.href).href;
    try { window.top.location.href = to; } catch (e) { location.href = to; }
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const myName = () => (window.Profile && Profile.name) || 'Player';
  const myColor = () => (window.Profile ? Profile.color() : '#1a73e8');
  const av = (name) => (window.Profile ? Profile.avatar(name, 'sm') : '');

  const N = {
    GAMES, code, pretty: pretty(code), page, ready: false, failed: false, peer: null, tempId: false,
    user,
    friends: (store.get('friends', []) || []).filter((f) => f && isId(f.code) && !f.code.startsWith('g_')),
    online: new Map(),   // friend's username -> { conn, name, color, page, last }   (direct links)
    remote: {},          // friend's username -> { name, page, lvl, party } from the server, or null when offline
    onlineCount: 0, openParty: false,
    party: null,         // { host, hostCode, players: Map(code -> {name, color, host, conn}) }
    handlers: {},
    on(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); },
    emit(t, ...a) { (this.handlers[t] || []).forEach((f) => { try { f(...a); } catch (e) { console.error(e); } }); },
    isFriend: (c) => N.friends.some((f) => f.code === c),
  };

  // ---------- peer ----------
  const pending = new Map(); // peer id -> {onFail}
  let tries = 0;
  function peerOpts() {
    const o = { debug: 0, config: { iceServers: [
      { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' },
      { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
      { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    ] } };
    return Object.assign(o, window.FRIMINUTT_PEER || {});
  }
  function start() {
    if (!window.Peer) { N.failed = true; N.emit('status'); return; }
    const id = tries > 5 ? PREFIX + 'tmp-' + Math.random().toString(36).slice(2, 10) : idOf(code);
    N.tempId = tries > 5;
    const p = (N.peer = new Peer(id, peerOpts()));
    p.on('open', () => {
      N.ready = true; N.failed = false; N.emit('status');
      probeFriends();
      const join = new URLSearchParams(location.search).get('join');
      if (join && page !== 'hub') N.joinParty(clean(join));
    });
    p.on('connection', (conn) => { conn.on('open', () => accept(conn)); });
    p.on('disconnected', () => { N.ready = false; N.emit('status'); setTimeout(() => { if (!p.destroyed) { try { p.reconnect(); } catch (e) {} } }, 2000); });
    p.on('error', (err) => {
      if (err.type === 'unavailable-id') { tries++; p.destroy(); setTimeout(start, 1200); return; }
      if (err.type === 'peer-unavailable') {
        const m = String(err.message).match(/peer\s+(\S+)/i), pid = m && m[1];
        const pe = pid && pending.get(pid); if (pe) { pending.delete(pid); pe.onFail(); }
        return;
      }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) { N.ready = false; N.emit('status'); setTimeout(() => { if (!N.ready) { try { p.destroy(); } catch (e) {} start(); } }, 6000); }
    });
  }
  function connectTo(c, meta, onFail) {
    if (!N.peer || !N.ready) { if (onFail) onFail(); return null; }
    const id = idOf(c);
    const conn = N.peer.connect(id, { reliable: true, serialization: 'json', metadata: Object.assign({ code, name: myName(), color: myColor(), page }, meta) });
    pending.set(id, { onFail: onFail || (() => {}) });
    conn.on('open', () => pending.delete(id));
    return conn;
  }
  const send = (conn, msg) => { try { if (conn && conn.open) conn.send(msg); } catch (e) {} };

  // ---------- friends + presence ----------
  function saveFriends() { store.set('friends', N.friends); N.emit('friends'); }
  // add by username: the server checks the account exists, then tells them. Resolves to '' or an error to show
  N.addFriend = async (input) => {
    const c = clean(input);
    if (!user) return 'Log in to add friends.';
    if (!isId(c) || c.startsWith('g_')) return 'Type their username, like @jonathan.';
    if (c === code) return 'That\'s you!';
    if (N.isFriend(c)) return 'You\'re already friends.';
    if (!window.Api || !(await Api.ready)) return 'Can\'t reach Tax Games right now.';
    try { await Api.post('send', auth({ to: c, kind: 'friend', name: myName() })); }
    catch (e) { return e.status === 404 ? 'Nobody has the username @' + c + '.' : e.message || 'That didn\'t work. Try again.'; }
    N.friends.push({ code: c, name: '' }); saveFriends();
    link(c);
    hbSoon();
    return '';
  };
  N.removeFriend = (c) => { N.friends = N.friends.filter((f) => f.code !== c); const o = N.online.get(c); if (o) { try { o.conn.close(); } catch (e) {} N.online.delete(c); } saveFriends(); };
  function link(c) {
    if (N.online.has(c)) return;
    const conn = connectTo(c, { kind: 'friend' }, () => N.emit('friends'));
    if (conn) conn.on('open', () => friendLink(conn, c));
  }
  function probeFriends() { for (const f of N.friends) link(f.code); }
  function friendLink(conn, c) {
    const prev = N.online.get(c);
    if (prev && prev.conn !== conn && prev.conn.open) { conn.close(); return; }
    const o = { conn, name: '', color: '', page: '', last: Date.now() };
    N.online.set(c, o);
    send(conn, { t: 'hello', code, name: myName(), color: myColor(), page, party: N.party ? N.party.hostCode : null });
    conn.on('data', (m) => onFriendMsg(c, o, m));
    conn.on('close', () => { if (N.online.get(c) === o) { N.online.delete(c); N.emit('friends'); } });
    N.emit('friends');
  }
  function onFriendMsg(c, o, m) {
    if (!m || typeof m !== 'object') return;
    o.last = Date.now();
    if (m.t === 'hello') {
      o.name = String(m.name || '').slice(0, 16); o.color = m.color; o.page = m.page;
      const f = N.friends.find((x) => x.code === c);
      if (f) { if (f.name !== o.name) { f.name = o.name; saveFriends(); } }
      N.emit('friends');
    }
    if (m.t === 'where') { o.page = m.page; N.emit('friends'); }
    if (m.t === 'invite' && GAMES[m.game] && fresh(c + m.game)) {
      toast(`${av(o.name)}<span><b>${esc(o.name || 'A friend')}</b> invites you to <b>${GAMES[m.game]}</b></span>`, [
        { label: 'JOIN', main: true, fn: () => go(m.game, c) },
        { label: 'NO THANKS', fn: () => send(o.conn, { t: 'declined' }) },
      ], 25000);
    }
    if (m.t === 'declined') toast(`${av(o.name)}<span><b>${esc(o.name)}</b> can't play right now</span>`);
  }
  // keep links alive and notice friends who left
  setInterval(() => {
    const now = Date.now();
    for (const [c, o] of N.online) { send(o.conn, { t: 'ping' }); if (now - o.last > 30000) { try { o.conn.close(); } catch (e) {} N.online.delete(c); N.emit('friends'); } }
  }, 9000);
  setInterval(() => { if (N.ready) probeFriends(); }, 25000);
  N.invite = (c, game) => {
    const o = N.online.get(c);
    if (o) send(o.conn, { t: 'invite', game });
    post('send', auth({ to: c, kind: 'invite', name: myName(), game }));
    return !!(o || N.remote[c]);
  };
  N.friendInfo = (c) => {
    const o = N.online.get(c), r = N.remote[c], f = N.friends.find((x) => x.code === c) || {};
    return { code: c, name: (o && o.name) || (r && r.name) || f.name || c, online: !!(o || r), page: (o && o.page) || (r && r.page) || null, lvl: r ? r.lvl : 0, pic: (r && r.pic) || f.pic || '' };
  };

  // ---------- parties ----------
  // incoming connections: friend links, or someone joining our party
  function accept(conn) {
    // the broker's peer id says who it is (a player with two tabs open falls back to a temporary id)
    const meta = conn.metadata || {}, c = conn.peer.startsWith(PREFIX + 'tmp-') ? String(meta.code || '') : codeOf(conn.peer);
    if (meta.kind === 'friend') { if (N.isFriend(c)) friendLink(conn, c); else conn.close(); return; }
    if (meta.kind !== 'party') { conn.close(); return; }
    const reject = (msg) => { send(conn, msg); setTimeout(() => conn.close(), 400); };
    if (page === 'hub') return reject({ t: 'nogame' });
    if (meta.game !== page) return reject({ t: 'wronggame', game: page });
    if (N.party && !N.party.host) return reject({ t: 'busy' });
    if (N.party && N.party.players.size >= MAX_PARTY) return reject({ t: 'full' });
    if (!N.party) newParty(true, code);
    const P = N.party;
    P.players.set(c, { name: String(meta.name || 'Player').slice(0, 16), color: meta.color, host: false, conn });
    conn.on('data', (m) => onPartyMsg(c, m));
    conn.on('close', () => { if (N.party === P && P.players.get(c) && P.players.get(c).conn === conn) { P.players.delete(c); roster(); N.emit('left', c); } });
    roster();
    N.emit('joined', c);
    toast(`${av(meta.name)}<span><b>${esc(meta.name)}</b> joined your party</span>`);
  }
  function newParty(host, hostCode) {
    N.party = { host, hostCode, players: new Map() };
    N.party.players.set(code, { name: myName(), color: myColor(), host, conn: null, me: true });
  }
  function roster() {
    const P = N.party; if (!P) return;
    if (P.host) {
      P.players.get(code).name = myName();
      const list = Array.from(P.players, ([c, p]) => ({ code: c, name: p.name, color: p.color, host: c === code }));
      for (const [c, p] of P.players) if (c !== code) send(p.conn, { t: 'roster', list });
    }
    N.emit('party');
  }
  function onPartyMsg(from, m) {
    if (!m || typeof m !== 'object') return;
    const P = N.party; if (!P) return;
    if (P.host) {
      // relay guest traffic to the other guests
      if (m.t === 'st' || m.t === 'ev' || m.t === 'res') {
        m.from = from;
        for (const [c, p] of P.players) if (c !== code && c !== from) send(p.conn, m);
        N.emit(m.t, m, from);
      }
      return;
    }
    if (m.t === 'roster') {
      P.players = new Map();
      for (const p of m.list) P.players.set(p.code, { name: p.name, color: p.color, host: p.host, me: p.code === code });
      N.emit('party');
      return;
    }
    N.emit(m.t, m, m.from || P.hostCode);
  }
  N.joinParty = (hostCode) => {
    if (hostCode === code) return;
    let attempts = 0;
    const tryJoin = () => {
      attempts++;
      const conn = connectTo(hostCode, { kind: 'party', game: page }, () => {
        if (attempts < 8) setTimeout(tryJoin, 1500);
        else { toast('<span>Could not reach your friend. Ask them to open the game, then try again.</span>'); N.emit('joinfail'); }
      });
      if (!conn) { if (attempts < 8) setTimeout(tryJoin, 1500); return; }
      conn.on('open', () => {
        newParty(false, hostCode);
        N.party.conn = conn;
        conn.on('data', (m) => {
          if (m && m.t === 'wronggame' && GAMES[m.game]) { go(m.game, hostCode); return; }
          if (m && (m.t === 'busy' || m.t === 'full' || m.t === 'nogame')) { N.party = null; N.emit('party'); toast(m.t === 'full' ? '<span>That party is full.</span>' : m.t === 'nogame' ? '<span>Your friend isn\'t in a game yet. Ask them to open one.</span>' : '<span>Your friend is in someone else\'s party.</span>'); return; }
          onPartyMsg(hostCode, m);
        });
        conn.on('close', () => { if (N.party && N.party.conn === conn) { N.party = null; N.emit('party'); N.emit('hostleft'); toast('<span>The host left the party.</span>'); } });
        N.emit('party');
      });
    };
    tryJoin();
    history.replaceState(null, '', location.pathname);
  };
  N.leaveParty = () => {
    const P = N.party; if (!P) return;
    N.party = null;
    if (P.host) for (const [c, p] of P.players) { if (c !== code && p.conn) { send(p.conn, { t: 'closed' }); setTimeout(() => p.conn.close(), 200); } }
    else if (P.conn) P.conn.close();
    N.emit('party');
  };
  // send to the party: the host broadcasts, a guest sends to the host (who relays)
  N.send = (m) => {
    const P = N.party; if (!P) return;
    if (P.host) { for (const [c, p] of P.players) if (c !== code) send(p.conn, m); }
    else send(P.conn, m);
  };
  N.inParty = () => !!(N.party && N.party.players.size > 1);
  N.isHost = () => !N.party || N.party.host;
  N.players = () => (N.party ? Array.from(N.party.players, ([c, p]) => Object.assign({ code: c }, p)) : [{ code, name: myName(), color: myColor(), host: true, me: true }]);
  N.on('closed', () => { N.party = null; N.emit('party'); });

  // ---------- server: presence, online count, inbox, quick play ----------
  const seen = new Map();
  function fresh(k) { const now = Date.now(), t = seen.get(k); seen.set(k, now); return !t || now - t > 20000; }
  function post(route, body) { if (window.Api) Api.post(route, body).catch(() => {}); }
  // every presence call says who we are; a username needs the login token with it
  const auth = (b) => Object.assign({ id: code, token: (window.Player && Player.token) || '' }, b);
  let hbT = 0, hbBusy = false, lastOpen = false;
  function hbSoon() { clearTimeout(hbT); hbT = setTimeout(hb, 300); }
  async function hb() {
    clearTimeout(hbT); hbT = setTimeout(hb, 20000);
    if (!window.Api || hbBusy || document.hidden) return;
    hbBusy = true;
    try {
      const P = N.party, open = !!(N.openParty && P && P.host && page !== 'hub');
      const body = auth({ name: myName(), page, lvl: window.Player ? Player.level : 0, badge: window.Player ? Player.badge : '', pic: window.Profile ? Profile.pic : '', friends: N.friends.map((f) => f.code) });
      if (open) body.party = { game: page, open: true, size: P.players.size, max: MAX_PARTY };
      else if (lastOpen) body.closed = page;
      lastOpen = open;
      const r = await Api.post('hb', body);
      N.onlineCount = r.online; N.remote = r.friends || {};
      for (const f of N.friends) { const x = N.remote[f.code]; if (x && x.name && (f.name !== x.name || (f.pic || '') !== (x.pic || ''))) { f.name = x.name; f.pic = x.pic || ''; store.set('friends', N.friends); } }
      for (const m of r.inbox || []) onInbox(m);
      N.emit('friends'); N.emit('online', r.online);
    } catch (e) { /* offline */ }
    hbBusy = false;
  }
  function onInbox(m) {
    const c = m.from, name = m.name || pretty(c);
    if (m.kind === 'friend' && user && !N.isFriend(c) && c !== code) { N.friends.push({ code: c, name }); saveFriends(); toast(`${av(name)}<span><b>${esc(name)}</b> added you as a friend</span>`); link(c); }
    if (m.kind === 'invite' && GAMES[m.game] && fresh(c + m.game)) {
      toast(`${av(name)}<span><b>${esc(name)}</b> invites you to <b>${GAMES[m.game]}</b></span>`, [
        { label: 'JOIN', main: true, fn: () => go(m.game, c) },
        { label: 'NO THANKS', fn: () => post('send', auth({ to: c, kind: 'declined', name: myName() })) },
      ], 25000);
    }
    if (m.kind === 'declined' && fresh('d' + c)) toast(`${av(name)}<span><b>${esc(name)}</b> can't play right now</span>`);
  }
  // Quick Play: join someone's open party for this game, or open one and wait for people to drop in
  N.quickPlay = async (game) => {
    game = game || page;
    if (N.inParty()) { toast('<span>You\'re already in a party.</span>'); return; }
    if (!window.Api || !(await Api.ready)) { toast('<span>Quick Play needs the online server. Try again in a moment.</span>'); return; }
    let lobbies = [];
    try { lobbies = ((await Api.get('lobbies', { game })).lobbies || []).filter((l) => l.code !== code); } catch (e) { /* none */ }
    if (lobbies.length) {
      toast(`<span>Joining <b>${esc(lobbies[0].name)}</b>'s game…</span>`);
      N.joinParty(lobbies[0].code);
      return;
    }
    N.hostOpen();
    toast('<span>No open games right now, so you\'re hosting one. Others can drop in with Quick Play. Pick a mode when you\'re ready!</span>', null, 7000);
  };
  N.hostOpen = (on) => {
    if (on === false) { N.openParty = false; hbSoon(); N.emit('party'); return; }
    if (!N.party) newParty(true, code);
    N.openParty = true; hbSoon(); N.emit('party');
  };
  N.on('party', () => { if (!N.party || !N.party.host) N.openParty = false; hbSoon(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hbSoon(); });
  if (window.Api) Api.ready.then((on) => { if (on) hb(); });

  // ---------- UI: toasts ----------
  let tray = null;
  function toast(html, buttons, ms) {
    if (!tray) { tray = document.createElement('div'); tray.className = 'nt-tray'; document.body.appendChild(tray); }
    const t = document.createElement('div');
    t.className = 'nt-toast';
    t.innerHTML = `<div class="nt-msg">${html}</div>${buttons ? `<div class="nt-btns">${buttons.map((b, i) => `<button data-i="${i}" class="${b.main ? 'main' : ''}">${b.label}</button>`).join('')}</div>` : ''}`;
    tray.appendChild(t);
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 250); };
    t.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { buttons[+b.dataset.i].fn(); kill(); } });
    setTimeout(kill, ms || 5000);
  }
  N.toast = toast;

  // ---------- UI: friends window ----------
  N.openFriends = (inviteGame) => {
    if (document.getElementById('frModal')) return;
    const m = document.createElement('div');
    m.id = 'frModal'; m.className = 'pf-modal';
    m.innerHTML = `<div class="lb-card fr-card" role="dialog" aria-label="Friends">
      <div class="lb-top"><h2>${inviteGame ? 'PLAY WITH FRIENDS' : 'FRIENDS'}</h2><button class="lb-x" title="Close">✕</button></div>
      ${user ? `<div class="fr-code"><div><div class="k-label">YOUR USERNAME</div><b id="frMine">@${esc(user)}</b></div><button class="ghost-btn" id="frCopy">COPY</button></div>
      <div class="fr-add"><span class="fr-at">@</span><input id="frIn" maxlength="17" placeholder="Friend's username" autocomplete="off" autocapitalize="off" spellcheck="false" data-nopanic><button class="btn-play small" id="frAddBtn">ADD</button></div>
      <div class="fr-msg" id="frMsg" role="alert"></div>` : `<div class="fr-guest"><b>Log in to add friends</b><span>Friends add each other by username. Make a free account, or log in, to get yours.</span><div><button class="btn-play small" id="frSignup">SIGN UP</button><button class="ghost-btn" id="frLogin">LOG IN</button></div></div>`}
      ${inviteGame ? '<div class="fr-party" id="frParty"></div>' : ''}
      <div class="k-label fr-h">FRIENDS</div><div class="fr-list" id="frList"></div>
      <div class="lb-foot" id="frFoot"></div></div>`;
    document.body.appendChild(m);
    const list = m.querySelector('#frList'), foot = m.querySelector('#frFoot'), inp = m.querySelector('#frIn');
    const draw = () => {
      if (!document.body.contains(m)) return;
      foot.innerHTML = (window.Api && Api.on ? `<i class="live-dot"></i> ${N.onlineCount} online now. ` : '') + (N.failed ? 'Direct play could not load. Check your internet connection.' : !N.ready ? 'Connecting…' : N.tempId ? 'You have Tax Games open in another tab, so friends can\'t reach this one.' : user ? 'Add friends by username to see who\'s online and invite them to games.' : '');
      const fs = N.friends.map((f) => N.friendInfo(f.code)).sort((a, b) => b.online - a.online || a.name.localeCompare(b.name));
      list.innerHTML = fs.length ? fs.map((f) => {
        const where = f.online ? (f.page && GAMES[f.page] ? 'Playing ' + GAMES[f.page] : 'Online') + (f.lvl ? ' · Lv ' + f.lvl : '') : 'Offline';
        let act = '';
        if (f.online && inviteGame) act = N.party && N.party.players.has(f.code) ? '<em class="fr-in">IN PARTY</em>' : `<button class="fr-btn main" data-inv="${f.code}">INVITE</button>`;
        else if (f.online && !inviteGame) act = `<select class="fr-sel" data-to="${f.code}"><option value="">INVITE TO…</option>${Object.entries(GAMES).map(([g, n]) => `<option value="${g}">${n}</option>`).join('')}</select>`;
        if (f.online && f.page && GAMES[f.page]) act += `<button class="fr-btn" data-join="${f.code}" data-g="${f.page}">JOIN</button>`;
        return `<div class="fr-row${f.online ? ' on' : ''}">${window.Profile ? Profile.avatar(f.name, 'sm', '', f.pic) : ''}<span class="fr-name"><b>${esc(f.name)}</b><small><i class="fr-dot"></i>@${esc(f.code)} · ${where}</small></span>${act}<button class="fr-rm" data-rm="${f.code}" title="Remove friend">✕</button></div>`;
      }).join('') : `<div class="lb-empty">${user ? 'No friends yet. Add someone by their username, or send them yours.' : 'Your friends will show up here.'}</div>`;
      const pe = m.querySelector('#frParty');
      if (pe) {
        const ps = N.players();
        pe.innerHTML = `<div class="k-label fr-h">YOUR PARTY · ${ps.length}/${MAX_PARTY}</div><div class="fr-pp">${ps.map((p) => `<span class="fr-pl">${av(p.name)}${esc(p.name)}${p.host ? ' <i class="fr-crown">★</i>' : ''}</span>`).join('')}</div>${N.inParty() ? '<button class="fr-btn" id="frLeave">LEAVE PARTY</button>' : ''}`;
      }
    };
    const msg = m.querySelector('#frMsg');
    const addFriend = async () => {
      const btn = m.querySelector('#frAddBtn'), who = clean(inp.value);
      if (!who) return;
      btn.disabled = true; msg.className = 'fr-msg'; msg.textContent = 'Looking for @' + who + '…';
      const e = await N.addFriend(inp.value);
      btn.disabled = false;
      if (e) { msg.className = 'fr-msg bad'; msg.textContent = e; inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); }
      else { inp.value = ''; msg.className = 'fr-msg good'; msg.textContent = '@' + who + ' added! They\'ll show as online when they\'re on Tax Games.'; }
      draw();
    };
    if (user) {
      m.querySelector('#frAddBtn').addEventListener('click', addFriend);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') addFriend(); if (e.key === 'Escape') close(); });
      inp.addEventListener('keyup', (e) => e.stopPropagation());
      m.querySelector('#frCopy').addEventListener('click', () => { const t = '@' + user; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('<span>Username copied</span>'), () => { const r = document.createRange(); r.selectNodeContents(m.querySelector('#frMine')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }); });
    } else {
      const to = (mode) => { close(); if (window.Player) setTimeout(() => Player.auth(mode), 210); };
      m.querySelector('#frSignup').addEventListener('click', () => to('signup'));
      m.querySelector('#frLogin').addEventListener('click', () => to('login'));
    }
    const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 200); clearInterval(iv); };
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('.lb-x')) { close(); return; }
      const inv = e.target.closest('[data-inv]'); if (inv) { N.invite(inv.dataset.inv, inviteGame); inv.textContent = 'INVITED'; inv.disabled = true; return; }
      const j = e.target.closest('[data-join]'); if (j) { go(j.dataset.g, j.dataset.join); return; }
      const rm = e.target.closest('[data-rm]'); if (rm) { N.removeFriend(rm.dataset.rm); draw(); return; }
      if (e.target.closest('#frLeave')) { N.leaveParty(); draw(); }
    });
    m.addEventListener('change', (e) => {
      const s = e.target.closest('[data-to]'); if (!s || !s.value) return;
      // inviting from the hub: tell the friend, then open the game and wait for them there
      N.invite(s.dataset.to, s.value);
      go(s.value);
    });
    const iv = setInterval(draw, 2000);
    N.on('friends', draw); N.on('party', draw); N.on('status', draw);
    draw();
  };

  // tell friends when we move between pages (each page links up again anyway)
  N.on('party', () => { for (const [, o] of N.online) send(o.conn, { t: 'where', page }); });
  if (window.Profile) Profile.onChange(() => { for (const [, o] of N.online) send(o.conn, { t: 'hello', code, name: myName(), color: myColor(), page }); if (N.party && N.party.host) roster(); });
  window.Net = N;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
