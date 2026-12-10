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
    const Wrapped = function (opts) { const c = opts ? new AC(opts) : new AC(); ctxs.push(c); if (quiet()) { try { c.suspend(); } catch (e) {} } return c; };
    Wrapped.prototype = AC.prototype;
    window.AudioContext = Wrapped;
    if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
  }
  // silent while the doc shows, or while the player muted the game (mute button on the game page)
  const MKEY = 'tax.mute';
  let muted = false, hidden = false;
  try { muted = localStorage.getItem(MKEY) === '1'; } catch (e) {}
  function quiet() { return muted || hidden; }
  const apply = () => {
    const q = quiet();
    document.querySelectorAll('audio, video').forEach((m) => {
      if (q) { if (!m.dataset.taxMuted) m.dataset.taxMuted = m.muted ? '1' : '0'; m.muted = true; }
      else if (m.dataset.taxMuted) { m.muted = m.dataset.taxMuted === '1'; delete m.dataset.taxMuted; }
    });
    ctxs.forEach((c) => { try { q ? c.suspend() : c.resume(); } catch (e) {} });
  };
  // sounds the game adds later stay quiet too
  setInterval(() => { if (quiet()) apply(); }, 1000);
  window.TaxSound = {
    get muted() { return muted; },
    set(m) { muted = !!m; try { localStorage.setItem(MKEY, muted ? '1' : '0'); } catch (e) {} apply(); },
  };
  // the page around the frame calls this when its doc shows or hides
  window.DocsDisguise = {
    visible: false,
    external(vis) { this.visible = hidden = !!vis; apply(); },
  };
  if (muted) addEventListener('DOMContentLoaded', apply);
})();
