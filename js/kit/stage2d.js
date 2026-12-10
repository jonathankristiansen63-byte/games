// Tax Games kit: a 2D canvas "stage" for the flat games (Neon Wave, Bow Duel, Pool, board games...).
// K.App wants stage.renderer.domElement (the canvas) and calls stage.onResize; the game draws in render().
// Also turns touches on the canvas into the mouse events the kit listens for, so phones and tablets work.
(function () {
  'use strict';
  const K = window.KIT;
  K.Stage2D = function (canvas) {
    const ctx = canvas.getContext('2d');
    const st = { renderer: { domElement: canvas }, canvas, ctx, w: 1, h: 1, dpr: 1, onResize: null, render() {} };
    function fit() {
      st.dpr = Math.min(window.devicePixelRatio || 1, 2);
      st.w = canvas.clientWidth || innerWidth; st.h = canvas.clientHeight || innerHeight;
      canvas.width = Math.round(st.w * st.dpr); canvas.height = Math.round(st.h * st.dpr);
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      if (st.onResize) st.onResize();
      if (st.resized) st.resized();
    }
    addEventListener('resize', fit);
    fit();
    // touch -> mouse (the kit only listens for mouse events)
    const fake = (type, t, target) => {
      const e = new MouseEvent(type, { clientX: t.clientX, clientY: t.clientY, button: 0, buttons: type === 'mouseup' ? 0 : 1, bubbles: true, cancelable: true });
      (target || canvas).dispatchEvent(e);
    };
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; fake('mousemove', t, window); fake('mousedown', t); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { e.preventDefault(); fake('mousemove', e.changedTouches[0], window); }, { passive: false });
    const end = (e) => { e.preventDefault(); fake('mouseup', e.changedTouches[0], window); };
    canvas.addEventListener('touchend', end, { passive: false });
    canvas.addEventListener('touchcancel', end, { passive: false });
    return st;
  };

  // small drawing helpers shared by the 2D games
  K.D2 = {
    rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); },
    hsl: (h, s, l, a) => `hsla(${h},${s}%,${l}%,${a == null ? 1 : a})`,
    // a line with a soft neon glow: wide faint passes under a thin bright core
    glow(ctx, draw, color, width, core) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.12; ctx.lineWidth = width * 4; draw(); ctx.stroke();
      ctx.globalAlpha = 0.25; ctx.lineWidth = width * 2; draw(); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = width; ctx.strokeStyle = core || color; draw(); ctx.stroke();
      ctx.restore();
    },
  };
})();
