/* Synthesised wooden footsteps and a finish bell. No audio files. */
(function (g) {
  let ctx = null, on = true, last = 0; try { on = localStorage.getItem('derby-sound') !== 'off'; } catch (e) {}
  const ready = () => { if (!on) return null; if (!ctx) { const A = g.AudioContext || g.webkitAudioContext; if (!A) return null; ctx = new A(); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(f, t, len, vol, type) { const c = ctx, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (type === 'triangle') o.frequency.exponentialRampToValueAtTime(f * 0.6, t + len); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(v).connect(c.destination); o.start(t); o.stop(t + len); }
  g.Sound = {
    get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('derby-sound', on ? 'on' : 'off'); } catch (e) {} if (!on && ctx) { ctx.close(); ctx = null; } return on; },
    unlock: ready,
    step(name) { if (!on || !ctx) return; const t = ctx.currentTime; if (t - last < 0.022) return; last = t; tone(170 + (name.charCodeAt(0) - 65) * 17, t, 0.06, 0.05, 'triangle'); },
    bell(big) { if (!on || !ctx) return; const t = ctx.currentTime; for (const [f, v] of big ? [[880, .12], [1320, .07], [2217, .04]] : [[1175, .035]]) tone(f, t, big ? 1.1 : 0.35, v, 'sine'); },
    fall() { if (!on || !ctx) return; tone(95, ctx.currentTime, 0.18, 0.14, 'triangle'); },
  };
})(self);
