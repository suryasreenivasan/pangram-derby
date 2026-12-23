/* Decides how to draw: in 3D where the device can, in flat 2D where it can't or when asked to.
   The 3D code (js/gfx/, three.js) is only downloaded when it is going to be used. */
(function (g) {
  const CHOICES = { auto: 'Automatic', high: 'High', medium: 'Medium', low: 'Low', flat: 'Flat (2D)' };
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const asked = new URLSearchParams(location.search).get('gfx'), pick = asked === '2d' ? 'flat' : CHOICES[asked] ? asked : store.get('derby-gfx');
  const listeners = []; let choice = CHOICES[pick] ? pick : 'auto', stage = null, begun = 0, dead = false, lost = 0, broke = false;
  /* Without a real graphics chip 3D would crawl, so look before downloading anything. */
  function able() {
    try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false; const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; return choice !== 'auto' || !/swiftshader|basic render|llvmpipe|software/i.test(n); } catch (e) { return false; }
  }
  const tell = () => { const c = document.documentElement.classList; c.toggle('is3d', G.on); c.toggle('opening', G.waiting); for (const f of listeners) f(); };
  function fail(why) { dead = true; stage = null; broke = !!why; if (why) console.warn('3D view unavailable, using the flat one:', why.message || why); tell(); }
  /* A busy computer can take the graphics chip away for a moment. Go on in the flat view, then build the 3D one afresh, twice at most. */
  function drop(st) {
    st.canvas.remove(); if (++lost > 2) return fail('the graphics context was lost'); stage = null; begun = 0; tell(); setTimeout(start, 3000 * lost);
  }
  function start() {
    if (choice === 'flat' || stage || begun || dead) return; begun = performance.now(); if (!able()) return fail(); tell(); setTimeout(tell, 5050);
    import('./gfx/stage.js').then(async m => { const st = new m.Stage(choice === 'flat' ? 'auto' : choice); if (G.warm) await G.warm(st); if (st.gl.getContext().isContextLost()) return drop(st); st.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (st === stage) drop(st); }); stage = st; G.mod = m; tell(); }).catch(fail);
  }
  const eye = 'IntersectionObserver' in g ? new IntersectionObserver(es => { for (const e of es) e.target.offstage = !e.isIntersecting; }) : null;
  const G = g.Gfx = {
    CHOICES, get on() { return !!stage && !dead && choice !== 'flat'; }, get stage() { return stage; }, get failed() { return dead; }, get broke() { return broke; }, get choice() { return choice; },
    get waiting() { return !!begun && !stage && !dead && choice !== 'flat' && !lost && performance.now() - begun < 5000; }, // leave the stage empty for a moment rather than flash the flat view
    set(c) { choice = CHOICES[c] ? c : 'auto'; store.set('derby-gfx', choice); if (stage && choice !== 'flat') stage.setLevel(choice); else if (!stage && choice !== 'flat') { begun = 0; lost = 0; dead = false; start(); } tell(); },
    start, onchange(f) { listeners.push(f); }, watch(el) { if (eye) eye.observe(el); },
  };
})(self);
