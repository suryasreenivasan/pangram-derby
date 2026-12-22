/* Pangram Derby physics: a small 2D rigid-body engine written for this project.
   Fixed 120 Hz step. Only + - * / and sqrt touch the state (no Math.sin and friends),
   so IEEE-754 guarantees the same answer in every browser.
   Letters move only through joint muscles, gravity, friction and contact. */
(function (g) {
  const DT = 1 / 120, GRAV = 9.8, HALF = 0.085, DENSITY = 2, ITER = 12, RELAX = 4;
  const STRENGTH = 3.6;        // muscle torque limit, N·m per kg of letter
  const MAX_JOINT_SPEED = 9;   // rad/s
  const CTRL_EVERY = 4;        // the brain thinks 30 times a second
  const PI = 3.141592653589793, TAU = 2 * PI;
  const FALL = 1.05;           // the heart tipped past 60 degrees = fallen
  const ROOM = 10;             // metres from start line to finish line

  function sin(x) {
    x -= TAU * Math.floor(x / TAU + 0.5);
    if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
    const y = x * x;
    return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156))))));
  }
  const cos = x => sin(x + PI / 2);

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- floors: a height every 10 cm, plus friction ---------- */
  const X0 = -8, CELL = 0.1, NCELL = 300;
  const FLOORS = {
    boards: 'Bare boards', crumbs: 'Crumbs', rug: 'Rumpled rug', ramp: 'Loose ramp', polish: 'Fresh polish', mixed: 'Lucky dip',
  };
  function makeFloor(kind, seed) {
    const h = new Float64Array(NCELL), mu = new Float64Array(NCELL).fill(0.9);
    const r = rng((seed | 0) * 7919 + 13);
    const at = x => Math.round((x - X0) / CELL);
    const kinds = ['crumbs', 'rug', 'ramp', 'polish'], zones = []; // zones are only for drawing
    const section = (k, a, b) => {
      zones.push({ k, a, b });
      if (k === 'crumbs') for (let x = a; x < b; x += 0.5 + r() * 0.9) h[at(x)] += 0.015 + r() * 0.025;
      if (k === 'rug') for (let x = a; x < b - 0.7; x += 0.9 + r() * 0.8) {
        const top = 0.03 + r() * 0.04, i = at(x);
        for (let j = 0; j <= 6; j++) h[i + j] += top * (0.5 - 0.5 * cos(TAU * j / 6));
      }
      if (k === 'ramp') { const top = 0.08 + r() * 0.08, i = at(a), n = Math.round((b - a) / CELL);
        for (let j = 0; j <= n; j++) h[i + j] += top * Math.min(1, 3 * j / n, 3 * (n - j) / n); }
      if (k === 'polish') for (let x = a; x < b; x += 1.2 + r() * 1.2) { const n = 4 + Math.floor(r() * 6); for (let j = 0; j < n; j++) mu[at(x) + j] = 0.5; }
    };
    if (kind === 'mixed') for (let s = 0; s < 3; s++) section(kinds[Math.floor(r() * 4)], 1.6 + s * 2.8, 4 + s * 2.8);
    else if (kind === 'ramp') { section('ramp', 2 + r(), 5); section('ramp', 6, 8.5 + r() * 0.8); }
    else if (kind !== 'boards') section(kind, 1.6, 9.6);
    let top = 0; for (const v of h) if (v > top) top = v;
    return { kind, seed, h, mu, top, zones };
  }
  function floorAt(f, x) {
    let u = (x - X0) / CELL; if (u < 0) u = 0; if (u > NCELL - 2) u = NCELL - 2;
    const i = Math.floor(u); return f.h[i] + (f.h[i + 1] - f.h[i]) * (u - i);
  }

  /* ---------- turning strokes into rigid parts ---------- */
  const cache = {};
  function blueprint(name) {
    if (cache[name]) return cache[name];
    const def = g.LETTERS[name];
    const parts = def.parts.map(strokes => {
      const boxes = []; let m = 0, cx = 0, cy = 0;
      for (const s of strokes) for (let i = 1; i < s.length; i++) {
        const [ax, ay] = s[i - 1], [bx, by] = s[i], dx = bx - ax, dy = by - ay, len = Math.sqrt(dx * dx + dy * dy);
        const b = { x: (ax + bx) / 2, y: (ay + by) / 2, ux: dx / len, uy: dy / len, hl: len / 2, m: len * 2 * HALF * DENSITY };
        boxes.push(b); m += b.m; cx += b.x * b.m; cy += b.y * b.m;
      }
      cx /= m; cy /= m;
      let I = 0, rad = 0; const pts = [];
      for (const b of boxes) {
        b.x -= cx; b.y -= cy;
        I += b.m * ((4 * b.hl * b.hl + 4 * HALF * HALF) / 12 + b.x * b.x + b.y * b.y);
        for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
          const x = b.x + b.ux * b.hl * p - b.uy * HALF * q, y = b.y + b.uy * b.hl * p + b.ux * HALF * q;
          pts.push(x, y); rad = Math.max(rad, Math.sqrt(x * x + y * y));
        }
      }
      return { m, I, cx, cy, boxes, pts, rad, strokes: strokes.map(s => s.map(([x, y]) => [x - cx, y - cy])) };
    });
    const mass = parts.reduce((a, p) => a + p.m, 0);
    const joints = def.joints.map(([a, b, x, y, lim]) => ({ a, b, lim, ax: x - parts[a].cx, ay: y - parts[a].cy, bx: x - parts[b].cx, by: y - parts[b].cy }));
    let low = 9; for (const p of parts) for (let i = 1; i < p.pts.length; i += 2) low = Math.min(low, p.pts[i] + p.cy);
    const comx = parts.reduce((a, p) => a + p.m * p.cx, 0) / mass;
    const nIn = joints.length + parts.length + 2 /*clock*/ + 2 /*2nd harmonic*/ + 2 /*balance*/ + 1 /*bias*/;
    return cache[name] = { name, parts, joints, mass, low, comx, rolls: !!def.rolls, nIn, nOut: joints.length, nParams: nIn * joints.length + 1 };
  }

  /* ---------- one letter in one lane ---------- */
  class Creature {
    constructor(name, genome, floor, startSeed) {
      const bp = this.bp = blueprint(name), n = bp.parts.length, nj = bp.joints.length;
      this.floor = floor; this.genome = genome;
      this.n = n; this.nj = nj; this.t = 0; this.tick = 0;
      for (const k of ['x', 'y', 'a', 'c', 's', 'vx', 'vy', 'w', 'touch']) this[k] = new Float64Array(n);
      for (const k of ['target', 'want', 'jx', 'jy', 'jm', 'jl', 'ang']) this[k] = new Float64Array(nj);
      this.off = []; let np = 0; for (const p of bp.parts) { this.off.push(np); np += p.pts.length / 2; }
      this.pn = new Float64Array(np); this.pt = new Float64Array(np);
      this.cs = []; this.sens = new Float64Array(bp.nIn);
      this.fell = false; this.fellAt = null; this.finish = null; this.work = 0; this.muscles = true; this.maxV = 0; this.maxY = 0;
      let drop = 0.002, phase = 0;
      if (startSeed) { const r = rng(startSeed * 31 + name.charCodeAt(0)); drop += r() * 0.03; phase = r() * 0.5 - 0.25; }
      this.phase = phase;
      bp.parts.forEach((p, i) => { this.x[i] = p.cx - bp.comx; this.y[i] = p.cy - bp.low + drop; this.c[i] = 1; });
      // Genome: weights, then one number for the clock's speed (0.6 to 3 beats a second).
      const f = genome ? genome[bp.nParams - 1] : 0;
      this.freq = 1.8 + 1.2 * f / Math.sqrt(1 + f * f);
    }
    comX() { let s = 0; for (let i = 0; i < this.n; i++) s += this.x[i] * this.bp.parts[i].m; return s / this.bp.mass; }
    comY() { let s = 0; for (let i = 0; i < this.n; i++) s += this.y[i] * this.bp.parts[i].m; return s / this.bp.mass; }
    energy() {
      let e = 0;
      for (let i = 0; i < this.n; i++) { const p = this.bp.parts[i];
        e += 0.5 * p.m * (this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i]) + 0.5 * p.I * this.w[i] * this.w[i] + p.m * GRAV * this.y[i]; }
      return e;
    }
    think() {
      const { bp, sens: s, nj, n, genome: w } = this; let k = 0;
      for (let j = 0; j < nj; j++) s[k++] = this.ang[j] / bp.joints[j].lim;
      for (let i = 0; i < n; i++) s[k++] = this.touch[i];
      const ph = TAU * (this.t * this.freq + this.phase);
      s[k++] = sin(ph); s[k++] = cos(ph); s[k++] = sin(2 * ph); s[k++] = cos(2 * ph);
      s[k++] = bp.rolls ? 0 : this.a[0] * 2; s[k++] = this.w[0] * 0.2; s[k++] = 1;
      for (let j = 0, q = 0; j < nj; j++) { let v = 0; for (let i = 0; i < k; i++) v += w[q++] * s[i]; this.want[j] = v / Math.sqrt(1 + v * v) * bp.joints[j].lim; }
    }
    step() {
      const { bp, n, nj, x, y, a, c, s, vx, vy, w, floor, cs } = this, P = bp.parts, J = bp.joints;
      if (this.genome && this.muscles && this.tick % CTRL_EVERY === 0) this.think();
      const maxImp = this.muscles && this.genome ? STRENGTH * bp.mass * DT : 0;
      for (let i = 0; i < n; i++) { vy[i] -= GRAV * DT; this.touch[i] = 0; }

      // contacts: stroke corners against the floor, and floor bumps against strokes
      cs.length = 0;
      for (let i = 0; i < n; i++) {
        const p = P[i];
        if (y[i] - p.rad > floor.top + 0.02) { const o = this.off[i]; for (let q = 0; q < p.pts.length / 2; q++) this.pn[o + q] = this.pt[o + q] = 0; continue; }
        const o = this.off[i], pts = p.pts;
        for (let q = 0; q < pts.length; q += 2) {
          const rx = c[i] * pts[q] - s[i] * pts[q + 1], ry = s[i] * pts[q] + c[i] * pts[q + 1], id = o + q / 2;
          const px = x[i] + rx, py = y[i] + ry;
          if (py > floor.top + 0.02) { this.pn[id] = this.pt[id] = 0; continue; }
          let u = (px - X0) / CELL; if (u < 0) u = 0; if (u > NCELL - 2) u = NCELL - 2;
          const k = Math.floor(u), sl = (floor.h[k + 1] - floor.h[k]) / CELL, inv = 1 / Math.sqrt(1 + sl * sl);
          const d = (py - floor.h[k] - sl * (u - k) * CELL) * inv;
          if (d > 0.01) { this.pn[id] = this.pt[id] = 0; continue; }
          this.contact(i, rx, ry, -sl * inv, inv, d, floor.mu[k], id);
        }
        if (floor.top > 0) for (const b of p.boxes) {
          const bx = x[i] + c[i] * b.x - s[i] * b.y, by = y[i] + s[i] * b.x + c[i] * b.y;
          const ux = c[i] * b.ux - s[i] * b.uy, uy = s[i] * b.ux + c[i] * b.uy;
          const ex = Math.abs(ux) * b.hl + HALF; if (by - Math.abs(uy) * b.hl - HALF > floor.top) continue;
          let k0 = Math.ceil((bx - ex - X0) / CELL), k1 = Math.floor((bx + ex - X0) / CELL);
          if (k0 < 1) k0 = 1; if (k1 > NCELL - 2) k1 = NCELL - 2;
          for (let k = k0; k <= k1; k++) {
            if (2 * floor.h[k] - floor.h[k - 1] - floor.h[k + 1] < 0.004) continue;
            const wx = X0 + k * CELL, dx = wx - bx, dy = floor.h[k] - by, lx = dx * ux + dy * uy, ly = -dx * uy + dy * ux;
            const pl = b.hl - Math.abs(lx), pw = HALF - Math.abs(ly); if (pl <= 0 || pw <= 0) continue;
            let nx, ny, d; // push the stroke away from the bump, through its nearest face
            if (pw < pl) { const q = ly > 0 ? -1 : 1; nx = -uy * q; ny = ux * q; d = pw; } else { const q = lx > 0 ? -1 : 1; nx = ux * q; ny = uy * q; d = pl; }
            if (ny <= 0.05) continue;
            this.contact(i, wx - x[i], floor.h[k] - y[i], nx, ny, -d, floor.mu[k], -1);
          }
        }
      }

      // joints
      const js = this.js || (this.js = J.map(() => ({})));
      for (let j = 0; j < nj; j++) {
        const q = J[j], A = q.a, B = q.b, o = js[j], ma = 1 / P[A].m, mb = 1 / P[B].m, ia = 1 / P[A].I, ib = 1 / P[B].I;
        const rax = c[A] * q.ax - s[A] * q.ay, ray = s[A] * q.ax + c[A] * q.ay, rbx = c[B] * q.bx - s[B] * q.by, rby = s[B] * q.bx + c[B] * q.by;
        o.rax = rax; o.ray = ray; o.rbx = rbx; o.rby = rby; o.ma = ma; o.mb = mb; o.ia = ia; o.ib = ib;
        const k11 = ma + mb + ia * ray * ray + ib * rby * rby, k12 = -ia * rax * ray - ib * rbx * rby, k22 = ma + mb + ia * rax * rax + ib * rbx * rbx, det = 1 / (k11 * k22 - k12 * k12);
        o.i11 = k22 * det; o.i12 = -k12 * det; o.i22 = k11 * det;
        o.bx = 0.2 / DT * (x[B] + rbx - x[A] - rax); o.by = 0.2 / DT * (y[B] + rby - y[A] - ray);
        const ang = a[B] - a[A]; this.ang[j] = ang; o.im = 1 / (ia + ib);
        // the muscle's aim moves smoothly, so it cannot buzz
        this.target[j] += (this.want[j] - this.target[j]) * 0.12;
        let sp = (this.target[j] - ang) * 18; if (sp > MAX_JOINT_SPEED) sp = MAX_JOINT_SPEED; if (sp < -MAX_JOINT_SPEED) sp = -MAX_JOINT_SPEED;
        o.sp = sp; o.max = maxImp;
        if (this.jm[j] > maxImp) this.jm[j] = maxImp; if (this.jm[j] < -maxImp) this.jm[j] = -maxImp;
        const side = ang > 0 ? 1 : -1, over = side * ang - q.lim; // > 0 means past the hard stop
        o.side = over > -0.1 ? side : 0; o.gap = over < 0 ? over / DT : 0; o.lb = over > 0.01 ? Math.min(2, (over - 0.01) * 0.15 / DT) : 0;
        if (!o.side || side * this.jl[j] > 0) this.jl[j] = 0;
        const jx = this.jx[j], jy = this.jy[j], m = this.jm[j] + this.jl[j];
        vx[A] -= jx * ma; vy[A] -= jy * ma; w[A] -= ia * (rax * jy - ray * jx + m);
        vx[B] += jx * mb; vy[B] += jy * mb; w[B] += ib * (rbx * jy - rby * jx + m);
      }
      for (const k of cs) this.push(k, k.pn * k.nx + k.pt * k.ny, k.pn * k.ny - k.pt * k.nx);

      for (let it = 0; it < ITER; it++) this.solve(js, 1);
      for (let i = 0; i < n; i++) {
        x[i] += vx[i] * DT; y[i] += vy[i] * DT; a[i] += w[i] * DT; s[i] = sin(a[i]); c[i] = cos(a[i]);
        const v = vx[i] * vx[i] + vy[i] * vy[i]; if (v > this.maxV) this.maxV = v; if (y[i] > this.maxY) this.maxY = y[i];
      }
      for (let it = 0; it < RELAX; it++) this.solve(js, 0); // take back the speed that error-correction added

      for (const k of cs) { if (k.id >= 0) { this.pn[k.id] = k.pn; this.pt[k.id] = k.pt; } if (k.pn > 0) this.touch[k.i] = 1; }
      for (let j = 0; j < nj; j++) { const e = this.jm[j] * (w[J[j].b] - w[J[j].a]); if (e > 0) this.work += e; }
      this.tick++; this.t = this.tick * DT;
      if (!this.fell && !bp.rolls && (a[0] > FALL || a[0] < -FALL)) { this.fell = true; this.fellAt = this.t; }
      if (this.finish === null && this.tick % 2 === 0 && this.comX() >= ROOM) this.finish = this.t;
    }
    contact(i, rx, ry, nx, ny, d, mu, id) {
      const p = this.bp.parts[i], im = 1 / p.m, ii = 1 / p.I, rn = rx * ny - ry * nx, rt = -rx * nx - ry * ny; // tangent = (ny, -nx)
      let bias = 0; if (d > 0) bias = d / DT; else if (d < -0.004) { bias = 0.2 / DT * (d + 0.004); if (bias < -1.5) bias = -1.5; }
      this.cs.push({ i, rx, ry, nx, ny, mu, id, im, ii, kn: 1 / (im + ii * rn * rn), kt: 1 / (im + ii * rt * rt), bias, gap: d > 0 ? bias : 0, pn: id >= 0 ? this.pn[id] : 0, pt: id >= 0 ? this.pt[id] : 0 });
    }
    push(k, fx, fy) { const i = k.i; this.vx[i] += fx * k.im; this.vy[i] += fy * k.im; this.w[i] += k.ii * (k.rx * fy - k.ry * fx); }
    solve(js, useBias) {
      const { vx, vy, w, nj } = this, J = this.bp.joints;
      for (let j = 0; j < nj; j++) {
        const o = js[j], A = J[j].a, B = J[j].b;
        let d = (o.sp - (w[B] - w[A])) * o.im, old = this.jm[j], m = old + d; if (m > o.max) m = o.max; if (m < -o.max) m = -o.max;
        this.jm[j] = m; d = m - old; w[A] -= o.ia * d; w[B] += o.ib * d;
        if (o.side) { // hard stop at the joint's limit
          d = -(w[B] - w[A] + o.side * (o.gap + useBias * o.lb)) * o.im; old = this.jl[j]; m = old + d;
          if (m * o.side > 0) m = 0; this.jl[j] = m; d = m - old; w[A] -= o.ia * d; w[B] += o.ib * d;
        }
        const ex = vx[B] - w[B] * o.rby - vx[A] + w[A] * o.ray + useBias * o.bx, ey = vy[B] + w[B] * o.rbx - vy[A] - w[A] * o.rax + useBias * o.by;
        const jx = -(o.i11 * ex + o.i12 * ey), jy = -(o.i12 * ex + o.i22 * ey);
        this.jx[j] += jx; this.jy[j] += jy;
        vx[A] -= jx * o.ma; vy[A] -= jy * o.ma; w[A] -= o.ia * (o.rax * jy - o.ray * jx);
        vx[B] += jx * o.mb; vy[B] += jy * o.mb; w[B] += o.ib * (o.rbx * jy - o.rby * jx);
      }
      for (const k of this.cs) {
        const i = k.i; let ux = vx[i] - w[i] * k.ry, uy = vy[i] + w[i] * k.rx;
        let p = k.pn - k.kn * (ux * k.nx + uy * k.ny + (useBias ? k.bias : k.gap)); if (p < 0) p = 0;
        let d = p - k.pn; k.pn = p; this.push(k, d * k.nx, d * k.ny);
        ux = vx[i] - w[i] * k.ry; uy = vy[i] + w[i] * k.rx;
        const lim = k.mu * k.pn; p = k.pt - k.kt * (ux * k.ny - uy * k.nx); if (p > lim) p = lim; if (p < -lim) p = -lim;
        d = p - k.pt; k.pt = p; this.push(k, d * k.ny, -d * k.nx);
      }
    }
    /* A short fingerprint of the exact state, for checking that two machines agree. */
    hash() {
      const f = new Float64Array(this.n * 3); for (let i = 0; i < this.n; i++) { f[3 * i] = this.x[i]; f[3 * i + 1] = this.y[i]; f[3 * i + 2] = this.a[i]; }
      let h = 2166136261; for (const b of new Uint8Array(f.buffer)) h = Math.imul(h ^ b, 16777619); return (h >>> 0).toString(16).padStart(8, '0');
    }
  }

  g.Sim = { DT, HALF, ROOM, FALL, GRAV, STRENGTH, FLOORS, X0, CELL, NCELL, rng, sin, cos, makeFloor, floorAt, blueprint, Creature };
})(typeof self !== 'undefined' ? self : globalThis);
