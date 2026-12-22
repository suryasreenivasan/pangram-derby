/* The letters as solid toys: rounded parts, bolts on the hinges, muscle strands that swell when they pull, puppet eyes.
   A LetterSet draws any number of letters with a handful of draw calls. */
import { THREE, Mold, H, INK, toy } from './kit.js';
const S = self.Sim, D = 0.21, EYE = 0.082, GAP = 0.083;
/* Where the face goes, in the letter's own metres (always on part 0, the heart). */
const FACE = { A: [.5, .76], B: [.4, .9], C: [.13, .54], D: [.44, .9], E: [.15, .74], F: [.15, .74], G: [.13, .54], H: [.465, .53], I: [.45, .88], J: [.48, .9], K: [.14, .78], L: [.14, .8], M: [.5, .52], N: [.46, .52], O: [.48, .88],
  P: [.42, .9], Q: [.48, .9], R: [.42, .9], S: [.46, .5], T: [.45, .8], U: [.27, .16], V: [.48, .12], W: [.43, .36], X: [.46, .62], Y: [.45, .6], Z: [.45, .5] };
const molds = {}, dot = (a, b) => a[0] * b[0] + a[1] * b[1];
function level(def, i) { let n = 0; for (let k = i; k;) { k = def.joints.find(j => j[1] === k)[0]; n++; } return n; }
export const depthOf = (name, i) => D - (level(self.LETTERS[name], i) % 2) * 0.03;
export function partGeometry(name, i, detail) {
  const key = name + i + detail; if (molds[key]) return molds[key];
  const bp = S.blueprint(name), p = bp.parts[i], m = new Mold(), d = depthOf(name, i);
  for (const s of p.strokes) s.forEach(([x, y], k) => { if (k) m.bar(...s[k - 1], x, y, 2 * H, d, 0.038, detail); if (k && k < s.length - 1) m.coin(x, y, H, d, 0.038, detail > 1 ? 18 : 14, detail); });
  for (const j of bp.joints) { if (j.a === i) m.coin(j.ax, j.ay, H, d, 0.038, detail > 1 ? 18 : 14, detail); if (j.b === i) m.coin(j.bx, j.by, H, d, 0.038, detail > 1 ? 18 : 14, detail); }
  // strokes that meet inside a part (the top of A, the arms of K) get a cap as well
  const ends = p.strokes.flatMap(s => [s[0], s[s.length - 1]]); ends.forEach((e, a) => ends.forEach((f, b) => { if (a < b && Math.hypot(e[0] - f[0], e[1] - f[1]) < 0.01) m.coin(e[0], e[1], H, d, 0.038, detail > 1 ? 18 : 14, detail); }));
  return molds[key] = m.build();
}
/* For each hinge, which way the limb runs on either side: the two muscle strands are strung between those points. */
const strands = {};
function rig(name) {
  if (strands[name]) return strands[name];
  const bp = S.blueprint(name);
  const along = (p, x, y) => { let best = null; for (const b of p.boxes) for (const q of [-1, 1]) { const ex = b.x + b.ux * b.hl * q, ey = b.y + b.uy * b.hl * q, near = Math.hypot(ex - x, ey - y); if (!best || near < best.near) best = { near, d: [-b.ux * q, -b.uy * q], len: b.hl * 2 }; } return best; };
  return strands[name] = bp.joints.map(j => {
    const A = along(bp.parts[j.a], j.ax, j.ay), B = along(bp.parts[j.b], j.bx, j.by), ra = Math.min(0.17, A.len * 0.75), rb = Math.min(0.17, B.len * 0.75), out = [];
    for (const s of [1, -1]) {
      const a = [j.ax + A.d[0] * ra - A.d[1] * 0.05 * s, j.ay + A.d[1] * ra + A.d[0] * 0.05 * s], b = [j.bx + B.d[0] * rb + B.d[1] * 0.05 * s, j.by + B.d[1] * rb - B.d[0] * 0.05 * s];
      const la = [a[0] - j.ax, a[1] - j.ay], lb = [b[0] - j.bx, b[1] - j.by], L = Math.hypot(la[0] - lb[0], la[1] - lb[1]);
      const turn = -dot(la, [-lb[1], lb[0]]) / L; // how its length changes as the hinge turns
      out.push({ a, b, L, sign: turn > 0 ? -1 : 1 });
    }
    if (out[0].sign === out[1].sign) out[1].sign = -out[0].sign;
    return out;
  });
}
/* An outline: the same shape, a little fatter, inside out, and pushed back so it only shows around the edge. */
const hull = (width, back) => { const material = new THREE.MeshBasicMaterial({ side: THREE.BackSide }); material.onBeforeCompile = s => { s.uniforms.uW = width; s.uniforms.uB = { value: back }; s.vertexShader = 'uniform float uW,uB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * uW;').replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-uB,1.);gl_Position.z=q.z/q.w*gl_Position.w;}`); }; material.customProgramCacheKey = () => 'hull'; return material; };
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _q = new THREE.Matrix4(), _c = new THREE.Color(), _g = new THREE.Color(), _s = new THREE.Color(), _t = new THREE.Color(), WHITE = new THREE.Color('#fff'), DARK = new THREE.Color(INK), GREY = new THREE.Color('#8b93a6'), TIGHT = new THREE.Color('#ff2145');
export const CALM = { up: 0.12, low: 0, x: 0.45, y: -0.1, pupil: 1, brow: 0, raise: 0, cross: false };

export class LetterSet {
  /* names: one letter per slot, e.g. all 26, or 24 times the same one. */
  constructor(names, { detail = 2, muscles = true } = {}) {
    this.names = names; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.width = { value: 0.022 }; this.halo = { value: 0.06 };
    const fine = detail > 1; let parts = 0, joints = 0, verts = 0, idx = 0; const kinds = {};
    for (const n of names) { const bp = S.blueprint(n); parts += bp.parts.length; joints += bp.joints.length; if (!kinds[n]) { kinds[n] = bp.parts.map((_, i) => partGeometry(n, i, detail)); for (const g of kinds[n]) { verts += g.attributes.position.count; idx += g.index.count; } } }
    const batch = mat => { const b = new THREE.BatchedMesh(parts, verts, idx, mat); b.perObjectFrustumCulled = false; b.sortObjects = false; b.frustumCulled = false; this.group.add(b); return b; };
    this.body = batch(toy('#fff', 0.42)); this.body.castShadow = true; this.body.receiveShadow = true;
    this.line = batch(hull(this.width, 0.07));
    this.glow = batch(hull(this.halo, 0.3));
    const ids = {}; for (const b of [this.body, this.line, this.glow]) { b.ids = {}; for (const n in kinds) b.ids[n] = kinds[n].map(g => b.addGeometry(g)); }
    this.slots = names.map(n => { const part = S.blueprint(n).parts.map((_, i) => { const k = this.body.addInstance(this.body.ids[n][i]); this.line.addInstance(this.line.ids[n][i]); this.glow.addInstance(this.glow.ids[n][i]); this.glow.setVisibleAt(k, false); this.body.setColorAt(k, WHITE); this.line.setColorAt(k, DARK); this.glow.setColorAt(k, WHITE); return k; }); return { name: n, part, bp: S.blueprint(n), rig: rig(n), glow: false }; });
    const inst = (g, mat, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; };
    const std = (color, shine) => toy(color, shine), n2 = names.length * 2;
    this.bolt = inst(new Mold().coin(0, 0, 0.044, 0.04, 0.014, 12, 1).build(), std('#3b3a63', 0.8), joints);
    if (muscles) { const pts = []; for (let k = 0; k <= 6; k++) { const u = k / 6; pts.push(new THREE.Vector2(Math.max(0, Math.sin(Math.PI * u)) ** 0.8, u - 0.5)); } const g = new THREE.LatheGeometry(pts, 7); g.rotateZ(Math.PI / 2); this.pull = inst(g, std('#fff', 0.6), joints * 2); this.sheath = inst(g, new THREE.MeshBasicMaterial(), joints * 2); this.pull.setColorAt(0, WHITE); }
    const ball = new THREE.SphereGeometry(1, fine ? 16 : 12, fine ? 12 : 8), lid = new THREE.SphereGeometry(1, fine ? 16 : 12, fine ? 6 : 4, 0, 6.2832, 0, Math.PI / 2), bead = new THREE.SphereGeometry(1, 10, 6);
    this.eye = inst(ball, std('#fff', 0.7), n2); this.rim = inst(new THREE.CylinderGeometry(1, 1, 0.3, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK }), n2);
    this.lidU = inst(lid, std('#fff', 0.4), n2); this.lidL = inst(lid.clone().rotateX(Math.PI), std('#fff', 0.4), n2); for (const l of [this.lidU, this.lidL]) l.setColorAt(0, WHITE);
    this.pupil = inst(bead, new THREE.MeshBasicMaterial({ color: '#14132b' }), n2); this.glint = inst(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff' }), n2);
    this.cross = inst(new Mold().bar(-1, -1, 1, 1, 0.5, 0.5, 0.1, 1).bar(-1, 1, 1, -1, 0.5, 0.5, 0.1, 1).build(), new THREE.MeshBasicMaterial({ color: '#14132b' }), n2);
    this.brow = inst(new Mold().bar(-0.052, 0, 0.052, 0, 0.026, 0.04, 0.012, 1).build(), new THREE.MeshBasicMaterial({ color: INK }), n2);
    for (const m of [this.bolt, this.eye]) for (let k = 0; k < m.count; k++) m.setColorAt(k, WHITE);
    this.j0 = []; let j = 0; for (const s of this.slots) { this.j0.push(j); j += s.bp.joints.length; }
  }
  /* o: pose {x,y,a}, x/y/z offsets, scale, color, out, eye (see CALM), pull(j) in -1..1, glow colour or null, hide */
  set(i, o) {
    const s = this.slots[i], { bp } = s, k = o.hide ? 0 : o.scale === undefined ? 1 : o.scale, lit = !!o.glow && !o.hide, p = o.pose, ox = o.x || 0, oy = o.y || 0, z = o.z || 0, col = _c.set(o.color); if (o.fade) col.lerp(GREY, o.fade);
    const X = v => ox + v * k, Y = v => oy + v * k;
    for (let q = 0; q < s.part.length; q++) {
      const c = Math.cos(p.a[q]) * k, e = Math.sin(p.a[q]) * k, id = s.part[q]; _m.set(c, -e, 0, X(p.x[q]), e, c, 0, Y(p.y[q]), 0, 0, k, z, 0, 0, 0, 1);
      this.body.setMatrixAt(id, _m); this.line.setMatrixAt(id, _m); this.body.setColorAt(id, col); if (lit) { this.glow.setMatrixAt(id, _m); this.glow.setColorAt(id, _g.set(o.glow)); }
      if (s.glow !== lit) this.glow.setVisibleAt(id, lit);
    }
    s.glow = lit;
    // hinges and muscles: a resting muscle nearly matches its letter, a pulling one goes red and fat
    _s.set(o.color).multiplyScalar(0.8); if (o.fade) _s.lerp(GREY, o.fade); _t.copy(_s).multiplyScalar(0.42);
    for (let j = 0; j < bp.joints.length; j++) {
      const q = bp.joints[j], n = this.j0[i] + j, ca = Math.cos(p.a[q.a]), sa = Math.sin(p.a[q.a]), cb = Math.cos(p.a[q.b]), sb = Math.sin(p.a[q.b]);
      const bx = p.x[q.a] + ca * q.ax - sa * q.ay, by = p.y[q.a] + sa * q.ax + ca * q.ay; _m.makeScale(k, k, k).setPosition(X(bx), Y(by), z + (D / 2 + 0.012) * k); this.bolt.setMatrixAt(n, _m);
      if (this.pull) { const pull = o.pull ? o.pull(j) : 0;
        for (let e = 0; e < 2; e++) {
          const r = s.rig[j][e], x0 = p.x[q.a] + ca * r.a[0] - sa * r.a[1], y0 = p.y[q.a] + sa * r.a[0] + ca * r.a[1], x1 = p.x[q.b] + cb * r.b[0] - sb * r.b[1], y1 = p.y[q.b] + sb * r.b[0] + cb * r.b[1];
          const L = Math.hypot(x1 - x0, y1 - y0) || 0.01, ux = (x1 - x0) / L, uy = (y1 - y0) / L, act = Math.max(0, pull * r.sign), fat = (0.017 + 0.02 * act) * Math.min(1.5, r.L / L) * k, len = L * k * (0.86 - 0.12 * act);
          _m.set(ux * len, -uy * fat, 0, X((x0 + x1) / 2), uy * len, ux * fat, 0, Y((y0 + y1) / 2), 0, 0, fat, z + (D / 2 + 0.004) * k, 0, 0, 0, 1); this.pull.setMatrixAt(n * 2 + e, _m); const v = _m.elements, w = 1 + 0.024 / Math.max(0.05, L), h = 1 + 0.011 * k / fat; v[0] *= w; v[1] *= w; v[4] *= h; v[5] *= h; v[10] *= 0.5; v[14] -= 0.006; this.sheath.setMatrixAt(n * 2 + e, _m); this.pull.setColorAt(n * 2 + e, _g.lerpColors(_s, TIGHT, Math.min(1, act * 1.3))); this.sheath.setColorAt(n * 2 + e, _g.lerpColors(_t, DARK, Math.min(1, act * 1.5)));
        } }
    }
    // face
    const f = FACE[s.name], e = o.eye || CALM, P0 = bp.parts[0], c = Math.cos(p.a[0]), sn = Math.sin(p.a[0]), lidCol = _c.set(o.color).multiplyScalar(0.72); if (o.fade) lidCol.lerp(GREY, o.fade * 0.7);
    _p.set(c * k, -sn * k, 0, X(p.x[0]), sn * k, c * k, 0, Y(p.y[0]), 0, 0, k, z, 0, 0, 0, 1);
    for (let q = 0; q < 2; q++) {
      const n = i * 2 + q, side = q ? 1 : -1, ex = f[0] - P0.cx + side * GAP, ey = f[1] - P0.cy, ez = D / 2 + 0.012;
      const at = (mesh, x, y, zz, sx, sy, sz, rx, rz) => { if (rx) _m.makeRotationX(rx); else if (rz) _m.makeRotationZ(rz); else _m.identity(); const v = _m.elements; v[0] *= sx; v[1] *= sx; v[2] *= sx; v[4] *= sy; v[5] *= sy; v[6] *= sy; v[8] *= sz; v[9] *= sz; v[10] *= sz; v[12] = x; v[13] = y; v[14] = zz; mesh.setMatrixAt(n, _q.multiplyMatrices(_p, _m)); };
      at(this.eye, ex, ey, ez, EYE, EYE, EYE); at(this.rim, ex, ey, ez - 0.004, EYE + 0.017, EYE + 0.017, 0.05);
      at(this.lidU, ex, ey, ez, EYE + 0.006, EYE + 0.006, EYE + 0.006, -1.25 + 2.5 * e.up || 1e-9); at(this.lidL, ex, ey, ez, EYE + 0.005, EYE + 0.005, EYE + 0.005, 1.25 - 2.5 * e.low || 1e-9);
      this.lidU.setColorAt(n, lidCol); this.lidL.setColorAt(n, lidCol);
      const lx = Math.max(-0.75, Math.min(0.75, e.x)) * 0.62, ly = Math.max(-0.75, Math.min(0.75, e.y)) * 0.62, lz = Math.sqrt(Math.max(0.1, 1 - lx * lx - ly * ly)), pr = e.cross ? 0 : 0.043 * e.pupil;
      at(this.pupil, ex + lx * EYE * 0.8, ey + ly * EYE * 0.8, ez + lz * EYE * 0.8, pr, pr, pr * 0.7); at(this.glint, ex + lx * EYE * 0.8 - 0.014, ey + ly * EYE * 0.8 + 0.016, ez + lz * EYE * 0.8 + pr * 0.62, pr * 0.3, pr * 0.3, pr * 0.2);
      const cr = e.cross ? 0.036 : 0; at(this.cross, ex, ey, ez + EYE * 0.86, cr, cr, cr);
      at(this.brow, ex + side * 0.012, ey + EYE + 0.062 + e.raise * 0.05, ez + 0.05, 1, 1, 1, 0, side * e.brow || 1e-9);
    }
  }
  flush() {
    const all = [this.bolt, this.eye, this.rim, this.lidU, this.lidL, this.pupil, this.glint, this.cross, this.brow]; if (this.pull) all.push(this.pull, this.sheath);
    for (const m of all) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}
