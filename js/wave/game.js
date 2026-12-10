// Neon Wave - an original Tax Games title. Hold to rise, let go to fall: thread a glowing arrow through
// neon tunnels, spikes, saws and pillars. Seeded levels, so a party all flies the same course.
(function () {
  'use strict';
  const K = window.KIT;
  const { clamp, lerp } = K;
  const D2 = K.D2;
  const canvas = K.$('gl');
  const S = K.Stage2D(canvas);
  const ctx = S.ctx;
  const VH = 600; // world height in units; the view scales it to fit the screen
  const ZONES = [[188, 312], [312, 188], [140, 45], [28, 330], [265, 170], [350, 60]]; // [wall hue, accent hue]
  const best = K.best('wave');
  const MODES = {
    classic: { name: 'Classic', speed: 430, d0: 0, ramp: 50000 },
    hyper: { name: 'Hyper', speed: 560, d0: 0.55, ramp: 30000 },
  };

  // ---------- level generator (seeded) ----------
  function World(seed, demo) {
    const R = K.rng(seed);
    const rnd = (a, b) => a + (b - a) * R();
    const w = { T: [], B: [], obs: [], gems: [], portals: [], genX: -1200, c: VH / 2, g: 400, demo, n: 0, zone: 0 };
    const push = () => { w.T.push({ x: w.genX, y: w.c - w.g / 2 }); w.B.push({ x: w.genX, y: w.c + w.g / 2 }); };
    // move the walls to a new centre/gap; walls never steeper than 45 degrees, so it is always flyable
    const to = (c, g, extra) => {
      const t0 = w.c - w.g / 2, b0 = w.c + w.g / 2, t1 = c - g / 2, b1 = c + g / 2;
      const L = Math.max(Math.abs(t1 - t0), Math.abs(b1 - b0)) * 1.15 + (extra || 30);
      w.genX += L; w.c = c; w.g = g; push();
    };
    const run = (L) => { w.genX += L; push(); };
    push();
    run(1900); // warm-up straight
    const portal = (kind, v) => w.portals.push({ x: w.genX + 40, kind, v, hit: false });
    const gem = (x, y) => w.gems.push({ x, y, got: false, ph: R() * 6 });

    const chunks = {
      // wide room with spikes on the floor and ceiling
      spikes(d) {
        to(clamp(VH / 2 + rnd(-40, 40), 220, 380), lerp(320, 260, d));
        const x0 = w.genX, len = rnd(900, 1300);
        run(len);
        let x = x0 + 120, side = R() < 0.5 ? 1 : -1;
        while (x < x0 + len - 120) {
          const s = rnd(34, 46 + d * 22);
          w.obs.push({ t: 'spike', x, dir: side, s, w: s * rnd(1.1, 1.6) });
          if (R() < 0.35 + d * 0.3) { const s2 = rnd(28, 40); w.obs.push({ t: 'spike', x: x + s + 10, dir: side, s: s2, w: s2 * 1.3 }); }
          gem(x, w.c - side * (w.g * 0.1));
          x += rnd(170, 260) - d * 40; side = -side;
        }
      },
      // the signature zigzag tunnel: follow the turns
      zigzag(d, k) {
        k = k || 1;
        const g = k === 1 ? lerp(150, 98, d) : lerp(104, 78, d);
        const m = g / 2 + 34;
        to(clamp(w.c, m, VH - m), g, 60);
        let dir = R() < 0.5 ? 1 : -1;
        const legs = Math.round(rnd(6, 10 + d * 6));
        for (let i = 0; i < legs; i++) {
          let dx = k === 1 ? rnd(95, 220) - d * 20 : rnd(52, 112) - d * 10;
          let nc = w.c + dir * dx * k;
          if (nc < m || nc > VH - m) { dir = -dir; nc = w.c + dir * dx * k; if (nc < m || nc > VH - m) { dx = Math.abs((dir > 0 ? VH - m : m) - w.c) / k; nc = w.c + dir * dx * k; } }
          w.genX += Math.max(dx, 8); w.c = nc; push();
          if (i % 2 === 1) gem(w.genX, w.c);
          dir = -dir;
        }
        to(w.c, g + 40, 40);
      },
      // the corridor drifts up and down at a gentle angle, spikes lurk on the walls
      drift(d) {
        to(clamp(w.c, 230, 370), lerp(240, 190, d));
        for (let i = 0; i < 3; i++) {
          const dir = w.c > VH / 2 ? -1 : 1, dx = rnd(380, 560), slope = rnd(0.3, 0.55);
          const x0 = w.genX;
          w.genX += dx; w.c = clamp(w.c + dir * dx * slope, w.g / 2 + 30, VH - w.g / 2 - 30); push();
          const sx = x0 + dx * rnd(0.3, 0.7);
          w.obs.push({ t: 'spike', x: sx, dir: R() < 0.5 ? 1 : -1, s: rnd(30, 40 + d * 14), w: 46 });
          gem(x0 + dx * 0.5, null);
        }
      },
      // spinning saws in an open room; at higher levels some of them bob up and down
      saws(d) {
        to(VH / 2, 380);
        const x0 = w.genX, len = rnd(1000, 1400);
        run(len);
        let x = x0 + 200, up = R() < 0.5;
        while (x < x0 + len - 160) {
          const r = rnd(34, 46 + d * 12);
          const y = up ? VH / 2 - rnd(30, 95) : VH / 2 + rnd(30, 95);
          w.obs.push({ t: 'saw', x, y, r, bob: R() < d * 0.8 ? rnd(30, 60) : 0, ph: R() * 6, sp: rnd(2, 4) * (R() < 0.5 ? 1 : -1) });
          gem(x, up ? y + r + 60 : y - r - 60);
          x += rnd(250, 360) - d * 50; up = !up;
        }
      },
      // pillars from the roof and the floor: slalom through
      pillars(d) {
        to(VH / 2, 380);
        const x0 = w.genX, len = rnd(1100, 1500);
        run(len);
        let x = x0 + 220, top = R() < 0.5;
        while (x < x0 + len - 160) {
          const h = 380 * rnd(0.56, 0.6 + d * 0.06), pw = rnd(34, 50);
          const t = VH / 2 - 190, b = VH / 2 + 190;
          w.obs.push({ t: 'block', x, y: top ? t - 40 : b - h, w: pw, h: h + 40, top });
          gem(x + pw / 2, top ? b - 45 : t + 45);
          x += rnd(280, 360) - d * 45; top = !top;
        }
      },
      // the tiny wave: smaller, twice as steep, through a tight tunnel
      mini(d) {
        portal('mini', 1);
        run(140);
        this.zigzag(d, 2);
        portal('mini', 0);
        run(160);
      },
    };
    const order = ['zigzag', 'spikes', 'saws', 'zigzag', 'pillars', 'drift', 'zigzag', 'mini', 'saws', 'spikes'];
    w.ensure = (x, diff) => {
      while (w.genX < x) {
        const d = diff(w.genX);
        let pick;
        if (demo) pick = R() < 0.6 ? 'zigzag' : 'drift';
        else if (w.n < 1) pick = 'zigzag';
        else pick = order[Math.floor(R() * order.length)];
        if (pick === 'mini' && d < 0.2) pick = 'zigzag';
        if (demo && pick === 'drift') { to(clamp(w.c, 230, 370), 220); for (let i = 0; i < 2; i++) { const dir = w.c > VH / 2 ? -1 : 1, dx = rnd(380, 520); w.genX += dx; w.c = clamp(w.c + dir * dx * 0.4, 140, VH - 140); push(); } }
        else chunks[pick](d);
        w.n++;
        if (!demo && w.n % 4 === 0) { run(120); portal('speed', 1 + Math.min(0.5, w.n * 0.03)); w.zone++; portal('zone', w.zone); }
        run(rnd(60, 140));
      }
    };
    return w;
  }
  // wall height at x (binary search on the polyline)
  function edge(arr, x) {
    let lo = 0, hi = arr.length - 1;
    if (x <= arr[0].x) return arr[0].y;
    if (x >= arr[hi].x) return arr[hi].y;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m].x <= x) lo = m; else hi = m; }
    const a = arr[lo], b = arr[hi];
    return a.y + (b.y - a.y) * ((x - a.x) / (b.x - a.x || 1));
  }
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  };

  const game = {
    w: null, st: null, parts: [], shake: 0, t: 0, view: { s: 1, W: 1000, camX: 0 },
    hue: 188, hue2: 312, pulse: 0,
    attempts: K.store.get('wave.attempts', 0),

    newRun(seed, mode, demo) {
      const M = MODES[mode] || MODES.classic;
      this.M = M;
      this.w = World(seed, demo);
      this.st = { x: 0, y: VH / 2, vy: 0, hold: false, mini: 0, spd: M.speed, mul: 1, dead: false, deadT: 0, gems: 0, trail: [], score: 0, topMul: 1, zone: 0, flip: 0 };
      this.parts = [];
      this.diff = (x) => clamp(M.d0 + x / M.ramp, 0, 1);
    },
    start(mode) {
      this.mode = mode;
      const seed = this.app.netSeed || ((Math.random() * 1e9) | 0);
      this.newRun(seed, mode, false);
      this.attempts++; K.store.set('wave.attempts', this.attempts);
      const b = best.get(mode);
      this.best = b || 0;
      this.app.hud.innerHTML = `
        <div class="k-tl"><div class="k-label">SCORE</div><div class="k-big" id="wvScore">0</div><div class="wv-sub" id="wvBest">${b ? 'BEST ' + K.fmt(b) : 'NO RECORD YET'}</div></div>
        <div class="k-tr"><div class="k-label">SPEED</div><div class="k-mid" id="wvSpd">x1.0</div><div class="wv-sub" id="wvGems">◆ 0</div></div>
        <div class="wv-prog"><i id="wvProg"></i></div>`;
      this.el = { score: K.$('wvScore'), spd: K.$('wvSpd'), gems: K.$('wvGems'), prog: K.$('wvProg') };
      this.bestX = K.store.get('wave.bestx.' + mode, 0);
      this.shown = {};
      this.app.pop('ATTEMPT ' + this.attempts, mode === 'hyper' ? 'HYPER MODE' : 'HOLD TO RISE · LET GO TO FALL');
      this.mNext = 0;
    },
    leave() { this.demo(); },
    demo() { this.newRun(7 + ((Math.random() * 1e6) | 0), 'classic', true); this.isDemo = true; },

    holding() { const k = this.app.keys; return !!(k.Space || k.ArrowUp || k.KeyW || this.app.mouse.down); },
    sim(dt, auto) {
      const s = this.st, w = this.w;
      if (s.dead) { s.deadT += dt; return; }
      const k = s.mini ? 2 : 1;
      s.spd = this.M.speed * s.mul;
      let hold;
      if (auto) {
        // demo pilot: aim for the middle of the tunnel a little ahead
        const ax = s.x + 26, mid = (edge(w.T, ax) + edge(w.B, ax)) / 2;
        hold = s.y > mid + 9 ? true : s.y < mid - 9 ? false : s.hold;
      } else hold = this.holding();
      if (hold !== s.hold) { s.hold = hold; s.flip = 1; }
      s.vy = (hold ? -1 : 1) * s.spd * k;
      s.x += s.spd * dt;
      s.y += s.vy * dt;
      w.ensure(s.x + 2600, this.diff);
      s.trail.push(s.x, s.y);
      if (s.trail.length > 400) s.trail.splice(0, s.trail.length - 400);
      if (auto) { s.y = clamp(s.y, edge(w.T, s.x) + 8, edge(w.B, s.x) - 8); return; }
      // portals
      for (const p of w.portals) if (!p.hit && s.x >= p.x) {
        p.hit = true;
        if (p.kind === 'mini') { s.mini = p.v; K.Audio.whoosh(); if (p.v) this.app.pop('MINI', 'tiny + steep'); }
        if (p.kind === 'speed' && p.v > s.mul + 0.001) { s.mul = p.v; s.topMul = Math.max(s.topMul, p.v); this.app.pop('SPEED UP', 'x' + p.v.toFixed(1)); K.Audio.chime(1); this.app.flash('#ffffff', 0.12); }
        if (p.kind === 'zone') s.zone = p.v;
      }
      // gems
      const r = s.mini ? 4.5 : 7;
      for (const g of w.gems) if (!g.got && Math.abs(g.x - s.x) < 22) {
        const gy = g.y == null ? (edge(w.T, g.x) + edge(w.B, g.x)) / 2 : g.y;
        if (Math.abs(gy - s.y) < 22) { g.got = true; s.gems++; K.Audio.coin(); this.burst(g.x, gy, 12, this.hue2, 160); }
      }
      // walls: flat floors and ceilings are safe to slide along, slopes are deadly
      const hr = r * 0.8;
      const slope = (arr) => Math.abs(edge(arr, s.x + 6) - edge(arr, s.x - 6)) / 12;
      const tY = edge(w.T, s.x), bY = edge(w.B, s.x);
      s.slide = 0;
      if (s.y - hr < tY && slope(w.T) < 0.2) { s.y = tY + hr; s.slide = -1; }
      if (s.y + hr > bY && slope(w.B) < 0.2) { s.y = bY - hr; s.slide = 1; }
      for (const dx of [-hr, 0, hr]) {
        if (s.y - hr < edge(w.T, s.x + dx) - (s.slide < 0 ? 1.5 : 0) || s.y + hr > edge(w.B, s.x + dx) + (s.slide > 0 ? 1.5 : 0)) return this.die();
      }
      if (s.slide && Math.random() < 0.5) this.parts.push({ x: s.x - 4, y: s.y + s.slide * hr, vx: -120 - Math.random() * 160, vy: -s.slide * (40 + Math.random() * 90), life: 0.25 + Math.random() * 0.2, hue: this.hue2, s: 1.5 + Math.random() * 2, rot: 0 });
      for (const o of w.obs) {
        if (o.x > s.x + 80) break;
        if (o.t === 'spike') {
          if (Math.abs(o.x - s.x) > o.w) continue;
          const base = o.dir > 0 ? edge(w.B, o.x) : edge(w.T, o.x), tip = base - o.dir * o.s;
          const lx = o.x - o.w / 2, rx = o.x + o.w / 2;
          const yl = o.dir > 0 ? edge(w.B, lx) : edge(w.T, lx), yr = o.dir > 0 ? edge(w.B, rx) : edge(w.T, rx);
          if (segDist(s.x, s.y, lx, yl, o.x, tip) < hr || segDist(s.x, s.y, o.x, tip, rx, yr) < hr) return this.die();
        } else if (o.t === 'saw') {
          const oy = o.y + (o.bob ? Math.sin(this.t * 2 + o.ph) * o.bob : 0);
          if (Math.hypot(s.x - o.x, s.y - oy) < o.r * 0.92 + hr) return this.die();
        } else if (o.t === 'block') {
          const cx = clamp(s.x, o.x, o.x + o.w), cy = clamp(s.y, o.y, o.y + o.h);
          if (Math.hypot(s.x - cx, s.y - cy) < hr) return this.die();
        }
      }
      s.score = Math.floor(s.x / 20) + s.gems * 25;
    },
    die() {
      const s = this.st;
      s.dead = true; s.deadT = 0;
      this.shake = 1;
      this.burst(s.x, s.y, 46, this.hue, 420);
      this.burst(s.x, s.y, 20, 0, 300, true);
      K.Audio.crash();
      this.app.flash(D2.hsl(this.hue, 100, 70), 0.35);
    },
    burst(x, y, n, hue, sp, white) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = sp * (0.25 + Math.random());
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.7, max: 1.2, hue, white, s: 2 + Math.random() * 4, rot: Math.random() * 6 });
      }
    },
    step(dt) {
      this.t += dt;
      this.sim(dt, false);
      const s = this.st;
      if (s.dead && s.deadT > 1.0 && this.app.state === 'play') this.finishRun();
    },
    finishRun() {
      const s = this.st, mode = this.mode;
      const nb = best.submit(mode, s.score);
      if (s.x > this.bestX) K.store.set('wave.bestx.' + mode, Math.round(s.x));
      this.app.finish({
        kicker: 'CRASHED', newBest: nb, title: 'Neon Wave · ' + MODES[mode].name, big: K.fmt(s.score),
        sub: nb ? 'A new personal record!' : this.best ? (s.score >= this.best * 0.8 ? 'So close to your best of ' + K.fmt(this.best) : 'Your best is ' + K.fmt(this.best)) : 'Press SPACE to fly again',
        cells: [['DISTANCE', K.fmt(s.x / 20) + ' m'], ['GEMS', s.gems], ['TOP SPEED', 'x' + s.topMul.toFixed(1)], ['ATTEMPT', this.attempts]],
      });
    },
    idle(dt) {
      this.t += dt;
      if (this.app.state === 'menu') {
        if (!this.isDemo || !this.w) this.demo();
        const n = Math.min(6, Math.ceil(dt / (1 / 120)));
        for (let i = 0; i < n; i++) this.sim(dt / n, true);
      }
      this.tickParts(dt);
    },
    tickParts(dt) {
      for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy = p.vy * 0.97 + 260 * dt; p.life -= dt; p.rot += dt * 8; }
      this.parts = this.parts.filter((p) => p.life > 0);
      this.shake = Math.max(0, this.shake - dt * 2.5);
    },
    frame(rdt) {
      this.isDemo = false;
      this.tickParts(rdt);
      this.music();
      const s = this.st;
      // HUD (only touch the DOM when a value changes)
      const set = (k, v) => { if (this.shown[k] !== v) { this.shown[k] = v; this.el[k].textContent = v; } };
      set('score', K.fmt(s.score)); set('spd', 'x' + s.mul.toFixed(1)); set('gems', '◆ ' + s.gems);
      const goal = Math.max(this.best, 1);
      const p = clamp(s.score / goal, 0, 1);
      if (this.shown.p !== p) { this.shown.p = p; this.el.prog.style.width = (this.best ? p * 100 : 0) + '%'; this.el.prog.classList.toggle('done', this.best > 0 && s.score >= this.best); }
      if (this.best && s.score >= this.best && !this.passed) { this.passed = true; this.app.pop('NEW RECORD!', 'keep going'); K.Audio.fanfare(); }
      if (!this.best || s.score < this.best) this.passed = false;
    },

    // ---------- music: a little synthwave loop, only when sound is on ----------
    music() {
      const A = K.Audio;
      if (!A.ready || !A.on || !A.ctx || this.st.dead) return;
      const c = A.ctx, bpm = 124 + Math.round((this.st.mul - 1) * 40), s16 = 60 / bpm / 4;
      if (!this.mNext || this.mNext < c.currentTime) { this.mNext = c.currentTime + 0.06; this.mStep = 0; }
      const roots = [55, 43.65, 49, 41.2]; // A, F, G, E
      while (this.mNext < c.currentTime + 0.14) {
        const i = this.mStep, when = this.mNext - c.currentTime, bar = Math.floor(i / 16) % 4, root = roots[bar];
        if (i % 4 === 0) A.tone(150, 0.22, 'sine', 0.55, when, 42);
        if (i % 4 === 2) this.hat(when, 0.09);
        if (i % 2 === 1) this.hat(when, 0.03);
        if (i % 8 === 4) this.snare(when);
        if (i % 2 === 0) A.tone(root * (i % 4 === 2 ? 2 : 1), 0.2, 'triangle', 0.16, when);
        const arp = [4, 3, 2, 3, 1, 3, 2, 3][i % 8], mult = [1, 1.19, 1.5, 2, 2.38][arp];
        if (this.st.mul > 1.05 || i % 2 === 0) A.tone(root * 4 * mult, 0.12, 'square', 0.018, when);
        this.mNext += s16; this.mStep++;
      }
    },
    hat(when, vol) {
      const A = K.Audio, c = A.ctx, t = c.currentTime + when;
      const s = c.createBufferSource(); s.buffer = A.noise;
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(f); f.connect(g); g.connect(A.master); s.start(t, Math.random()); s.stop(t + 0.07);
    },
    snare(when) {
      const A = K.Audio, c = A.ctx, t = c.currentTime + when;
      const s = c.createBufferSource(); s.buffer = A.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
      const g = c.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      s.connect(f); f.connect(g); g.connect(A.master); s.start(t, Math.random()); s.stop(t + 0.2);
      A.tone(220, 0.08, 'triangle', 0.12, when, 140);
    },

    // ---------- multiplayer: everyone flies the same seeded course, friends show as ghosts ----------
    netState() { const s = this.st; return s ? { x: Math.round(s.x), y: Math.round(s.y), m: s.mini, d: s.dead ? 1 : 0 } : null; },
    netScore() { const s = this.st; return s ? { v: s.score, txt: K.fmt(s.score) } : null; },
    netRender() {},

    // ---------- drawing ----------
    render() {
      if (!this.w) this.demo();
      const W = S.w, H = S.h, w = this.w;
      const s = this.st;
      const sc = Math.min(H / VH, W / 520);
      const vw = W / sc, offY = (H / sc - VH) / 2;
      const camX = s.x - vw * 0.3;
      // zone colours ease toward the current zone
      const z = ZONES[s.zone % ZONES.length];
      const hd = ((z[0] - this.hue + 540) % 360) - 180, hd2 = ((z[1] - this.hue2 + 540) % 360) - 180;
      this.hue = (this.hue + hd * 0.03 + 360) % 360; this.hue2 = (this.hue2 + hd2 * 0.03 + 360) % 360;
      const h1 = this.hue, h2 = this.hue2;
      // beat pulse: follows the music clock when sound is on
      const A = K.Audio, bt = A.ready && A.ctx ? A.ctx.currentTime : this.t;
      const beat = (bt * (124 + (s.mul - 1) * 40)) / 60;
      const pulse = Math.pow(1 - (beat % 1), 3);

      ctx.save();
      // background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, D2.hsl(h1, 70, 7)); bg.addColorStop(0.5, D2.hsl(h2, 60, 10 + pulse * 3)); bg.addColorStop(1, D2.hsl(h1, 70, 6));
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // shake
      if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 16 * this.shake, (Math.random() - 0.5) * 16 * this.shake);
      ctx.scale(sc, sc);
      ctx.translate(0, offY);
      // far parallax: a perspective grid floor + sun
      this.drawBackdrop(camX, vw, h1, h2, pulse);
      ctx.translate(-camX, 0);
      const x0 = camX - 60, x1 = camX + vw + 60;

      // solid walls with a striped fill and neon edges
      const wallPath = (arr, top) => {
        ctx.beginPath();
        const yEdge = top ? -offY - 20 : VH + offY + 20;
        ctx.moveTo(x0, yEdge);
        ctx.lineTo(x0, edge(arr, x0));
        for (const p of arr) if (p.x > x0 && p.x < x1) ctx.lineTo(p.x, p.y);
        ctx.lineTo(x1, edge(arr, x1));
        ctx.lineTo(x1, yEdge);
        ctx.closePath();
      };
      const edgeLine = (arr) => () => { ctx.beginPath(); ctx.moveTo(x0, edge(arr, x0)); for (const p of arr) if (p.x > x0 && p.x < x1) ctx.lineTo(p.x, p.y); ctx.lineTo(x1, edge(arr, x1)); };
      // spikes
      for (const o of w.obs) {
        if (o.x < x0 - 80 || o.x > x1 + 80) continue;
        if (o.t === 'spike') {
          const arr = o.dir > 0 ? w.B : w.T, lx = o.x - o.w / 2, rx = o.x + o.w / 2, tip = edge(arr, o.x) - o.dir * o.s;
          const path = () => { ctx.beginPath(); ctx.moveTo(lx, edge(arr, lx) + o.dir * 4); ctx.lineTo(o.x, tip); ctx.lineTo(rx, edge(arr, rx) + o.dir * 4); };
          path(); ctx.closePath(); ctx.fillStyle = D2.hsl(h2, 70, 14); ctx.fill();
          D2.glow(ctx, path, D2.hsl(h2, 100, 62), 2.5, D2.hsl(h2, 100, 90));
        } else if (o.t === 'saw') {
          const oy = o.y + (o.bob ? Math.sin(this.t * 2 + o.ph) * o.bob : 0), a = this.t * o.sp;
          const teeth = 12, path = () => {
            ctx.beginPath();
            for (let i = 0; i <= teeth * 2; i++) { const ang = a + (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? o.r * 0.78 : o.r; ctx.lineTo(o.x + Math.cos(ang) * rr, oy + Math.sin(ang) * rr); }
            ctx.closePath();
          };
          path(); ctx.fillStyle = D2.hsl(h2, 60, 12); ctx.fill();
          D2.glow(ctx, path, D2.hsl(h2, 100, 62), 2.5, D2.hsl(h2, 100, 92));
          ctx.beginPath(); ctx.arc(o.x, oy, o.r * 0.28, 0, 7); ctx.fillStyle = D2.hsl(h2, 100, 70, 0.8); ctx.fill();
        } else if (o.t === 'block') {
          const path = () => { ctx.beginPath(); ctx.rect(o.x, o.y, o.w, o.h); };
          path(); ctx.fillStyle = D2.hsl(h1, 55, 11); ctx.fill();
          D2.glow(ctx, path, D2.hsl(h1, 100, 60), 3, D2.hsl(h1, 100, 88));
          // warning chevrons on the tip
          ctx.fillStyle = D2.hsl(h2, 100, 65, 0.85);
          const ty = o.top ? o.y + o.h - 14 : o.y + 6;
          for (let i = 0; i < 2; i++) { ctx.beginPath(); const yy = ty + (o.top ? -i * 10 : i * 10); ctx.moveTo(o.x + 8, yy); ctx.lineTo(o.x + o.w / 2, yy + (o.top ? 7 : -7) + 7); ctx.lineTo(o.x + o.w - 8, yy); ctx.lineTo(o.x + o.w - 8, yy + 3); ctx.lineTo(o.x + o.w / 2, yy + (o.top ? 7 : -7) + 10); ctx.lineTo(o.x + 8, yy + 3); ctx.fill(); }
        }
      }
      for (const [arr, top] of [[w.T, true], [w.B, false]]) {
        wallPath(arr, top);
        ctx.fillStyle = D2.hsl(h1, 55, 9); ctx.fill();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = D2.hsl(h1, 80, 40, 0.16); ctx.lineWidth = 2;
        ctx.beginPath();
        const st0 = Math.floor(x0 / 28) * 28;
        for (let x = st0; x < x1 + VH; x += 28) { ctx.moveTo(x, -offY - 20); ctx.lineTo(x - VH - offY * 2, VH + offY + 20); }
        ctx.stroke();
        ctx.restore();
        D2.glow(ctx, edgeLine(arr), D2.hsl(h1, 100, 60), 3, D2.hsl(h1, 100, 88));
      }
      // portals
      for (const p of w.portals) {
        if (p.x < x0 - 60 || p.x > x1 + 60 || p.kind === 'zone') continue;
        const cy = (edge(w.T, p.x) + edge(w.B, p.x)) / 2, hgt = (edge(w.B, p.x) - edge(w.T, p.x)) * 0.42;
        const col = p.kind === 'speed' ? 50 : p.v ? 300 : 140;
        const path = () => { ctx.beginPath(); ctx.ellipse(p.x, cy, 16, hgt, 0, 0, 7); };
        D2.glow(ctx, path, D2.hsl(col, 100, 60), 4, '#fff');
        ctx.save(); ctx.fillStyle = D2.hsl(col, 100, 92); ctx.font = '900 italic 18px Rubik, sans-serif'; ctx.textAlign = 'center';
        if (p.kind === 'speed') for (let i = 0; i < 3; i++) { const xx = p.x - 34 + i * 12; ctx.beginPath(); ctx.moveTo(xx, cy - 9); ctx.lineTo(xx + 9, cy); ctx.lineTo(xx, cy + 9); ctx.lineTo(xx + 4, cy); ctx.closePath(); ctx.fill(); }
        else ctx.fillText(p.v ? 'MINI' : 'BIG', p.x, cy - hgt - 10);
        ctx.restore();
      }
      // gems
      for (const g of w.gems) {
        if (g.got || g.x < x0 || g.x > x1) continue;
        const gy = g.y == null ? (edge(w.T, g.x) + edge(w.B, g.x)) / 2 : g.y;
        const sz = 7 + Math.sin(this.t * 4 + g.ph) * 1.2;
        const path = () => { ctx.beginPath(); ctx.moveTo(g.x, gy - sz * 1.3); ctx.lineTo(g.x + sz, gy); ctx.lineTo(g.x, gy + sz * 1.3); ctx.lineTo(g.x - sz, gy); ctx.closePath(); };
        path(); ctx.fillStyle = D2.hsl(h2, 100, 80); ctx.fill();
        D2.glow(ctx, path, D2.hsl(h2, 100, 65), 1.5, '#fff');
      }
      // personal best marker
      if (this.bestX && !this.isDemo) {
        const bx = this.bestX;
        if (bx > x0 && bx < x1) {
          ctx.save(); ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(255,215,90,.7)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(bx, edge(w.T, bx)); ctx.lineTo(bx, edge(w.B, bx)); ctx.stroke(); ctx.restore();
          ctx.fillStyle = '#ffd75a'; ctx.font = '900 italic 16px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BEST', bx, edge(w.T, bx) + 22);
        }
      }
      // friends' ghosts (same seed in a party)
      for (const [, p] of this.app.peers) {
        if (!p.s || p.s.d) continue;
        ctx.save(); ctx.globalAlpha = 0.55;
        this.drawArrow(p.s.x, p.s.y, 1, p.s.m, p.color || '#fff', 0);
        ctx.fillStyle = '#fff'; ctx.font = '700 12px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.name || '', p.s.x, p.s.y - 18);
        ctx.restore();
      }
      // trail + player
      if (!s.dead || s.deadT < 0.05) {
        const tr = s.trail;
        if (tr.length > 4) {
          const path = () => { ctx.beginPath(); ctx.moveTo(tr[0], tr[1]); for (let i = 2; i < tr.length; i += 2) if (tr[i] > x0 - 40) ctx.lineTo(tr[i], tr[i + 1]); };
          D2.glow(ctx, path, D2.hsl(h2, 100, 62), s.mini ? 3 : 5, D2.hsl(h2, 100, 92));
        }
        this.drawArrow(s.x, s.y, s.slide ? 0 : s.hold ? -1 : 1, s.mini, D2.hsl(h2, 100, 70), s.flip);
        s.flip = Math.max(0, s.flip - 0.15);
      }
      // particles
      ctx.globalCompositeOperation = 'lighter';
      for (const p of this.parts) {
        const a = clamp(p.life / 0.6, 0, 1);
        ctx.fillStyle = p.white ? `rgba(255,255,255,${a})` : D2.hsl(p.hue, 100, 65, a);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); ctx.restore();
      }
      ctx.restore();
      // vignette
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    },
    drawArrow(x, y, dir, mini, color, flip) {
      const k = mini ? 2 : 1, ang = Math.atan2(dir * k, 1), sz = (mini ? 9 : 14) * (1 + (flip || 0) * 0.25);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.shadowColor = color; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.8, -sz * 0.7); ctx.lineTo(-sz * 0.4, 0); ctx.lineTo(-sz * 0.8, sz * 0.7); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.shadowBlur = 0; ctx.lineWidth = 2.5; ctx.strokeStyle = color; ctx.stroke();
      ctx.restore();
    },
    drawBackdrop(camX, vw, h1, h2, pulse) {
      // retro sun
      const sx = vw * 0.68, sy = VH * 0.52, sr = 150;
      const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
      sg.addColorStop(0, D2.hsl(h2, 100, 70, 0.55)); sg.addColorStop(1, D2.hsl(h1, 100, 55, 0.05));
      ctx.save();
      ctx.beginPath(); ctx.arc(sx, sy, sr * (1 + pulse * 0.02), 0, 7); ctx.fillStyle = sg; ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 7; i++) { const yy = sy + 10 + i * 20; ctx.fillRect(sx - sr, yy, sr * 2, 3 + i * 1.6); }
      ctx.restore();
      // far skyline bars that bounce on the beat
      ctx.save();
      const off = (camX * 0.15) % 60;
      ctx.fillStyle = D2.hsl(h1, 80, 45, 0.1);
      for (let i = -1; i < vw / 60 + 2; i++) {
        const xi = Math.floor(camX * 0.15 / 60) + i, hh = 60 + ((xi * 7919) % 97) * 1.6 + pulse * 18 * ((xi % 3) === 0);
        ctx.fillRect(i * 60 - off, VH * 0.5 - hh / 2, 34, hh);
      }
      // perspective grid
      ctx.strokeStyle = D2.hsl(h2, 100, 60, 0.13 + pulse * 0.08); ctx.lineWidth = 1.5;
      ctx.beginPath();
      const hz = VH * 0.5, gx = (camX * 0.5) % 80;
      for (let i = -12; i < 24; i++) { const x = vw / 2 + (i * 80 - gx - vw / 2); ctx.moveTo(vw / 2 + (x - vw / 2) * 0.15, hz); ctx.lineTo(x * 1.6 - vw * 0.3, VH + 120); }
      for (let i = 1; i < 9; i++) { const y = hz + Math.pow(i / 8, 2) * (VH * 0.6); ctx.moveTo(-200, y); ctx.lineTo(vw + 200, y); }
      ctx.stroke();
      ctx.restore();
    },
  };

  game.demo();
  K.App({
    id: 'wave', title: 'Neon Wave', tag: 'ARCADE · REFLEX', stage: S, game,
    blurb: 'Hold to rise, let go to fall. Thread your arrow through neon tunnels, spikes and saws. One touch and it\'s over.',
    modes: [
      { id: 'classic', name: 'Classic', desc: 'Starts chill, gets brutal', best: () => (best.get('classic') ? K.fmt(best.get('classic')) : '') },
      { id: 'hyper', name: 'Hyper', desc: 'Fast and tight from the first second', best: () => (best.get('hyper') ? K.fmt(best.get('hyper')) : '') },
    ],
    controls: [['<kbd>Space</kbd> / <kbd>↑</kbd> / click', 'Hold to fly up, let go to dive'], ['<kbd>R</kbd>', 'Instant retry']],
    tip: 'Tap in rhythm through the zigzags. Diamonds are worth 25 points each.',
    loading: 'TUNING THE NEON…',
  });
})();
