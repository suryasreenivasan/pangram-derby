/* The 3D view. It reads the simulation and draws it; it never writes to it. */
import { THREE, Decals, Bits, INK, SUN, H, paint, Mold, rgb, toy } from './kit.js';
import { LetterSet, CALM } from './letters3d.js';
import { Venue, writeLetters, drawLetter } from './venue.js';
const S = self.Sim, ROOM = S.ROOM, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const LEVELS = { high: { dpr: 1.5, shadow: 2048, detail: 2, fans: true }, medium: { dpr: 1, shadow: 1024, detail: 1, fans: true }, low: { dpr: 0.75, shadow: 0, detail: 1, fans: false } };
const DUST = { boards: '#bfe3e0', crumbs: '#f5c679', rug: '#f2b48a', ramp: '#e8c49a', polish: '#d5fff6' };
const restOf = {};
export function rest(name) { if (!restOf[name]) { const bp = S.blueprint(name); restOf[name] = { x: bp.parts.map(p => p.cx - bp.comx), y: bp.parts.map(p => p.cy - bp.low), a: bp.parts.map(() => 0) }; } return restOf[name]; }
export const mix = (p, q, t) => ({ x: p.x.map ? Array.from(p.x, (v, i) => lerp(v, q.x[i], t)) : p.x, y: Array.from(p.y, (v, i) => lerp(v, q.y[i], t)), a: Array.from(p.a, (v, i) => lerp(v, q.a[i], t)) });
const hash = s => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };

/* Eyes follow what is really happening to the letter: tipping, falling, being passed, crossing the line. */
export function face(st, o, t, dt) {
  const k = 1 - Math.exp(-dt * 12), w = { up: 0.12, low: 0, x: 0.5, y: -0.05, pupil: 1, brow: 0.08, raise: 0.3, cross: false };
  if (o.out) Object.assign(w, { up: 0.05, cross: true, brow: 0.35, raise: 0.6 });
  else if (o.happy) Object.assign(w, { up: 0.18, low: 0.42, x: 0.2, y: 0.25, raise: 0.9, brow: 0.12 });
  else if (o.look) { w.x = o.look[0]; w.y = o.look[1]; w.raise = 0.5; w.up = 0.08; }
  else if (o.idle) { const g = Math.floor(t / 1.7 + st.seed * 9); w.x = Math.sin(g * 12.9 + st.seed * 60) * 0.7; w.y = Math.sin(g * 4.7 + st.seed * 30) * 0.35; w.raise = 0.2; }
  else {
    const tilt = Math.abs(o.tilt || 0); if (o.strain > 0.6) { const f = clamp((o.strain - 0.6) / 0.35); w.brow = -0.3 * f; w.up = 0.14 + 0.12 * f; w.low = 0.1 * f; }
    if (tilt > 0.55) { const f = clamp((tilt - 0.55) / 0.4); w.up = 0.02; w.low = 0; w.pupil = 1 - 0.38 * f; w.raise = f; w.brow = 0.4 * f; w.y = -0.4; }
    if (st.glance && t < st.glance.until) { const G = st.glance; w.x = G.x; w.y = G.y; if (G.shock) { w.up = 0; w.low = 0; w.raise = 1; w.pupil = 0.72; w.brow = 0.25; } else { w.up = 0.34; w.low = 0.12; w.brow = -0.15; } }
  }
  const e = st.eye; for (const q in w) e[q] = q === 'cross' ? w.cross : lerp(e[q], w[q], dt ? k : 1);
  const b = (t + st.seed * 5) % (2.6 + st.seed * 2.4); if (!w.cross && !o.happy && b < 0.13) return { ...e, up: Math.max(e.up, 0.95) }; return e;
}
export const mind = name => ({ seed: hash(name + 'x'), eye: { ...CALM }, glance: null });

