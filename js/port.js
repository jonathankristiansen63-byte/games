// Tax Games bridge for the open-source games in ports/. Loaded first in each one's index.html.
// - the panic key (O, or what's set in Settings) shows the doc over the whole Tax Games tab, like in our own games
// - while the doc shows, the game's sound is muted
// - the original authors' analytics were removed; these no-op stubs keep their code from breaking
(function () {
  'use strict';
  window.gtag = window.gtag || function () {};
  window.ga = window.ga || function () {};
  window._gaq = window._gaq || [];

  const host = () => { try { const p = window.parent; return p !== window && p.TAX_HOST && p.DocsDisguise ? p.DocsDisguise : null; } catch (e) { return null; } };
  addEventListener('keydown', (e) => {
    const h = host(); if (!h || !h.isPanic || !h.isPanic(e)) return;
    e.preventDefault(); e.stopImmediatePropagation(); h.toggle();
  }, true);

  // remember every Web Audio context the game makes, so it can be paused
  const ctxs = [];
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const Wrapped = function (opts) { const c = opts ? new AC(opts) : new AC(); ctxs.push(c); return c; };
    Wrapped.prototype = AC.prototype;
    window.AudioContext = Wrapped;
    if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
  }
  // the page around the frame calls this when its doc shows or hides
  window.DocsDisguise = {
    visible: false,
    external(vis) {
      this.visible = !!vis;
      document.querySelectorAll('audio, video').forEach((m) => {
        if (vis) { m.dataset.taxMuted = m.muted ? '1' : '0'; m.muted = true; }
        else if (m.dataset.taxMuted) { m.muted = m.dataset.taxMuted === '1'; delete m.dataset.taxMuted; }
      });
      ctxs.forEach((c) => { try { vis ? c.suspend() : c.resume(); } catch (e) {} });
    },
  };
})();
