// Friminutt profile: the player's name (saved in this browser) and a letter avatar, like a docs account picture.
// "Jonathan" becomes a coloured circle with a J. The first visit opens the welcome window (log in, sign up or guest).
(function () {
  'use strict';
  const KEY = 'friminutt.name', PKEY = 'friminutt.pic';
  // profile pictures: a picture (0 = your first letter) on a colour, saved as "<picture>.<colour>", e.g. "12.3"
  const PICS = ['', '🦊', '🐼', '🐸', '🐯', '🦁', '🐵', '🐧', '🐙', '🦄', '🐲', '🐱', '🐶', '🦈', '🐺', '👾', '🤖', '👻', '💀', '🎃', '👽', '😎', '🥶', '🤑', '🤠', '🥷', '⚽', '🏀', '🎮', '🚀', '🔥', '⚡', '🌟', '💎', '🍕', '🍩', '🧃', '🛹', '🏎️', '👑'];
  const COLORS = ['#1a73e8', '#d93025', '#188038', '#e37400', '#9334e6', '#c5221f', '#0b8043', '#e52592', '#12a4af', '#5e35b1', '#00796b', '#f4511e'];
  let name = '', pic = '';
  try { name = localStorage.getItem(KEY) || ''; pic = localStorage.getItem(PKEY) || ''; } catch (e) {}
  const parsePic = (s) => { const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(s || '')); return m && +m[1] < PICS.length && +m[2] < COLORS.length ? { e: +m[1], c: +m[2] } : null; };
  // not allowed as a name (js/words.js); the server checks again
  const rude = (s) => !!(window.TaxWords && TaxWords.rude(s));
  const listeners = [];
  const clean = (s) => String(s || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  const hash = (s) => { let h = 7; for (const c of s.toLowerCase()) h = (Math.imul(h, 31) + c.codePointAt(0)) | 0; return Math.abs(h); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const P = {
    get name() { return name; },
    get pic() { return parsePic(pic) ? pic : ''; },
    PICS, COLORS, clean, esc, rude,
    initial(n) { n = n == null ? name : n; const ch = Array.from(String(n).trim())[0]; return ch ? ch.toLocaleUpperCase() : '?'; },
    color(n) { n = n == null ? name : n; return n ? COLORS[hash(String(n).trim()) % COLORS.length] : '#8ab4f8'; },
    set(n) {
      n = clean(n);
      if (!n || rude(n)) return false;
      name = n;
      try { localStorage.setItem(KEY, n); } catch (e) {}
      listeners.forEach((f) => f(n));
      return true;
    },
    onChange(f) { listeners.push(f); },
    // pick a profile picture ("" = your letter on your colour)
    setPic(p) {
      p = parsePic(p) ? String(p) : '';
      if (p === pic) return;
      pic = p;
      try { localStorage.setItem(PKEY, p); } catch (e) {}
      listeners.forEach((f) => f(name));
    },
    // a round letter avatar
    // badge = avatar frame from the shop (player.js); your own avatar wears yours
    // pic = someone else's picture ("12.3"); yours is used for your own avatar
    avatar(n, cls, badge, p) {
      const mine = n == null || (name && String(n).trim().toLowerCase() === name.toLowerCase());
      n = n == null ? name : n;
      if (badge == null && mine && window.Player) badge = Player.badge;
      if (p == null && mine) p = pic;
      badge = String(badge || '').replace(/[^a-z0-9_-]/g, '');
      const pp = parsePic(p), emo = pp && pp.e;
      return `<span class="pf-av ${cls || ''}${emo ? ' emo' : ''}${badge ? ' fr-' + badge : ''}" style="background:${pp ? COLORS[pp.c] : P.color(n)}">${emo ? PICS[pp.e] : esc(P.initial(n))}</span>`;
    },

    // the name dialog. force = can't be closed without a name
    ask() {
      if (document.getElementById('pfModal')) return;
      const first = !name;
      const m = document.createElement('div');
      m.id = 'pfModal';
      m.className = 'pf-modal';
      m.innerHTML = `
        <div class="pf-card" role="dialog" aria-label="Your name">
          <div class="pf-big" id="pfBig" style="background:${P.color()}">${esc(P.initial())}</div>
          <h2>${first ? 'Welcome! What\'s your name?' : 'Change your name'}</h2>
          <p>It goes on the leaderboards and on your profile picture.</p>
          <input id="pfIn" maxlength="16" placeholder="Taxman" autocomplete="off" spellcheck="false" data-nopanic value="${esc(name)}">
          <div class="pf-err" id="pfErr"></div>
          <div class="pf-btns">${first ? '' : '<button class="ghost-btn" id="pfCancel">CANCEL</button>'}<button class="btn-play small" id="pfGo">${first ? 'LET\'S PLAY' : 'SAVE'}</button></div>
        </div>`;
      document.body.appendChild(m);
      const inp = m.querySelector('#pfIn'), big = m.querySelector('#pfBig'), go = m.querySelector('#pfGo');
      let shown = P.initial();
      const live = () => {
        const v = clean(inp.value), ch = v ? P.initial(v) : '?';
        big.style.background = v ? P.color(v) : '#8ab4f8';
        if (ch !== shown) { shown = ch; big.textContent = ch; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); }
        go.disabled = !v;
      };
      const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 220); };
      const save = () => {
        if (P.set(inp.value)) { close(); return; }
        m.querySelector('#pfErr').textContent = rude(clean(inp.value)) ? "That name isn't allowed. Pick another one." : 'Type a name.';
        inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400);
      };
      inp.addEventListener('input', live);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); if (e.key === 'Escape' && !first) close(); });
      inp.addEventListener('keyup', (e) => e.stopPropagation());
      go.addEventListener('click', save);
      const c = m.querySelector('#pfCancel'); if (c) c.addEventListener('click', close);
      live();
      setTimeout(() => inp.focus(), 60);
    },
  };
  window.Profile = P;
  // first visit: ask once the page is ready
  // (the welcome window offers sign up, log in, or a guest name: player.js)
  const askIfNew = () => { if (!name && !window.TAX_PASSIVE) { if (window.Player && Player.auth) Player.auth('signup', true); else P.ask(); } };
  // the name changed in another tab, or in the game frame on the Tax Games game page
  addEventListener('storage', (e) => { if (e.key === PKEY) { pic = e.newValue || ''; listeners.forEach((f) => f(name)); } if (e.key === KEY) { const n = e.newValue || ''; if (n && n !== name) { name = n; listeners.forEach((f) => f(n)); } } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', askIfNew); else setTimeout(askIfNew, 0);
})();