/* A camera that is told what must be in the picture and works out where to stand. */
class Rig {
  constructor() { this.cam = new THREE.PerspectiveCamera(28, 1, 0.3, 120); this.now = null; }
  frame(points, o, dt, cut) {
    const asp = this.cam.aspect, fov = o.fov || 28, tv = Math.tan(fov * Math.PI / 360), m = o.margin === undefined ? 0.08 : o.margin, want = { az: o.az, el: o.el, tv };
    if (!this.now || cut) this.now = { az: o.az, el: o.el, tv, a: 0, b: 0, d: 0, cut: true };
    const n = this.now, k = n.cut ? 1 : 1 - Math.exp(-dt * (o.rate || 2.4)); for (const q of ['az', 'el', 'tv']) n[q] = lerp(n[q], want[q], k);
    const sa = Math.sin(n.az), ca = Math.cos(n.az), se = Math.sin(n.el), ce = Math.cos(n.el), T = [sa * ce, se, ca * ce], R = [ca, 0, -sa], U = [-sa * se, ce, -ca * se];
    const th = tv * asp * (1 - m) , tt = tv * (1 - m - (o.top || 0)), tb = tv * (1 - m - (o.bottom || 0)); let r = -1e9, l = 1e9, u = -1e9, d = 1e9;
    for (const p of points) { const a = p[0] * R[0] + p[2] * R[2], b = p[0] * U[0] + p[1] * U[1] + p[2] * U[2], c = p[0] * T[0] + p[1] * T[1] + p[2] * T[2]; r = Math.max(r, a + th * c); l = Math.min(l, a - th * c); u = Math.max(u, b + tt * c); d = Math.min(d, b - tb * c); }
    const dist = Math.max((r - l) / (2 * th), (u - d) / (tt + tb), o.near || 3), A = (r + l) / 2, dv = (u - d) / (tt + tb), B = (u - tt * dv + (d + tb * dv)) / 2;
    n.a = lerp(n.a, A, k); n.b = lerp(n.b, B, k); n.d = lerp(n.d, dist, k); n.cut = false;
    const X = R[0] * n.a + U[0] * n.b, Y = U[1] * n.b, Z = R[2] * n.a + U[2] * n.b; this.cam.fov = Math.atan(n.tv) * 360 / Math.PI; this.cam.position.set(X + T[0] * n.d, Math.max(0.35, Y + T[1] * n.d), Z + T[2] * n.d); this.cam.lookAt(X, Y, Z);
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); return this;
  }
}

class HallView {
  constructor(stage, o) {
    this.stage = stage; this.scene = new THREE.Scene(); this.rig = new Rig(); this.t = 0; this.r = S.rng(4242);
    this.venue = new Venue({ ...o, fans: o.fans !== false && stage.level.fans }); this.scene.add(this.venue.group); this.scene.background = new THREE.Color(this.venue.tone); this.scene.fog = new THREE.Fog(this.venue.tone, 26, 70);
    this.scene.add(new THREE.HemisphereLight('#fff4e6', '#2b5a6e', o.hall === 'race' ? 1.9 : 1.75)); const sun = this.sun = new THREE.DirectionalLight('#fff0d8', 2.7); this.scene.add(sun, sun.target);
    this.blobs = new Decals(o.names ? o.names.length * 5 : 130, { order: 2 }); this.marks = new Decals(900, { soft: false, order: 1 }); this.bits = new Bits(420); this.scene.add(this.blobs.mesh, this.marks.mesh, this.bits.mesh);
    if (o.names) this.cast(o.names);
  }
  cast(names) { if (this.set) { this.scene.remove(this.set.group); this.set.group.traverse(m => { if (m.isBatchedMesh || m.isInstancedMesh) m.dispose(); }); } this.set = new LetterSet(names, { detail: this.stage.level.detail }); this.scene.add(this.set.group); this.minds = names.map((n, i) => mind(n + i)); }
  light(reach) {
    this.scene.fog.near = this.rig.now.d + 12; this.scene.fog.far = this.rig.now.d + 60;
    const L = this.stage.level, s = this.sun; s.castShadow = L.shadow > 0; const n = this.rig.now, f = this.rig.cam, d = new THREE.Vector3(); f.getWorldDirection(d); const k = d.y < -0.05 ? Math.min(-f.position.y / d.y, n.d * 1.4) : n.d, x = f.position.x + d.x * k, z = f.position.z + d.z * k, R = Math.min(11, Math.max(3.5, reach || n.d * n.tv * f.aspect * 1.25));
    const cell = 2 * R / Math.max(1, L.shadow), sn = v => Math.round(v / cell) * cell; s.target.position.set(sn(x), 0, sn(z)); s.position.set(sn(x) - 5, 9.4, sn(z) + 8.8); s.target.updateMatrixWorld();
    if (L.shadow) { const c = s.shadow.camera; if (s.shadow.mapSize.x !== L.shadow) { s.shadow.mapSize.set(L.shadow, L.shadow); s.shadow.map && s.shadow.map.dispose(); s.shadow.map = null; } if (Math.abs((c.right || 0) - R) > 0.4) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 34; c.updateProjectionMatrix(); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.02; } }
  }
  /* soft shadow right where each part meets (or nearly meets) the floor */
  ground(n, name, pose, z, ox, floor, k = 1) {
    const P = S.blueprint(name).parts;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], c = Math.cos(pose.a[i]), s = Math.sin(pose.a[i]); let low = 9, l = 9, r = -9; for (let q = 0; q < p.pts.length; q += 2) { const y = s * p.pts[q] + c * p.pts[q + 1], x = c * p.pts[q] - s * p.pts[q + 1]; if (y < low) low = y; if (x < l) l = x; if (x > r) r = x; }
      const x = pose.x[i] + ox + (l + r) / 2, h = S.floorAt(floor, x), gap = Math.max(0, pose.y[i] + low - h), a = 0.62 * Math.exp(-gap * 3.2) * k; this.blobs.put(n++, x + gap * 0.25, h + 0.008, z, (r - l) / 2 + 0.10 + gap * 0.2, 0.19 + gap * 0.12, (S.floorAt(floor, x + 0.05) - S.floorAt(floor, x - 0.05)) * 10, 0.01, 0.03, 0.07, a);
    } return n;
  }
  /* dust, crumbs and scuffs, only where the physics says a part is rubbing or landing */
  contacts(c, z, floor, m, dt) {
    if (!dt) return; const r = this.r; let puffs = 0;
    for (const k of c.cs) {
      if (k.pn <= 0) continue; const i = k.i, x = c.x[i] + k.rx, y = c.y[i] + k.ry, slip = c.vx[i] - c.w[i] * k.ry, v = Math.abs(slip), kind = kindAt(floor, x), landed = !m.down || !m.down[i];
      if (v > 0.35 && r() < v * dt * 26 && kind !== 'crumbs') { const g = kind === 'polish' ? [0.85, 1, 1, 0.16] : kind === 'rug' ? [0.18, 0.02, 0.1, 0.3] : kind === 'ramp' ? [0.98, 0.86, 0.66, 0.22] : [0.75, 0.93, 0.92, 0.2]; this.marks.add(x, S.floorAt(floor, x) + 0.006, z + (r() - 0.5) * 0.1, 0.05 + v * 0.05, 0.045 + r() * 0.03, 0, ...g); }
      if (puffs < 2 && (landed ? r() < 0.55 : v > 0.8 && r() < dt * 9)) { puffs++; const amt = clamp(k.pn / c.bp.mass * 2 + v * 0.3); if (amt > 0.12) for (let q = 0; q < 2; q++) this.bits.puff(x, y + 0.02, z + 0.06, slip, amt, rgbOf(DUST[kind]), r); if (kind === 'crumbs') for (let q = 0; q < 2; q++) this.bits.chip(x, y + 0.03, z + 0.1, slip, rgbOf(r() < 0.5 ? '#e8a24a' : '#f5c679'), r); }
    }
    m.down = Array.from(c.touch);
  }
  lift(c) { const T = S.STRENGTH * c.bp.mass * S.DT; return j => clamp(c.jm[j] / T * 1.6, -1, 1); }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.rig.cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, front: v.z < 1 }; }
  render(dt) { this.t += dt; this.bits.tick(dt); this.set.flush(); const px = 1.15 * 2 * this.rig.now.d * this.rig.now.tv / Math.max(300, this.stage.h); this.set.width.value = Math.max(0.02, px); this.set.halo.value = Math.max(0.05, px * 2.4); this.stage.gl.render(this.scene, this.rig.cam); }
}
const rgbC = {}, rgbOf = h => rgbC[h] || (rgbC[h] = rgb(h));
export function kindAt(f, x) { for (const z of f.zones) if (x >= z.a - 0.05 && x < z.b) return z.k; return 'boards'; }

