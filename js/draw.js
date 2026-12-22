/* Drawing only. Nothing in here can affect the simulation. */
(function (g) {
  const S = g.Sim, INK = '#1c1b3a', COLORS = ['#ffffff', '#ff7a59', '#86e3b6', '#ffc928', '#8fcbff', '#ffa8d2'];
  const colorOf = n => COLORS[(n.charCodeAt(0) - 65) % 6];
  const eyeSpot = {};
  function eyes(name) { // on the highest stroke of the heart
    if (!eyeSpot[name]) { let b = null; for (const q of S.blueprint(name).parts[0].boxes) if (!b || q.y > b.y + 0.02) b = q; eyeSpot[name] = b; }
    return eyeSpot[name];
  }
  const path = (c, strokes) => { c.beginPath(); for (const s of strokes) s.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
  /* pose: anything with x[], y[], a[] per part. The context must already be in metres, y up. */
  function letter(c, name, pose, o) {
    const bp = S.blueprint(name), H = S.HALF; o = o || {}; const col = o.color || colorOf(name);
    c.lineJoin = 'round'; c.lineCap = 'butt';
    const each = f => bp.parts.forEach((p, i) => { c.save(); c.translate(pose.x[i], pose.y[i]); c.rotate(pose.a[i]); f(p, i); c.restore(); });
    const dots = (r, fill) => { c.fillStyle = fill; for (const j of bp.joints) { const a = pose.a[j.a], k = Math.cos(a), s = Math.sin(a); c.beginPath(); c.arc(pose.x[j.a] + k * j.ax - s * j.ay, pose.y[j.a] + s * j.ax + k * j.ay, r, 0, 7); c.fill(); } };
    if (!o.flat) { c.strokeStyle = o.ring || INK; c.lineWidth = 2 * H + (o.ring ? 0.12 : 0.05); each(p => { path(c, p.strokes); c.stroke(); }); dots(H + 0.025, INK); }
    c.strokeStyle = col; c.lineWidth = 2 * H; each(p => { path(c, p.strokes); c.stroke(); }); dots(H, col);
    if (o.flat) return;
    dots(0.028, INK);
    each((p, i) => {
      if (i) return; const e = eyes(name), out = o.out;
      for (const dx of [-0.062, 0.062]) {
        c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 0.018; c.beginPath(); c.arc(e.x + dx, e.y + 0.015, 0.055, 0, 7); c.fill(); c.stroke();
        if (out) { c.lineWidth = 0.022; c.beginPath(); for (const q of [1, -1]) { c.moveTo(e.x + dx - 0.028, e.y + 0.015 - 0.028 * q); c.lineTo(e.x + dx + 0.028, e.y + 0.015 + 0.028 * q); } c.stroke(); }
        else { c.fillStyle = INK; c.beginPath(); c.arc(e.x + dx + 0.02, e.y + 0.012, 0.027, 0, 7); c.fill(); }
      }
    });
  }
  /* The same letter standing still, as an SVG: used for the logo, tiles and headings. */
  function svg(text, color, eyesOn) {
    let x = 0.06, body = '';
    for (const ch of text) {
      if (ch === ' ') { x += 0.45; continue; }
      const def = g.LETTERS[ch]; let lo = 9, hi = 0; for (const p of def.parts) for (const s of p) for (const [q] of s) { lo = Math.min(lo, q); hi = Math.max(hi, q); }
      const col = color || colorOf(ch), X = v => +(v - lo + S.HALF + x).toFixed(3), Y = v => +(1.04 - v).toFixed(3);
      for (const p of def.parts) for (const s of p) body += `<path d="M${s.map(([a, b]) => X(a) + ' ' + Y(b)).join('L')}" stroke="${col}"/>`;
      for (const [, , a, b] of def.joints) body += `<circle cx="${X(a)}" cy="${Y(b)}" r="${S.HALF}" fill="${col}"/>`;
      if (eyesOn) { const bp = S.blueprint(ch), e = eyes(ch), ex = e.x + bp.parts[0].cx, ey = e.y + bp.parts[0].cy + 0.015; for (const d of [-0.062, 0.062]) body += `<circle cx="${X(ex + d)}" cy="${Y(ey)}" r=".055" fill="#fff" stroke="${INK}" stroke-width=".018"/><circle cx="${X(ex + d + 0.02)}" cy="${Y(ey)}" r=".027" fill="${INK}"/>`; }
      x += hi - lo + 2 * S.HALF + 0.1;
    }
    return `<svg viewBox="0 0 ${(x - 0.04).toFixed(3)} 1.08" fill="none" stroke-width="${2 * S.HALF}" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }
  function fit(canvas) {
    const d = Math.min(2, g.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const c = canvas.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, w, h, d };
  }

  /* A room with one lane per entry, back lane first. entries: {name, c: Creature, label, out, fav} */
  function room(canvas, entries, floor, cam, opt) {
    const { c, w, h } = fit(canvas), gap = opt.gap, n = entries.length, wall = opt.wall || 1.25;
    const scale = opt.scale || h / (n * gap + wall), zoom = cam.zoom || 1, K = scale * zoom;
    const wide = w / K, left = Math.max(-1.5, Math.min(cam.x - wide * 0.55, S.ROOM + 1.9 - wide)), L = wide > S.ROOM + 3.4 ? (S.ROOM - wide) / 2 + 0.2 : left;
    const baseOf = i => wall + (i + 0.55) * gap;
    let topY = 0; if (zoom > 1) topY = Math.max(0, Math.min(baseOf(cam.lane) - 0.6 * h / K, n * gap + wall - h / K));
    const X = x => (x - L) * K, Y = y => (y - topY) * K;
    c.fillStyle = '#ffd9c7'; c.fillRect(0, 0, w, h);
    // wall panels and skirting board
    c.fillStyle = '#f7bfa8'; for (let x = Math.floor(L); x < L + wide + 1; x += 2) c.fillRect(X(x), Y(0), K, Math.max(0, Y(wall) - Y(0)));
    c.fillStyle = INK; c.fillRect(0, Y(wall - 0.12), w, 0.12 * K);
    const i0 = Math.max(0, Math.floor((L - S.X0) / S.CELL)), i1 = Math.min(S.NCELL - 2, Math.ceil((L + wide - S.X0) / S.CELL));
    const lane = i => {
      const t = baseOf(i) - 0.45 * gap, b = baseOf(i) + 0.55 * gap, xs = S.X0;
      c.fillStyle = i % 2 ? '#0f5257' : '#14636a'; c.beginPath(); c.moveTo(X(xs + i0 * S.CELL), Y(b) + 1);
      for (let k = i0; k <= i1 + 1; k++) c.lineTo(X(xs + k * S.CELL), Y(t - floor.h[k])); c.lineTo(X(xs + (i1 + 1) * S.CELL), Y(b) + 1); c.fill();
      for (let k = i0; k <= i1; k++) {
        const d = floor.h[k + 1] - floor.h[k], x = X(xs + k * S.CELL), W = S.CELL * K + 0.6;
        if (d || floor.mu[k] < 0.8) {
          c.fillStyle = floor.mu[k] < 0.8 ? 'rgba(190,240,255,.34)' : d > 0 ? 'rgba(255,255,255,.20)' : 'rgba(0,0,0,.24)';
          c.beginPath(); c.moveTo(x, Y(t - floor.h[k])); c.lineTo(x + W, Y(t - floor.h[k + 1])); c.lineTo(x + W, Y(b - floor.h[k + 1])); c.lineTo(x, Y(b - floor.h[k])); c.fill();
        }
      }
      c.fillStyle = 'rgba(255,255,255,.13)'; for (let m = 0; m < S.ROOM; m++) c.fillRect(X(m) - 1, Y(t - S.floorAt(floor, m)), m ? 1.5 : 4, gap * K);
      const q = gap / 2; for (let a = 0; a < 3; a++) for (let e = 0; e < 2; e++) { c.fillStyle = (a + e) % 2 ? '#fff' : INK; c.fillRect(X(S.ROOM + a * q * 0.8), Y(t + e * q), q * 0.8 * K + 0.5, q * K + 0.5); }
    };
    // all lanes first, then letters, so nobody is hidden behind the floor
    for (let i = 0; i < n; i++) lane(i);
    c.font = `700 ${Math.max(10, 0.24 * K)}px "Segoe UI",system-ui,sans-serif`; c.textAlign = 'center'; c.fillStyle = INK;
    for (let m = 0; m <= S.ROOM; m += 2) c.fillText(m === S.ROOM ? 'Finish' : m ? m + ' m' : 'Start', X(m), Y(wall - 0.2));
    entries.forEach((e, i) => {
      const cr = e.c, by = baseOf(i); let a = 9e9, b = -9e9; for (let k = 0; k < cr.n; k++) { a = Math.min(a, cr.x[k]); b = Math.max(b, cr.x[k]); }
      if (b < L - 1 || a > L + wide + 1) return;
      c.save(); c.translate(X(0), Y(by)); c.scale(K, -K);
      const m = (a + b) / 2, fy = S.floorAt(floor, m); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(m, fy, (b - a) / 2 + 0.22, 0.07, 0, 0, 7); c.fill();
      letter(c, e.name, cr, { out: e.out, ring: e.fav ? '#fff' : null, color: e.color }); c.restore();
      if (e.fav) { c.fillStyle = '#fff'; c.beginPath(); const x = X(cr.comX()), y = Y(by - 1.2 - fy); c.moveTo(x, y + 9); c.lineTo(x - 8, y - 4); c.lineTo(x + 8, y - 4); c.fill(); }
      if (e.label) { c.font = '650 15px "Segoe UI",system-ui,sans-serif'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(e.label, 14, Y(by + 0.5 * gap) - 7); c.textAlign = 'center'; }
    });
  }
  const snap = c => ({ x: Float64Array.from(c.x), y: Float64Array.from(c.y), a: Float64Array.from(c.a), com: c.comX() });
  g.Draw = { room, letter, svg, fit, snap, colorOf, INK };
})(self);
