// Bow Duel - an original Tax Games title. Drag back, let go, and outshoot the other archer across the valley.
// Tournament: beat a ladder of bots that zero in on you shot by shot. Duel: best of 5 against a friend in a party
// (both screens put you on the left; each player is the authority on their own health).
(function () {
  'use strict';
  const K = window.KIT;
  const { clamp, lerp } = K;
  const D2 = K.D2;
  const canvas = K.$('gl');
  const S = K.Stage2D(canvas);
  const ctx = S.ctx;
  const G = 980, PW = 78; // gravity, half width of a cliff
  const best = K.best('bow');
  const BOTS = ['Rookie', 'Scout', 'Poacher', 'Hunter', 'Ranger', 'Bandit', 'Marksman', 'Warden', 'Sharpshooter', 'Sniper', 'Phantom', 'Legend'];
  const SKIES = [
    { top: '#1e2a66', mid: '#c4567c', bot: '#ffb36b', sun: '#ffe7ad', mtn: ['#7a5492', '#4f3c78', '#2e2752'], cliff: '#4b3b52', grass: '#5fae4b', floor: '#24283f' },
    { top: '#2f7fd6', mid: '#86c3ee', bot: '#dff3ff', sun: '#fffbe3', mtn: ['#9ab9d6', '#6f97ba', '#4c7597'], cliff: '#6b5b4d', grass: '#6cc04a', floor: '#3b5f3a' },
    { top: '#0b1230', mid: '#2e2861', bot: '#7d4677', sun: '#ffd6ec', mtn: ['#3d3567', '#29244d', '#191634'], cliff: '#3a3249', grass: '#3f8f5a', floor: '#15172b' },
    { top: '#4d6ab8', mid: '#efa29d', bot: '#ffe1b8', sun: '#ffffff', mtn: ['#a593bd', '#7d6ea2', '#5a4e7f'], cliff: '#62506a', grass: '#79c25a', floor: '#3a3552' },
  ];
  const randn = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const speedOf = (p) => 450 + 1100 * p;
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  };
  const skillOf = (L) => { const f = clamp(L / 10, 0, 1); return { base: lerp(0.11, 0.04, f), min: lerp(0.022, 0.005, f), windErr: lerp(0.9, 0.12, f), reload: lerp(2.4, 1.15, f), head: lerp(0.15, 0.6, f) }; };

  function Archer(x, h, face, o) {
    return Object.assign({ x, h, face, hp: 100, max: 100, aim: face > 0 ? -0.45 : Math.PI + 0.45, pull: 0, cd: 0.6, flinch: 0, dead: false, rag: null, stuck: [], name: 'You', color: '#22d67c', ai: null, shots: 0 }, o || {});
  }
  // body points used for hits and drawing
  function body(a) {
    const gy = -a.h, lean = a.flinch * 0.22 * -a.face;
    const hip = { x: a.x, y: gy - 40 };
    const neck = { x: hip.x + Math.sin(lean) * 36, y: hip.y - Math.cos(lean) * 36 };
    const head = { x: neck.x + Math.sin(lean) * 15, y: neck.y - Math.cos(lean) * 15 };
    return { gy, hip, neck, head };
  }

  const game = {
    W: null, round: 0, wins: 0, losses: 0, heads: 0, hits: 0, shots: 0, score: 0, parts: [], t: 0,

    // ---------- rounds ----------
    makeRound(p, demo) {
      const sky = SKIES[p.sky % SKIES.length];
      const W = { dist: p.dist, wind: p.wind, sky, arrows: [], ground: [], parts: [], over: false, overT: 0, obstacle: p.obstacle, demo, clouds: [], seed: p.seed };
      const R = K.rng(p.seed);
      for (let i = 0; i < 6; i++) W.clouds.push({ x: R() * 1.4 - 0.2, y: 0.08 + R() * 0.3, s: 0.6 + R() * 0.8, v: 0.004 + R() * 0.01 });
      W.mtn = [0, 1, 2].map((l) => { const pts = []; let y = 0.5; for (let i = 0; i <= 24; i++) { y = clamp(y + (R() - 0.5) * 0.35, 0, 1); pts.push(y); } return pts; });
      W.a = Archer(0, p.hA, 1, { name: p.nameA || 'You', color: p.colA || '#22d67c' });
      W.b = Archer(p.dist, p.hB, -1, { name: p.nameB, color: p.colB || '#ff4d6d' });
      this.W = W;
      return W;
    },
    params(R, i) {
      return {
        dist: Math.round(780 + R() * 320 + Math.min(i, 10) * 22),
        hA: Math.round(110 + R() * 190), hB: Math.round(110 + R() * 190),
        wind: Math.round((R() * 2 - 1) * Math.min(150, 25 + i * 14)),
        sky: Math.floor(R() * 4) + i, seed: (R() * 1e9) | 0,
        obstacle: i >= 3 && R() < 0.4 ? { w: 26 + R() * 18, h: 120 + R() * 90, y: -(200 + R() * 220) } : null,
      };
    },
    start(mode, opts) {
      this.mode = mode; this.opts = opts;
      this.round = 0; this.wins = 0; this.losses = 0; this.heads = 0; this.hits = 0; this.shots = 0; this.score = 0;
      this.online = false; this.opp = null;
      if (mode === 'duel' && window.Net && Net.inParty()) {
        const others = Net.players().filter((p) => p.code !== Net.code);
        if (others.length) { this.online = true; this.opp = others[0]; this.amA = Net.isHost(); this.seed = this.app.netSeed || 1; }
        if (others.length > 1) Net.toast('<span>Bow Duel is 1v1: you face <b>' + Profile.esc(others[0].name) + '</b>.</span>');
      }
      this.oppGone = 0; this.ending = false;
      this.app.hud.innerHTML = `
        <div class="bw-top">
          <div class="bw-plate"><b id="bwNameA">YOU</b><div class="bw-hp"><i id="bwHpA"></i></div><span id="bwWinsA" class="bw-pips"></span></div>
          <div class="bw-mid"><div class="k-label" id="bwRoundL">ROUND</div><div class="k-mid" id="bwRound">1</div><div class="bw-wind" id="bwWind"></div></div>
          <div class="bw-plate foe"><b id="bwNameB">BOT</b><div class="bw-hp"><i id="bwHpB"></i></div><span id="bwWinsB" class="bw-pips"></span></div>
        </div>`;
      this.el = {}; ['NameA', 'HpA', 'WinsA', 'Round', 'RoundL', 'Wind', 'NameB', 'HpB', 'WinsB'].forEach((k) => (this.el[k] = K.$('bw' + k)));
      this.shown = {};
      this.nextRound(true);
      this.app.hint('Drag back anywhere and let go to shoot · or ↑↓ + hold Space', 5);
    },
    nextRound(first) {
      const i = this.round;
      const myCol = this.opts.color || '#22d67c';
      let p, W;
      if (this.online) {
        p = this.params(K.rng(this.seed * 31 + i * 7919), 2 + i);
        // both players see themselves on the left
        if (!this.amA) { const t = p.hA; p.hA = p.hB; p.hB = t; p.wind = -p.wind; }
        W = this.makeRound(Object.assign(p, { nameA: (window.Profile && Profile.name) || 'You', colA: myCol, nameB: this.opp.name, colB: this.opp.color || '#ff4d6d' }));
        W.b.remote = true;
      } else {
        const R = K.rng((Math.random() * 1e9) | 0);
        const L = this.mode === 'duel' ? 7 : i;
        p = this.params(R, L);
        W = this.makeRound(Object.assign(p, { nameA: (window.Profile && Profile.name) || 'You', colA: myCol, nameB: this.mode === 'duel' ? 'Champion' : BOTS[Math.min(i, BOTS.length - 1)], colB: ['#ff4d6d', '#ff9f1c', '#b44dff', '#3db8ff'][i % 4] }));
        W.b.skill = skillOf(L); W.b.ai = { phase: 'wait' }; W.b.cd = 1.2 + Math.random();
        if (this.mode === 'tour') { W.b.max = W.b.hp = 70 + Math.min(L, 10) * 12; if (!first) W.a.hp = this.carryHp; }
      }
      W.a.cd = 0.4;
      this.app.pop(this.online ? 'ROUND ' + (i + 1) : this.mode === 'tour' ? 'VS ' + W.b.name.toUpperCase() : 'CHAMPION DUEL', this.online ? 'first to 3 wins' : this.mode === 'tour' ? 'Opponent ' + (i + 1) : 'best of 5');
      K.Audio.beep(true);
    },
    leave() { this.demo(); },
    demo() {
      const R = K.rng((Math.random() * 1e9) | 0);
      const W = this.makeRound(Object.assign(this.params(R, 4), { nameA: 'Ranger', nameB: 'Bandit', colA: '#22d67c', colB: '#ff4d6d' }), true);
      W.a.ai = { phase: 'wait' }; W.a.skill = skillOf(5); W.b.ai = { phase: 'wait' }; W.b.skill = skillOf(5);
      W.a.cd = 0.8; W.b.cd = 1.6;
    },

    // ---------- shooting ----------
    launchPoint(a) { const b = body(a), d = { x: Math.cos(a.aim), y: Math.sin(a.aim) }; return { x: b.neck.x + d.x * 26, y: b.neck.y + 4 + d.y * 26 }; },
    fire(a, aim, pull) {
      a.aim = aim;
      const lp = this.launchPoint(a), v = speedOf(pull);
      this.W.arrows.push({ x: lp.x, y: lp.y, vx: Math.cos(aim) * v, vy: Math.sin(aim) * v, from: a, t: 0, trail: [] });
      a.pull = 0; a.recoil = 1;
      K.Audio.tone(260, 0.12, 'triangle', 0.22, 0, 120); K.Audio.burst(0.12, 2400, 0.12, 1, 'bandpass');
    },
    // bot brain: plan a shot by simulating arcs, then miss less and less as the round goes on
    plan(a, t) {
      const sk = a.skill, W = this.W, lp = this.launchPoint(a), tb = body(t);
      const aimHead = Math.random() < sk.head;
      const tx = aimHead ? tb.head.x : (tb.neck.x + tb.hip.x) / 2, ty = aimHead ? tb.head.y : (tb.neck.y + tb.hip.y) / 2 + 6;
      const pull = 0.78 + Math.random() * 0.22, v = speedOf(pull), wind = W.wind * (1 + (Math.random() - 0.5) * 2 * sk.windErr);
      const miss = (th) => {
        let x = lp.x, y = lp.y, vx = Math.cos(th) * v, vy = Math.sin(th) * v, m = 1e9;
        for (let i = 0; i < 300; i++) {
          vy += G / 60; vx += wind / 60; x += vx / 60; y += vy / 60;
          const d = Math.hypot(x - tx, y - ty); if (d < m) m = d;
          if (y > 200 || (a.face > 0 ? x > tx + 200 : x < tx - 200)) break;
        }
        return m;
      };
      const base = a.face > 0 ? 0 : Math.PI, sgn = a.face > 0 ? 1 : -1;
      let bestTh = 0, bestM = 1e9;
      for (let i = 0; i <= 60; i++) { const th = base + sgn * (-1.3 + i * (1.6 / 60)); const m = miss(th); if (m < bestM) { bestM = m; bestTh = th; } }
      for (let i = -10; i <= 10; i++) { const th = bestTh + i * 0.003; const m = miss(th); if (m < bestM) { bestM = m; bestTh = th; } }
      const sigma = sk.base * Math.pow(0.7, a.shots) + sk.min;
      a.ai = { phase: 'draw', aim: bestTh + randn() * sigma, pull };
      a.shots++;
    },
    think(a, t, dt) {
      if (a.dead || !a.ai || t.dead) { if (a.pull > 0 && !a.remote && a !== this.W.a) a.pull = Math.max(0, a.pull - dt * 3); return; }
      a.cd -= dt;
      if (a.ai.phase === 'wait' && a.cd <= 0) this.plan(a, t);
      if (a.ai.phase === 'draw') {
        a.aim += (a.ai.aim - a.aim) * Math.min(1, dt * 7);
        a.pull = Math.min(a.ai.pull, a.pull + dt * 1.5);
        if (a.pull >= a.ai.pull - 0.001 && Math.abs(a.ai.aim - a.aim) < 0.01) { this.fire(a, a.ai.aim, a.ai.pull); a.ai = { phase: 'wait' }; a.cd = a.skill.reload * (0.85 + Math.random() * 0.3); }
      }
    },

    // ---------- player input ----------
    mouse(type, e) {
      const a = this.W && this.W.a; if (!a || a.dead || this.W.over) return;
      if (type === 'down') { this.drag = { x: e.clientX, y: e.clientY }; }
      if (type === 'move' && this.drag) {
        const dx = this.drag.x - e.clientX, dy = this.drag.y - e.clientY, len = Math.hypot(dx, dy);
        if (len > 8) { a.aim = clamp(Math.atan2(dy, Math.max(dx, 1)), -1.5, 1.0); a.pull = clamp(len / 190, 0, 1); }
      }
      if (type === 'up' && this.drag) { this.drag = null; this.release(); }
    },
    key(c, down) {
      if ((c === 'Space' || c === 'Enter') && !down) this.release();
    },
    release() {
      const a = this.W.a;
      if (a.pull >= 0.12 && a.cd <= 0 && !a.dead && !this.W.over) {
        const aim = a.aim, p = a.pull;
        this.fire(a, aim, p); a.cd = 0.55; this.shots++;
        if (this.online) Net.send({ t: 'ev', e: 'shot', a: +aim.toFixed(4), p: +p.toFixed(4), r: this.round });
      } else a.pull = 0;
    },

    // ---------- simulation ----------
    step(dt) { this.t += dt; this.sim(dt, false); },
    sim(dt, demo) {
      const W = this.W, A = W.a, B = W.b;
      if (!demo && !A.dead && !W.over) {
        const k = this.app.keys;
        if (k.ArrowUp || k.KeyW) A.aim = clamp(A.aim - dt * 1.1, -1.5, 1.0);
        if (k.ArrowDown || k.KeyS) A.aim = clamp(A.aim + dt * 1.1, -1.5, 1.0);
        if ((k.Space || k.Enter) && A.cd <= 0) A.pull = Math.min(1, A.pull + dt * 1.25);
        A.cd -= dt;
      }
      if (demo) this.think(A, B, dt);
      if (!B.remote) this.think(B, A, dt);
      for (const a of [A, B]) { a.flinch = Math.max(0, a.flinch - dt * 3); a.recoil = Math.max(0, (a.recoil || 0) - dt * 4); if (a.rag) this.ragStep(a, dt); }
      // arrows
      for (const ar of W.arrows) {
        if (ar.done) continue;
        ar.t += dt;
        for (let sub = 0; sub < 2; sub++) {
          const h = dt / 2;
          ar.vy += G * h; ar.vx += W.wind * h; ar.x += ar.vx * h; ar.y += ar.vy * h;
          const sp = Math.hypot(ar.vx, ar.vy), tx = ar.x + (ar.vx / sp) * 22, ty = ar.y + (ar.vy / sp) * 22;
          const tgt = ar.from === A ? B : A;
          if (!tgt.dead && this.hitTest(ar, tgt, tx, ty, demo)) break;
          if (tgt.rag && this.ragHit(ar, tgt, tx, ty)) break;
          if (this.solid(tx, ty)) { this.stickGround(ar, tx, ty); break; }
          if (ar.x < -2500 || ar.x > W.dist + 2500 || ar.t > 8) { ar.done = true; break; }
        }
        if (!ar.done) { ar.trail.push(ar.x, ar.y); if (ar.trail.length > 24) ar.trail.splice(0, 2); }
      }
      W.arrows = W.arrows.filter((a) => !a.done);
      for (const p of W.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt; }
      W.parts = W.parts.filter((p) => p.life > 0);
      for (const c of W.clouds) { c.x += c.v * dt * (W.wind >= 0 ? 1 : -1) * (0.4 + Math.abs(W.wind) / 100); if (c.x > 1.3) c.x = -0.3; if (c.x < -0.3) c.x = 1.3; }
      // round over?
      if (!W.over && (A.dead || B.dead)) { W.over = true; W.overT = 0; if (!demo) this.roundEnd(); }
      if (W.over) {
        W.overT += dt;
        if (demo && W.overT > 2.6) this.demo();
        if (!demo && W.overT > 2.4 && !this.ending) this.afterRound();
      }
      // a friend who leaves mid-duel forfeits
      if (this.online && !demo) {
        const here = Net.inParty() && Net.party.players.has(this.opp.code);
        this.oppGone = here ? 0 : this.oppGone + dt;
        if (this.oppGone > 3 && this.app.state === 'play') { this.ending = true; this.app.finish({ kicker: 'OPPONENT LEFT', title: 'Bow Duel', big: 'YOU WIN', sub: this.opp.name + ' left the party', cells: [['ROUNDS', this.wins + ' - ' + this.losses], ['HITS', this.hits + '/' + this.shots]] }); }
      }
    },
    solid(x, y) {
      const W = this.W;
      if (y > 0) return true;
      for (const a of [W.a, W.b]) if (Math.abs(x - a.x) < PW && y > -a.h) return true;
      const o = W.obstacle;
      if (o && Math.abs(x - W.dist / 2) < o.w && y > o.y - o.h / 2 && y < o.y + o.h / 2) return true;
      return false;
    },
    stickGround(ar, x, y) {
      ar.done = true;
      this.W.ground.push({ x, y, ang: Math.atan2(ar.vy, ar.vx), col: ar.from.color });
      if (this.W.ground.length > 40) this.W.ground.shift();
      this.puff(x, y, '#d8c7a0', 6, 120);
      K.Audio.tone(140, 0.08, 'triangle', 0.15, 0, 90);
    },
    hitTest(ar, t, tx, ty, demo) {
      const b = body(t);
      let part = null;
      if (Math.hypot(tx - b.head.x, ty - b.head.y) < 13) part = 'head';
      else if (segDist(tx, ty, b.neck.x, b.neck.y, b.hip.x, b.hip.y) < 11) part = 'body';
      else if (segDist(tx, ty, b.hip.x, b.hip.y, t.x, b.gy) < 10) part = 'legs';
      if (!part) return false;
      ar.done = true;
      const ang = Math.atan2(ar.vy, ar.vx);
      t.stuck.push({ part, ox: tx - (part === 'head' ? b.head.x : part === 'body' ? b.neck.x : b.hip.x), oy: ty - (part === 'head' ? b.head.y : part === 'body' ? b.neck.y : b.hip.y), ang, col: ar.from.color });
      t.flinch = 1;
      this.puff(tx, ty, part === 'head' ? '#ffd75a' : '#ffffff', part === 'head' ? 18 : 10, 260);
      const dmg = part === 'head' ? 50 : part === 'body' ? 30 : 18;
      const mine = ar.from === this.W.a && !demo;
      if (part === 'head') K.Audio.chime(2); else K.Audio.thud(0.6);
      if (mine) { this.hits++; if (part === 'head') this.heads++; this.app.pop(part === 'head' ? 'HEADSHOT!' : part === 'body' ? 'HIT' : 'LEG SHOT', '-' + dmg); }
      // online: only the one who got hit decides their health
      if (this.online && !demo && t === this.W.b) return true;
      t.hp = Math.max(0, t.hp - dmg);
      if (this.online && !demo && t === this.W.a) Net.send({ t: 'ev', e: 'hit', hp: t.hp, r: this.round, vx: Math.round(ar.vx), vy: Math.round(ar.vy) });
      if (t.hp <= 0) this.kill(t, ar.vx, ar.vy, part === 'head');
      return true;
    },
    kill(t, vx, vy, head) {
      t.dead = true; t.pull = 0;
      const b = body(t), d = { x: Math.cos(t.aim), y: Math.sin(t.aim) };
      const P = (x, y) => ({ x, y, px: x - vx * 0.006, py: y - vy * 0.006 });
      const sh = { x: b.neck.x, y: b.neck.y + 4 };
      t.rag = {
        pts: [P(b.head.x, b.head.y), P(b.neck.x, b.neck.y), P(b.hip.x, b.hip.y), P(sh.x + d.x * 26, sh.y + d.y * 26), P(sh.x + d.x * 10, sh.y + d.y * 10 + 6), P(t.x - 11, b.gy), P(t.x + 11, b.gy)],
        sticks: [[0, 1, 15], [1, 2, 36], [1, 3, 26], [1, 4, 22], [2, 5, 41], [2, 6, 41], [3, 4, 14], [0, 2, 50]],
      };
      if (head) { const h = t.rag.pts[0]; h.px -= vx * 0.01; h.py -= vy * 0.01; }
      K.Audio.crash();
      if (!this.W.demo) this.app.flash(t === this.W.a ? '#ff4d6d' : '#ffffff', 0.25);
    },
    ragStep(t, dt) {
      const R = t.rag, W = this.W;
      for (const p of R.pts) {
        const vx = (p.x - p.px) * 0.995, vy = (p.y - p.py) * 0.995;
        p.px = p.x; p.py = p.y;
        p.x += vx + W.wind * 0.15 * dt * dt; p.y += vy + G * dt * dt;
      }
      for (let it = 0; it < 4; it++) {
        for (const [i, j, L] of R.sticks) {
          const a = R.pts[i], b = R.pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - L) / d / 2;
          if (i === 0 && j === 2 && d > L) continue; // only keeps the head from folding into the hips
          a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k;
        }
        for (const p of R.pts) {
          // floor and cliffs push the body out; rubbing slows it down
          if (p.y > -4) { p.y = -4; p.px = lerp(p.px, p.x, 0.4); }
          for (const a of [W.a, W.b]) {
            if (Math.abs(p.x - a.x) < PW + 4 && p.y > -a.h - 4) {
              const dTop = p.y - (-a.h - 4), dL = p.x - (a.x - PW - 4), dR = a.x + PW + 4 - p.x;
              if (dTop <= dL && dTop <= dR) { p.y = -a.h - 4; p.px = lerp(p.px, p.x, 0.4); } else if (dL < dR) p.x = a.x - PW - 4; else p.x = a.x + PW + 4;
            }
          }
        }
      }
    },
    ragHit(ar, t, tx, ty) {
      for (const p of t.rag.pts) if (Math.hypot(tx - p.x, ty - p.y) < 12) { p.px -= ar.vx * 0.004; p.py -= ar.vy * 0.004; ar.done = true; this.puff(tx, ty, '#fff', 6, 160); K.Audio.thud(0.3); return true; }
      return false;
    },
    puff(x, y, col, n, sp) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random()); this.W.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.4 + Math.random() * 0.4, col, s: 2 + Math.random() * 3 }); }
    },
    roundEnd() {
      const W = this.W;
      const won = W.b.dead && !W.a.dead;
      if (won) { this.wins++; this.score += 100; K.Audio.fanfare(); this.app.pop('K.O.!', W.b.name + ' is down'); }
      else { this.losses++; K.Audio.fail(); this.app.pop('YOU\'RE DOWN', W.b.name + ' wins the round'); }
      this.carryHp = Math.min(100, W.a.hp + 35);
    },
    afterRound() {
      const done = this.mode === 'tour' ? this.losses > 0 : this.wins >= 3 || this.losses >= 3;
      if (!done) { this.round++; this.nextRound(false); return; }
      this.ending = true;
      if (this.mode === 'tour') {
        this.score += this.heads * 25;
        const nb = best.submit('tour', this.score);
        this.app.finish({ kicker: 'TOURNAMENT OVER', newBest: nb, title: 'Bow Duel · Tournament', big: K.fmt(this.score), sub: this.wins ? 'You beat ' + this.wins + ' archer' + (this.wins > 1 ? 's' : '') + '. Next up was ' + (BOTS[Math.min(this.round, BOTS.length - 1)]) + '.' : 'Rookie got you this time. Aim higher!', cells: [['WINS', this.wins], ['HEADSHOTS', this.heads], ['ACCURACY', this.shots ? Math.round((this.hits / this.shots) * 100) + '%' : '-'], ['ARROWS', this.shots]] });
      } else {
        const won = this.wins >= 3;
        this.app.finish({ kicker: won ? 'VICTORY' : 'DEFEAT', title: 'Bow Duel · ' + (this.online ? 'vs ' + this.opp.name : 'vs Champion'), big: this.wins + ' - ' + this.losses, sub: won ? 'Best archer in the valley.' : 'So close. Rematch?', cells: [['HEADSHOTS', this.heads], ['ACCURACY', this.shots ? Math.round((this.hits / this.shots) * 100) + '%' : '-'], ['ARROWS', this.shots]] });
      }
    },
    frame() {
      this.ending = this.app.state !== 'play';
      const W = this.W, set = (k, v, prop) => { if (this.shown[k] !== v) { this.shown[k] = v; if (prop) this.el[k].style[prop] = v; else this.el[k].innerHTML = v; } };
      set('NameA', Profile.esc(W.a.name)); set('NameB', Profile.esc(W.b.name));
      set('HpA', (W.a.hp / W.a.max) * 100 + '%', 'width'); set('HpB', (W.b.hp / W.b.max) * 100 + '%', 'width');
      const pips = (n) => (this.mode === 'tour' ? '' : [0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''));
      set('WinsA', pips(this.wins)); set('WinsB', pips(this.losses));
      set('RoundL', this.mode === 'tour' ? 'OPPONENT' : 'ROUND'); set('Round', String(this.round + 1));
      const wv = W.wind;
      set('Wind', Math.abs(wv) < 8 ? 'NO WIND' : `<span style="display:inline-block;transform:scaleX(${wv > 0 ? 1 : -1})">➜</span> WIND ${Math.round(Math.abs(wv) / 10)}`);
    },
    idle(dt) {
      this.t += dt;
      if (!this.W) this.demo();
      if (this.app.state === 'menu') { if (!this.W.demo) this.demo(); this.sim(dt, true); }
      else this.sim(dt, this.W.demo); // results: let the ragdolls settle
    },

    // ---------- online ----------
    netState() { const a = this.W && this.W.a; return a ? { a: +a.aim.toFixed(3), p: +a.pull.toFixed(2) } : null; },
    netScore() { return this.mode === 'tour' ? { v: this.score, txt: K.fmt(this.score) } : { v: this.wins, txt: this.wins + ' rounds' }; },
    netRender(peers) {
      if (!this.online || !this.W || !this.W.b.remote) return;
      const p = peers.get(this.opp.code);
      if (p && p.s && !this.W.b.dead) { this.W.b.aim = Math.PI - p.s.a; this.W.b.pull = p.s.p; }
    },
    netEvent(m, from) {
      if (!this.online || !this.opp || from !== this.opp.code || m.r !== this.round || !this.W) return;
      const B = this.W.b;
      if (m.e === 'shot' && !B.dead) { this.fire(B, Math.PI - m.a, m.p); }
      if (m.e === 'hit') { B.hp = m.hp; if (m.hp <= 0 && !B.dead) this.kill(B, -(m.vx || 0), m.vy || 0, false); }
    },

    // ---------- drawing ----------
    render() {
      if (!this.W) this.demo();
      const W = this.W, sk = W.sky, w = S.w, h = S.h;
      const maxH = Math.max(W.a.h, W.b.h);
      const viewW = W.dist + 400, viewH = maxH + 400;
      const sc = Math.min(w / viewW, h / viewH);
      const cx = W.dist / 2, bottomY = 40;
      ctx.save();
      // sky
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, sk.top); g.addColorStop(0.55, sk.mid); g.addColorStop(1, sk.bot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // sun
      const sx = w * 0.72, sy = h * 0.3;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.min(w, h) * 0.35);
      sg.addColorStop(0, sk.sun); sg.addColorStop(0.12, sk.sun); sg.addColorStop(0.14, 'rgba(255,255,255,.25)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
      // clouds
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (const c of W.clouds) { const x = c.x * w, y = c.y * h, r = 26 * c.s * Math.max(1, w / 1200); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r * 1.1, y + r * 0.2, r * 0.8, 0, 7); ctx.arc(x - r * 1.1, y + r * 0.25, r * 0.7, 0, 7); ctx.arc(x + r * 0.3, y - r * 0.5, r * 0.75, 0, 7); ctx.fill(); }
      // mountains (screen space)
      W.mtn.forEach((pts, l) => {
        ctx.fillStyle = sk.mtn[l];
        ctx.beginPath(); ctx.moveTo(0, h);
        const base = h * (0.5 + l * 0.12), amp = h * (0.2 - l * 0.04);
        for (let i = 0; i < pts.length; i++) ctx.lineTo((i / (pts.length - 1)) * w, base - pts[i] * amp);
        ctx.lineTo(w, h); ctx.fill();
      });
      // world
      ctx.translate(w / 2, h - bottomY * sc);
      ctx.scale(sc, sc);
      ctx.translate(-cx, 0);
      this.view = { sc, cx, h, w, bottomY };
      // valley floor
      ctx.fillStyle = sk.floor; ctx.fillRect(cx - viewW, 0, viewW * 2, 400);
      ctx.fillStyle = sk.grass; ctx.globalAlpha = 0.5; ctx.fillRect(cx - viewW, -4, viewW * 2, 8); ctx.globalAlpha = 1;
      // little trees in the valley
      const TR = K.rng(W.seed);
      for (let i = 0; i < 18; i++) { const x = cx - viewW / 2 + TR() * viewW, s = 0.6 + TR() * 0.8; if (Math.abs(x) < PW + 20 || Math.abs(x - W.dist) < PW + 20) continue; ctx.fillStyle = sk.mtn[2]; ctx.beginPath(); ctx.moveTo(x, 2); ctx.lineTo(x - 18 * s, 2); ctx.lineTo(x, -62 * s); ctx.lineTo(x + 18 * s, 2); ctx.fill(); }
      // cliffs
      for (const a of [W.a, W.b]) this.drawCliff(a.x, a.h, sk);
      const o = W.obstacle;
      if (o) { ctx.fillStyle = sk.cliff; D2.rr(ctx, cx - o.w, o.y - o.h / 2, o.w * 2, o.h, 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(cx - o.w + 6, o.y - o.h / 2 + 6, 6, o.h - 12); }
      // arrows stuck in the ground
      for (const s of W.ground) this.drawArrow(s.x, s.y, s.ang, s.col, 0.7);
      // archers
      for (const a of [W.a, W.b]) this.drawArcher(a);
      // aim guide for the player: the first part of the arc
      const A = W.a;
      if (!W.demo && !A.dead && A.pull > 0.05 && this.app.state === 'play') {
        const lp = this.launchPoint(A), v = speedOf(A.pull);
        let x = lp.x, y = lp.y, vx = Math.cos(A.aim) * v, vy = Math.sin(A.aim) * v;
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 16; i++) {
          for (let k = 0; k < 3; k++) { vy += G / 120; vx += W.wind / 120; x += vx / 120; y += vy / 120; }
          ctx.globalAlpha = (1 - i / 16) * 0.9; ctx.beginPath(); ctx.arc(x, y, 4 - i * 0.15, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // power ring
        const b = body(A);
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(b.neck.x, b.neck.y + 4, 46, 0, 7); ctx.stroke();
        ctx.strokeStyle = A.pull > 0.95 ? '#ffd75a' : '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(b.neck.x, b.neck.y + 4, 46, -Math.PI / 2, -Math.PI / 2 + A.pull * Math.PI * 2); ctx.stroke();
      }
      // flying arrows
      for (const ar of W.arrows) {
        if (ar.trail.length > 4) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ar.trail[0], ar.trail[1]); for (let i = 2; i < ar.trail.length; i += 2) ctx.lineTo(ar.trail[i], ar.trail[i + 1]); ctx.stroke(); }
        this.drawArrow(ar.x, ar.y, Math.atan2(ar.vy, ar.vx), ar.from.color, 1);
        // off the top of the screen: show where it is
        const topY = -(h / sc - bottomY);
        if (ar.y < topY) { ctx.fillStyle = ar.from.color; ctx.beginPath(); ctx.moveTo(ar.x, topY + 6); ctx.lineTo(ar.x - 9, topY + 22); ctx.lineTo(ar.x + 9, topY + 22); ctx.fill(); }
      }
      for (const p of W.parts) { ctx.globalAlpha = clamp(p.life / 0.4, 0, 1); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      ctx.globalAlpha = 1;
      // health bars over heads (handy when the top bar is far away)
      for (const a of [W.a, W.b]) {
        if (a.dead) continue;
        const b = body(a), x = a.x - 34, y = b.head.y - 34;
        ctx.fillStyle = 'rgba(0,0,0,.45)'; D2.rr(ctx, x - 2, y - 2, 72, 11, 5); ctx.fill();
        ctx.fillStyle = a.hp / a.max > 0.35 ? a.color : '#ff4d6d'; D2.rr(ctx, x, y, 68 * (a.hp / a.max), 7, 3.5); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '700 15px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(a.name, a.x, y - 8);
      }
      ctx.restore();
    },
    drawCliff(x, hh, sk) {
      ctx.fillStyle = sk.cliff;
      ctx.beginPath(); ctx.moveTo(x - PW - 16, 10); ctx.lineTo(x - PW, -hh + 10); ctx.quadraticCurveTo(x - PW, -hh, x - PW + 10, -hh); ctx.lineTo(x + PW - 10, -hh); ctx.quadraticCurveTo(x + PW, -hh, x + PW, -hh + 10); ctx.lineTo(x + PW + 16, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.moveTo(x + 20, -hh); ctx.lineTo(x + PW, -hh); ctx.lineTo(x + PW + 16, 10); ctx.lineTo(x + 34, 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 3;
      for (let i = 1; i < hh / 60; i++) { ctx.beginPath(); ctx.moveTo(x - PW + 8, -hh + i * 60); ctx.lineTo(x - 10 + ((i * 37) % 40), -hh + i * 60 + 8); ctx.stroke(); }
      ctx.fillStyle = sk.grass; D2.rr(ctx, x - PW - 4, -hh - 6, PW * 2 + 8, 14, 7); ctx.fill();
    },
    drawArrow(x, y, ang, col, a) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = a;
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(20, 0); ctx.stroke();
      ctx.fillStyle = '#d9dde6'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(17, -5); ctx.lineTo(17, 5); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-34, -6); ctx.lineTo(-22, 0); ctx.lineTo(-34, 6); ctx.fill();
      ctx.restore();
    },
    drawArcher(a) {
      const skin = '#f2c9a0', pants = '#2c3046';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (a.rag) {
        const P = a.rag.pts;
        const line = (i, j, wdt, c) => { ctx.strokeStyle = c; ctx.lineWidth = wdt; ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke(); };
        line(2, 5, 8, pants); line(2, 6, 8, pants); line(1, 2, 11, a.color); line(1, 3, 6, skin); line(1, 4, 6, skin);
        ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(P[0].x, P[0].y, 12, 0, 7); ctx.fill();
        ctx.strokeStyle = a.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(P[0].x, P[0].y, 12, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        for (const s of a.stuck) { const p = s.part === 'head' ? P[0] : s.part === 'body' ? P[1] : P[2]; this.drawArrow(p.x + s.ox * 0.6, p.y + s.oy * 0.6, s.ang, s.col, 1); }
        return;
      }
      const b = body(a), d = { x: Math.cos(a.aim), y: Math.sin(a.aim) }, n = { x: -d.y, y: d.x };
      const sh = { x: b.neck.x, y: b.neck.y + 4 };
      const rec = (a.recoil || 0) * 6;
      const bowH = { x: sh.x + d.x * (28 - rec), y: sh.y + d.y * (28 - rec) };
      const pullBack = 6 + a.pull * 24;
      const drawH = { x: bowH.x - d.x * pullBack, y: bowH.y - d.y * pullBack };
      // legs
      ctx.strokeStyle = pants; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(b.hip.x, b.hip.y); ctx.lineTo(a.x - 6 * a.face, b.gy - 20); ctx.lineTo(a.x - 14 * a.face, b.gy - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b.hip.x, b.hip.y); ctx.lineTo(a.x + 8 * a.face, b.gy - 20); ctx.lineTo(a.x + 12 * a.face, b.gy - 2); ctx.stroke();
      ctx.fillStyle = '#1b1d2b'; for (const fx of [-14, 12]) { D2.rr(ctx, a.x + fx * a.face - 7, b.gy - 6, 14, 6, 3); ctx.fill(); }
      // torso
      ctx.strokeStyle = a.color; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(b.hip.x, b.hip.y); ctx.lineTo(b.neck.x, b.neck.y + 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.hip.x - 6, b.hip.y - 2); ctx.lineTo(b.hip.x + 6, b.hip.y - 2); ctx.stroke();
      // quiver
      ctx.save(); ctx.translate(b.neck.x - a.face * 8, b.neck.y + 10); ctx.rotate(-a.face * 0.5);
      ctx.fillStyle = '#7a4b2a'; D2.rr(ctx, -5, -6, 10, 30, 3); ctx.fill();
      ctx.fillStyle = a.color; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 3, -6); ctx.lineTo(i * 3 - 2, -14); ctx.lineTo(i * 3 + 2, -14); ctx.fill(); }
      ctx.restore();
      // bow
      const tipA = { x: bowH.x + n.x * 30 - d.x * 10, y: bowH.y + n.y * 30 - d.y * 10 }, tipB = { x: bowH.x - n.x * 30 - d.x * 10, y: bowH.y - n.y * 30 - d.y * 10 };
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(tipA.x, tipA.y); ctx.quadraticCurveTo(bowH.x + d.x * 14, bowH.y + d.y * 14, tipB.x, tipB.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tipA.x, tipA.y); ctx.lineTo(drawH.x, drawH.y); ctx.lineTo(tipB.x, tipB.y); ctx.stroke();
      // nocked arrow
      if (a.cd <= 0.15 || a.pull > 0) {
        ctx.save(); ctx.translate(drawH.x, drawH.y); ctx.rotate(a.aim);
        ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.stroke();
        ctx.fillStyle = '#d9dde6'; ctx.beginPath(); ctx.moveTo(50, 0); ctx.lineTo(41, -5); ctx.lineTo(41, 5); ctx.fill();
        ctx.fillStyle = a.color; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -6); ctx.lineTo(4, 0); ctx.lineTo(-8, 6); ctx.fill();
        ctx.restore();
      }
      // arms
      ctx.strokeStyle = skin; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(bowH.x, bowH.y); ctx.stroke();
      const elbow = { x: sh.x + (drawH.x - sh.x) * 0.5 - n.x * 12 * a.face, y: sh.y + (drawH.y - sh.y) * 0.5 - n.y * 12 * a.face + 6 };
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(drawH.x, drawH.y); ctx.stroke();
      // head
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(b.head.x, b.head.y, 12.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#3b2a20'; ctx.beginPath(); ctx.arc(b.head.x - a.face * 2, b.head.y - 3, 12.5, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = a.color; ctx.fillRect(b.head.x - 13, b.head.y - 5, 26, 5);
      ctx.beginPath(); ctx.moveTo(b.head.x - a.face * 12, b.head.y - 4); ctx.lineTo(b.head.x - a.face * 24, b.head.y + 2 + Math.sin(this.t * 6) * 2); ctx.lineTo(b.head.x - a.face * 22, b.head.y - 6); ctx.fill();
      ctx.fillStyle = '#1b1d2b'; ctx.beginPath(); ctx.arc(b.head.x + d.x * 6, b.head.y + 2 + d.y * 3, 2.2, 0, 7); ctx.fill();
      // arrows that hit
      for (const s of a.stuck) { const p = s.part === 'head' ? b.head : s.part === 'body' ? b.neck : b.hip; this.drawArrow(p.x + s.ox, p.y + s.oy, s.ang, s.col, 1); }
    },
  };

  game.demo();
  K.App({
    id: 'bow', title: 'Bow Duel', tag: 'ACTION · PVP', stage: S, game,
    blurb: 'Drag back, let go, and outshoot the archer across the valley. Mind the wind, go for the head, and watch them tumble off the cliff.',
    options: [{ id: 'color', label: 'ARCHER', type: 'color', choices: [{ id: '#22d67c', name: 'Green' }, { id: '#3db8ff', name: 'Blue' }, { id: '#ffd75a', name: 'Gold' }, { id: '#b44dff', name: 'Purple' }, { id: '#ff9f1c', name: 'Orange' }] }],
    modes: [
      { id: 'tour', name: 'Tournament', desc: 'Beat a ladder of better and better archers', best: () => (best.get('tour') ? K.fmt(best.get('tour')) : '') },
      { id: 'duel', name: 'Duel', desc: 'Best of 5. Party up to fight a friend, solo vs the Champion' },
    ],
    controls: [['Drag back + release', 'Aim and shoot (further = harder)'], ['<kbd>↑</kbd><kbd>↓</kbd> + hold <kbd>Space</kbd>', 'Aim and draw with the keyboard']],
    tip: 'Headshots deal 50. Wind pushes every arrow; watch the clouds and the wind arrow up top.',
    noRestartKey: true,
    loading: 'STRINGING THE BOWS…',
  });
})();