/* ---------- the race ---------- */
export class RaceView extends HallView {
  constructor(stage) { super(stage, { lanes: 26, gap: 0.56, names: self.ALPHABET, hall: 'race' }); this.podium(); }
  podium() {
    const g = this.stand = new THREE.Group(), half = this.venue.half; g.visible = false; g.position.set(5, 0, half + 3.4); this.scene.add(g); this.steps = [[0, 0.8, 1.45], [-1.5, 0.52, 1.4], [1.5, 0.34, 1.4]];
    this.steps.forEach(([x, h, w], i) => { const m = new THREE.Mesh(new Mold().bar(-w / 2, h / 2, w / 2, h / 2, h, 1.25, 0.05, 2).build(), toy([SUN, '#e9eef5', '#ff9d6e'][i], 0.35)); m.position.x = x; m.castShadow = m.receiveShadow = true; g.add(m);
      const n = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.62, h * 0.62), toy('#fff', 0, { extra: { transparent: true }, map: paint(128, 128, c => { c.fillStyle = INK; c.font = '800 118px "Segoe UI",system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(i + 1, 64, 106); }, { clamp: true }) })); n.position.set(x, h / 2, 0.632); g.add(n); });
  }
  /* Before the race everyone stands on risers, so every face can be seen and clicked. */
  risers() {
    const cols = this.rig.cam.aspect > 1.75 ? 9 : this.rig.cam.aspect > 1.05 ? 7 : 5; if (this.cols === cols) return this.spots; this.cols = cols; if (this.steps3) this.scene.remove(this.steps3); const g = this.steps3 = new THREE.Group(), rows = Math.ceil(26 / cols), dx = 1.14, dy = 1.05, dz = 0.66, X = 5, Z = this.venue.half + 3.2; this.scene.add(g);
    const face = toy('#a83e5b', 0.2), alt = toy('#93365a', 0.2), lip = toy(SUN, 0.2); for (let r = 1; r < rows; r++) { const a = new THREE.Mesh(new THREE.BoxGeometry(cols * dx + 0.5, r * dy, dz), r % 2 ? face : alt), b = new THREE.Mesh(new THREE.BoxGeometry(cols * dx + 0.5, 0.07, 0.05), lip); a.position.set(X, r * dy / 2, Z - r * dz); b.position.set(X, r * dy - 0.03, Z - r * dz + dz / 2); a.receiveShadow = a.castShadow = true; g.add(a, b); }
    this.photo = { x: X, z: Z, w: cols * dx, h: (rows - 1) * dy + 1.05 };
    const count = Array.from({ length: rows }, (_, k) => Math.floor(26 / rows) + (k < 26 % rows ? 1 : 0)); // even rows, so that nobody stands alone
    return this.spots = self.ALPHABET.map((n, i) => { let top = 0, at = i; while (at >= count[top]) at -= count[top++]; const r = rows - 1 - top, inRow = count[top], p = rest(n), bp = S.blueprint(n); let l = 9, q = -9; bp.parts.forEach((b, k) => { for (let j = 0; j < b.pts.length; j += 2) { l = Math.min(l, b.pts[j] + p.x[k]); q = Math.max(q, b.pts[j] + p.x[k]); } }); return { x: X + (at - (inRow - 1) / 2) * dx - (l + q) / 2, mid: (l + q) / 2, y: r * dy, z: Z - r * dz }; });
  }
  pick(u, v) { let best = null; this.spots.forEach((s, i) => { const p = this.project(s.x + s.mid, s.y + 0.5, s.z), d = Math.hypot((p.x - u) * this.rig.cam.aspect, p.y - v); if (!best || d < best.d) best = { d, n: self.ALPHABET[i] }; }); return best && best.d < 0.14 ? best.n : null; }
  open(race) { this.race = race; this.venue.setFloor(race.floor); this.marks.clear(); this.bits.list.length = 0; this.minds = race.runners.map(r => mind(r.name)); this.joy = 0; this.shot = ''; this.rig.now = null; this.pop = false; this.key = ''; }
  /* o: fav, mode 'tv' | 'fav' | 'all', phase 'ready' | 'intro' | 'run' | 'podium', intro 0..1, calm */
  draw(dt, o) {
    const { race, venue: V } = this, R = race.runners, t = this.t, moving = o.phase === 'run', order = o.order || race.order(), top = order.slice(0, 3), onStand = o.phase === 'podium' ? top.filter(r => r.photo) : []; this.stand.visible = o.phase === 'podium'; const line = o.phase === 'ready' && this.risers(); if (this.steps3) this.steps3.visible = !!line;
    let nb = 0; if (moving) this.gossip(R, t);
    R.forEach((r, i) => {
      const m = this.minds[i], c = r.c, z = V.z(i), k = onStand.indexOf(r), col = self.Draw.colorOf(r.name);
      if (k >= 0) { const [x, h] = this.steps[k], g = this.stand.position, p = rest(r.name), hop = o.calm ? 0 : Math.max(0, Math.sin(t * 5 + k * 1.3)) ** 2 * [0.1, 0.05, 0.03][k]; this.set.set(i, { pose: p, x: g.x + x, y: h + hop, z: g.z, color: col, eye: face(m, { happy: true }, t, dt), glow: r.name === o.fav ? '#fff' : null }); return; }
      if (o.phase === 'podium') { // everyone else has left the floor, but your favourite comes to look
        const g = this.stand.position, mine = r.name === o.fav, tall = this.rig.cam.aspect < 1, fx = g.x + (tall ? 0 : 2.95), fz = g.z + (tall ? 2.5 : 0.35); this.set.set(i, { pose: rest(r.name), x: fx, y: 0, z: fz, hide: !mine, color: col, eye: face(m, { look: [-0.7, 0.35] }, t, dt), glow: '#fff' }); if (mine) nb = this.ground(nb, r.name, rest(r.name), fz, fx, race.floor); return; }
      if (line) {
        const s = line[i], p = rest(r.name), mine = r.name === o.fav; let look = null; if (o.look) { const q = this.project(s.x + s.mid, s.y + 0.6, s.z), dx = (o.look[0] - q.x) * this.rig.cam.aspect, dy = q.y - o.look[1], l = Math.hypot(dx, dy) || 1, f = Math.min(0.75, l * 4) / l; look = [dx * f, dy * f]; }
        this.set.set(i, { pose: p, x: s.x, y: s.y + (mine && !o.calm ? Math.max(0, Math.sin(t * 4)) ** 3 * 0.05 : 0), z: s.z, color: col, eye: face(m, { look, idle: true }, t, dt), glow: mine ? '#fff' : null }); return;
      }
      const pose = r.prev && race.alpha < 1 ? mix(r.prev, c, race.alpha) : c, done = c.finish !== null;
      let work = 0; for (let j = 0; j < c.nj; j++) work += Math.abs(c.jm[j]); work = c.nj ? clamp(work / c.nj / (S.STRENGTH * c.bp.mass * S.DT) * 1.6) : 0;
      this.set.set(i, { pose, z, hide: i > this.front, color: col, fade: r.out ? 0.45 : 0, eye: face(m, { out: r.out, happy: done, idle: !moving && !race.tick, tilt: c.bp.rolls ? 0 : c.a[0], strain: work }, t, dt), pull: this.lift(c), glow: r.name === o.fav ? '#fff' : o.phase === 'run' && order[0] === r && c.comX() > 1 ? SUN : null });
      nb = this.ground(nb, r.name, pose, z, 0, race.floor); if (moving && dt) this.contacts(c, z, race.floor, m, dt);
    });
    this.blobs.show(nb); this.direct(dt, o, order); this.light();
    const lead = order[0], near = moving ? clamp((lead.c.comX() - 7.5) / 2.5) * (race.runners.some(r => r.c.finish !== null && race.t - r.c.finish < 2.5) || lead.c.finish === null ? 1 : 0.2) : 0; V.tick(o.calm ? 0 : dt, o.phase === 'podium' ? 1 : 0.12 * (moving ? 1 : 0) + near * 0.8);
    if (o.phase === 'podium' && !o.calm && this.stage.level.fans && this.r() < dt * 26 + (this.pop ? 0 : 1)) this.party(!this.pop);
    this.render(dt);
  }
  party(burst) {
    const g = this.stand.position, col = () => rgbOf(['#ffc928', '#ff7a59', '#86e3b6', '#8fcbff', '#ffa8d2', '#ffffff'][Math.floor(this.r() * 6)]); this.pop = true;
    if (burst) for (let i = 0; i < 150; i++) { const s = i % 2 ? 1 : -1; this.bits.shoot(g.x + s * 2.6, 0.3, g.z + 0.2, -s * 1.7, col(), this.r); } else this.bits.confetti(g.x, 2.3, g.z, col(), this.r, 6);
  }
  /* who just passed whom, so that they can look at each other */
  gossip(R, t) {
    if (t - (this.checked || 0) < 0.2) return; this.checked = t; const x = R.map(r => r.out || r.c.finish !== null ? null : r.c.comX());
    if (this.was) for (let i = 0; i < 26; i++) for (let j = Math.max(0, i - 6); j <= Math.min(25, i + 6); j++) if (x[i] !== null && x[j] !== null && x[i] > 1.3 && x[i] > x[j] && this.was[i] !== null && this.was[i] < this.was[j]) { const y = clamp((i - j) / 4, -0.8, 0.8); this.minds[i].glance = { until: t + 0.9, x: -0.6, y }; this.minds[j].glance = { until: t + 0.9, x: 0.7, y: -y, shock: true }; }
    this.was = x;
  }
  direct(dt, o, order) {
    this.front = 99; const V = this.venue, tall = this.rig.cam.aspect < 1, pts = [], box = (x0, x1, l0, l1, h = 1.15) => { for (const x of [x0, x1]) for (const l of [l0, l1]) for (const y of [0, h]) pts.push([x, y, V.z(clamp(l, 0, 25))]); }, fi = self.ALPHABET.indexOf(o.fav), F = this.race.runners[fi], lane = r => self.ALPHABET.indexOf(r.name);
    let v = { az: -0.5, el: 0.5, rate: 2.2, margin: 0.06 }, shot = o.phase; const top3 = new Set(order.slice(0, 3).map(r => r.name));
    if (o.phase === 'podium') { const g = this.stand.position; for (const x of [-2.3, tall || top3.has(o.fav) ? 2.3 : 3.5]) for (const y of [0, 1.95]) for (const z of tall ? [0.3] : [-0.5, 0.7]) pts.push([g.x + x, y, g.z + z]); v = { az: tall ? 0 : -0.16, el: tall ? 0.34 : 0.13, fov: 30, margin: tall ? 0 : 0.16 }; }
    else if (o.phase === 'intro' && !o.calm) { const l = lerp(-1, 26, ease(o.intro)); box(-1.3, 1.5, l - 1.6, l + 1.6); v = { az: -0.72, el: 0.3, rate: 7, margin: 0.02 }; }
    else if (o.mode === 'all') { box(-1.7, 10.8, 0, 25); v.el = tall ? 0.8 : 0.72; v.az = tall ? -0.25 : -0.5; shot = 'all'; }
    else if (o.phase === 'ready') { const p = this.photo; for (const x of [-p.w / 2, p.w / 2]) for (const y of [-0.05, p.h + 0.12]) pts.push([p.x + x, y, p.z - (y > 1 ? p.h - 1 : 0) * 0.62]); v = { az: 0, el: 0.1, fov: 26, rate: 3, margin: 0.03, top: tall ? 0.07 : 0, bottom: tall ? 210 / this.stage.h - 0.06 : 0.1 }; }
    else if (o.phase === 'intro') { const n = tall ? 1.6 : 3; let a = clamp(fi - n, 0, 25 - 2 * n); box(-1.1, tall ? 1.3 : 1.7, a, a + 2 * n); v = { az: -0.6, el: 0.42, rate: 3.4, margin: 0.05 }; }
    else {
      const live = order.filter(r => !r.out && r.c.finish === null), lead = live[0], firsts = order.filter(r => r.c.finish !== null), since = firsts.length ? this.race.t - Math.max(...firsts.slice(0, 3).map(r => r.c.finish)) : 99;
      if (o.mode === 'fav') { const x = F.c.comX(); box(x - 1.2, x + (tall ? 1.3 : 1.9), fi - 1.5, fi + 1.5); v.el = 0.4; v.az = -0.45; shot = 'fav'; }
      else if ((lead && lead.c.comX() > 8.9 && firsts.length < 3) || since < 1.1) { // the finish line, seen along the line
        const w = firsts.slice(0, 3).concat(live.filter(r => r.c.comX() > 7.6)).slice(0, 3), ls = w.map(lane); box(8.7, 10.9, Math.min(...ls), Math.max(...ls)); this.front = Math.max(...ls); v = { az: -0.07, el: 0.34, fov: 24, rate: 1.6, margin: 0.05 }; shot = 'line'; }
      else if (this.race.t < 2.2 || !lead) { this.race.runners.forEach((r, l) => box(r.c.comX() - 0.6, r.c.comX() + 0.9, l, l)); v.el = tall ? 0.66 : 0.4; v.az = tall ? -0.5 : -0.86; v.rate = 1.6; shot = 'field'; }
      else { // the leaders, and your favourite when it is close enough to share the picture
        const w = [lead], x0 = lead.c.comX(); for (const r of live.slice(1, 6)) { const ls = [...w, r].map(lane); if (Math.max(...ls) - Math.min(...ls) <= (tall ? 9 : 13) && x0 - r.c.comX() < (tall ? 2.4 : 4)) w.push(r); } if (!F.out && F.c.finish === null && x0 - F.c.comX() < 2.5) w.push(F);
        for (const r of w) { const x = r.c.comX(), l = lane(r); box(x - 0.8, x + 0.9, l - 0.4, l + 0.4); } box(x0, x0 + (tall ? 0.9 : 1.5), lane(lead), lane(lead)); v.near = 7; v.rate = 1.5; shot = 'pack'; }
    }
    const cut = shot !== this.shot && (shot === 'line' || this.shot === 'line' || shot === 'podium' || this.shot === 'podium' || shot === 'ready' || this.shot === 'ready'); this.shot = shot; if (o.calm) { // no gliding: the camera stands still and cuts to a new place when the action has moved on
      const at = shot === 'fav' ? F.c.comX() : order[0].c.comX(), key = [shot, o.fav, shot === 'pack' || shot === 'fav' ? Math.floor(at / 2.4) : 0, this.rig.cam.aspect].join(); if (key === this.key && this.rig.now) return; this.key = key; for (const p of pts.slice()) if (shot === 'pack' || shot === 'fav') pts.push([p[0] + 1.6, p[1], p[2]]); return this.rig.frame(pts, v, 0, true);
    }
    this.key = ''; this.rig.frame(pts, v, dt, cut);
  }
  tag(name) { const i = self.ALPHABET.indexOf(name), r = this.race.runners[i]; let hi = 0; for (let k = 0; k < r.c.n; k++) hi = Math.max(hi, r.c.y[k] + r.c.bp.parts[k].rad * 0.8); return this.project(r.c.comX(), Math.min(1.35, hi + 0.12), this.venue.z(i)); }
}

/* ---------- a practice hall: the four tries on a letter's page, or a whole generation ---------- */
export class PracticeView extends HallView {
  constructor(stage, lanes, gap) { super(stage, { lanes, gap, hall: 'practice' }); this.name = null; }
  open(name, floor) { if (this.name !== name) { this.name = name; this.cast(Array(this.venue.lanes).fill(name)); this.marks.clear(); } this.venue.setFloor(floor); }
  /* tries: [{pose|c, lane, x, y, z, color, fade, glow, scale, hide, out, happy, live}], cam: {x0, x1, ...} */
  draw(dt, tries, floor, cam, cut) {
    this.venue.setFloor(floor); let nb = 0; const t = this.t;
    tries.forEach((q, i) => { const c = q.c, pose = q.pose || c, z = q.z === undefined ? this.venue.z(q.lane) : q.z, m = this.minds[i], hide = q.hide || q.scale === 0;
      let work = 0; if (q.live) for (let j = 0; j < c.nj; j++) work += Math.abs(c.jm[j]) / c.nj; this.set.set(i, { pose, x: q.x || 0, y: q.y || 0, z, scale: q.scale, hide, color: q.color, fade: q.fade || 0, glow: q.glow, pull: c && q.live ? this.lift(c) : null, eye: face(m, { out: q.out, happy: q.happy, idle: q.idle, tilt: q.live && !c.bp.rolls ? c.a[0] : 0, strain: q.live ? clamp(work / (S.STRENGTH * c.bp.mass * S.DT) * 1.6) : 0 }, t, dt) });
      if (!hide) nb = this.ground(nb, this.name, pose, z, q.x || 0, floor, q.shade === undefined ? 1 : q.shade); if (q.live && dt) this.contacts(c, z, floor, m, dt); });
    this.blobs.show(nb); const pts = cam.points || []; if (!cam.points) for (const x of [cam.x0, cam.x1]) for (const l of [cam.l0 || 0, cam.l1 === undefined ? this.venue.lanes - 1 : cam.l1]) for (const y of [0, 1.1]) pts.push([x, y, this.venue.z(l)]);
    this.rig.frame(pts, cam, dt, cut); this.light(); this.venue.tick(dt, 0); this.render(dt);
  }
}

/* ---------- 26 little rooms in a printer's type case ---------- */
export class WallView {
  constructor(stage, cols) {
    this.stage = stage; this.cols = cols; this.rows = Math.ceil(26 / cols); this.t = 0; const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#2c1d3f'); this.cam = new THREE.PerspectiveCamera(16, 1, 1, 400);
    this.W = 12.5; this.Hh = 1.46; const { W, Hh } = this, X = c => c * W, Y = r => -r * Hh, w = cols * W, h = this.rows * Hh, deep = 1.0;
    this.light(s, w, h);
    const wood = toy('#8a4b2f', 0.2), lit = toy('#b86a3f', 0.2), box = (x, y, z, a, b, c, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(x, y, z); q.receiveShadow = q.castShadow = true; s.add(q); };
    for (let r = 0; r <= this.rows; r++) box(w / 2, Y(r) - 0.06, 0, w + 0.24, 0.12, deep, lit); for (let c = 0; c <= cols; c++) box(X(c), -h / 2 - 0.06, 0.01, 0.16, h + 0.12, deep, wood);
    this.back = self.ALPHABET.map((n, i) => { const hue = i % 2 ? '#0f5257' : '#14636a', m = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), toy('#fff', 0, { map: paint(1024, 128, (c, a, b) => { const k = a / W; c.fillStyle = hue; c.fillRect(0, 0, a, b); const x0 = 1.95; c.fillStyle = 'rgba(255,255,255,.10)'; for (let q = 0; q <= 10; q += 2) c.fillRect((x0 + q) * k, 0, 2, b); const lamp = c.createRadialGradient(a * 0.5, 0, 0, a * 0.5, 0, a * 0.55); lamp.addColorStop(0, 'rgba(255,236,190,.30)'); lamp.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = lamp; c.fillRect(0, 0, a, b); const sh = c.createLinearGradient(0, 0, 0, b); sh.addColorStop(0, 'rgba(0,12,18,.62)'); sh.addColorStop(0.3, 'rgba(0,12,18,0)'); sh.addColorStop(0.86, 'rgba(0,12,18,0)'); sh.addColorStop(1, 'rgba(0,12,18,.4)'); c.fillStyle = sh; c.fillRect(0, 0, a, b); for (let j = 0; j < 9; j++) { c.fillStyle = j % 2 ? '#fff' : INK; c.fillRect((x0 + 10) * k, j * b / 9, 0.17 * k, b / 9); c.fillStyle = j % 2 ? INK : '#fff'; c.fillRect((x0 + 10.17) * k, j * b / 9, 0.17 * k, b / 9); }  }, { clamp: true }) })); m.position.set(X(i % cols) + W / 2, Y(Math.floor(i / cols)) - Hh / 2 - 0.06, -deep / 2); m.receiveShadow = true; s.add(m); return m; });
    this.set = new LetterSet(self.ALPHABET, { detail: 1 }); s.add(this.set.group); this.minds = self.ALPHABET.map(mind); this.blobs = new Decals(130); s.add(this.blobs.mesh);
    // the furthest each letter has got so far: a little flag on the back wall
    this.flag = new THREE.InstancedMesh(new Mold().bar(0, 0, 0, 1.2, 0.045, 0.04, 0.01, 1).bar(0.02, 1.08, 0.3, 1.08, 0.22, 0.03, 0.01, 1).build(), toy(SUN, 0.2), 26); this.flag.frustumCulled = false; s.add(this.flag);
  }
  /* The same two lights as the halls, so that the same shaders fit; the shadows give each little room its depth. */
  light(s, w, h) {
    const L = this.stage.level, sun = this.sun = new THREE.DirectionalLight('#fff0d8', 2.3), R = Math.max(w, h) / 2 + 1, c = sun.shadow.camera; s.add(new THREE.HemisphereLight('#fff4e6', '#5a4a80', 1.7), sun, sun.target);
    sun.target.position.set(w / 2, -h / 2, 0); sun.position.set(w / 2 - 5, -h / 2 + 9, 16); sun.castShadow = L.shadow > 0; sun.shadow.mapSize.set(2048, 2048); Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 40 }); c.updateProjectionMatrix(); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  }
  at(i) { return { x: (i % this.cols) * this.W + 1.95, y: -Math.floor(i / this.cols) * this.Hh - this.Hh + 0.0 }; }
  draw(dt, cells) {
    this.t += dt; let nb = 0; const m = new THREE.Matrix4(), rows = this.rows, w = this.cols * this.W + 0.3, h = rows * this.Hh + 0.3, tv = Math.tan(this.cam.fov * Math.PI / 360), d = Math.max(h / 2 / tv, w / 2 / tv / this.cam.aspect) + 0.5;
    cells.forEach((q, i) => { const o = this.at(i), p = q.c, x = Math.max(-0.6, Math.min(10.02, p.comX())) - p.comX(), out = q.out; this.set.set(i, { pose: p, x: o.x + x, y: o.y, z: 0.05, color: self.Draw.colorOf(q.name), fade: out ? 0.4 : 0, eye: face(this.minds[i], { out, happy: p.comX() >= ROOM, tilt: p.bp.rolls ? 0 : p.a[0] }, this.t, dt), glow: q.glow });
      const P = p.bp.parts; for (let k = 0; k < P.length; k++) { const a = 0.5 * Math.exp(-Math.max(0, p.y[k] - P[k].rad * 0.8) * 3); this.blobs.put(nb++, p.x[k] + o.x + x, o.y + 0.01, 0.05, P[k].rad * 0.8, 0.22, 0, 0.05, 0.02, 0.05, a); }
      m.makeScale(1, 1, 1).setPosition(o.x + clamp(q.best, -0.9, 10), o.y, -0.42); this.flag.setMatrixAt(i, m); });
    this.blobs.show(nb); this.flag.instanceMatrix.needsUpdate = true; this.set.flush(); this.set.width.value = Math.max(0.022, 1.1 * h / this.stage.h); this.set.halo.value = this.set.width.value * 2.4;
    this.cam.position.set(w / 2 - 0.15, -h / 2 + 0.15 + d * 0.045, d); this.cam.lookAt(w / 2 - 0.15, -h / 2 + 0.1, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.stage.gl.render(this.scene, this.cam);
  }
  project(x, y) { const v = new THREE.Vector3(x, y, 0.4).project(this.cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }
  pick(u, v) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), this.cam); const p = new THREE.Vector3(); r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), p); const c = Math.floor(p.x / this.W), q = Math.floor(-(p.y) / this.Hh), i = q * this.cols + c; return c >= 0 && c < this.cols && q >= 0 && i < 26 ? self.ALPHABET[i] : null; }
}

export class Stage {
  constructor(level = 'auto') {
    const canvas = this.canvas = document.createElement('canvas'); canvas.className = 'gl'; canvas.setAttribute('aria-hidden', 'true');
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.info.autoReset = true;
    const info = this.gl.getContext().getExtension('WEBGL_debug_renderer_info'); this.gpu = info ? this.gl.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL) : ''; this.software = /swiftshader|basic render|llvmpipe|software/i.test(this.gpu);
    this.auto = level === 'auto'; this.levelName = this.auto ? (this.software ? 'low' : Math.min(screen.width, screen.height) < 700 || /intel|mali|adreno|powervr/i.test(this.gpu) ? 'medium' : 'high') : level; this.views = {}; this.w = this.h = 1; this.slow = 0; this.frames = 0;
  }
  get level() { return LEVELS[this.levelName]; }
  setLevel(name) { this.auto = name === 'auto'; if (this.auto) return; this.swap(name); }
  swap(name) { if (name === this.levelName) return; const old = this.level; this.levelName = name; if (old.fans !== this.level.fans || old.detail !== this.level.detail) this.views = {}; this.box = null; this.onswap && this.onswap(name); }
  mount(el) { if (this.canvas.parentNode !== el) el.appendChild(this.canvas); this.fit(el); }
  fit(el) { const w = el.clientWidth, h = el.clientHeight, d = Math.min(self.devicePixelRatio || 1, this.level.dpr) * (this.level.dpr < 1 ? 1 : 1), r = this.level.dpr < 1 ? this.level.dpr : d, key = w + 'x' + h + 'x' + r; if (key === this.box || !w || !h) return; this.box = key; this.w = w; this.h = h; this.gl.setPixelRatio(r); this.gl.setSize(w, h, false); }
  view(key, make) { const v = this.views[key] || (this.views[key] = make()), c = v.cam || v.rig.cam; if (c.aspect !== this.w / this.h) { c.aspect = this.w / this.h; if (v.rig) v.rig.now = null; } return v; }
  /* Build every shader the halls need before showing anything, without freezing the page meanwhile. */
  async warm(race) {
    const v = this.race(); v.open(race); v.risers(); v.stand.visible = true; v.rig.frame([[0, 0, 0], [3, 1, 3]], { az: 0, el: 0.5 }, 0, true); v.light(); const t = performance.now(); await this.gl.compileAsync(v.scene, v.rig.cam); this.warmth = Math.round(performance.now() - t);
  }
  race() { return this.view('race', () => new RaceView(this)); }
  practice(lanes, gap) { return this.view('p' + lanes, () => new PracticeView(this, lanes, gap)); }
  wall(cols) { return this.view('w' + cols, () => new WallView(this, cols)); }
  /* Too slow for a while? Step down one level (only when nobody chose a level by hand). */
  pace(ms) { if (!this.auto || document.hidden || ms > 250) return; this.frames++; this.slow = this.slow * 0.97 + ms * 0.03; if (this.frames > 90 && this.slow > 27 && this.levelName !== 'low') { this.frames = 0; this.slow = 0; this.swap(this.levelName === 'high' ? 'medium' : 'low'); } }
}
