/* The places: a race hall with bleachers full of punctuation, and quieter practice halls. */
import { THREE, Mold, H, INK, SUN, paint } from './kit.js';
const S = self.Sim, X0 = S.X0, CELL = S.CELL, N = S.NCELL;
const rnd = seed => S.rng(seed);

/* ---------- floor materials, painted by hand (well, by loop) ---------- */
const grain = (c, w, h, r, n, dark, alongX = true) => { for (let i = 0; i < n; i++) { const y = r() * h, x = r() * w, l = (0.1 + r() * 0.5) * w; c.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${dark * r()})` : `rgba(255,255,255,${dark * 0.6 * r()})`; c.lineWidth = 0.6 + r() * 1.6; c.beginPath(); if (alongX) { c.moveTo(x, y); c.bezierCurveTo(x + l * 0.3, y + (r() - 0.5) * 7, x + l * 0.6, y + (r() - 0.5) * 7, x + l, y); } else { c.moveTo(y, x); c.lineTo(y, x + l); } c.stroke(); } };
const TEX = {
  boards: { size: 4.48, rough: 0.62, draw(c, w, h) { const r = rnd(5), P = 16, ph = h / P;
    for (let i = 0; i < P; i++) for (let x = -r() * w * 0.5; x < w;) { const L = w * (0.35 + r() * 0.35), v = r(); c.fillStyle = `hsl(${184 + v * 6},${58 - v * 8}%,${19 + v * 8}%)`; c.fillRect(x, i * ph, L, ph); c.fillStyle = 'rgba(0,18,22,.75)'; c.fillRect(x, i * ph, 2.5, ph); c.fillStyle = 'rgba(0,18,22,.5)'; for (const q of [0.22, 0.78]) { c.beginPath(); c.arc(x + 9, (i + q) * ph, 2, 0, 7); c.arc(x + L - 8, (i + q) * ph, 2, 0, 7); c.fill(); } x += L; }
    grain(c, w, h, r, 1500, 0.11); c.fillStyle = 'rgba(0,18,22,.7)'; for (let i = 0; i < P; i++) c.fillRect(0, i * ph - 1, w, 2.2); } },
  crumbs: { size: 2.24, rough: 0.95, draw(c, w, h) { const n = 8, q = w / n; c.fillStyle = '#4a48a8'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(24,22,78,.55)'; for (let i = 0; i < n; i += 2) { c.fillRect(i * q, 0, q, h); c.fillRect(0, i * q, w, q); }
    for (let i = 0; i < w; i += 4) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(i, 0, 1.6, h); c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(0, i, w, 1.6); } } },
  rug: { size: 2.8, rough: 1, draw(c, w, h) { c.fillStyle = '#7a1d4e'; c.fillRect(0, 0, w, h); const q = w / 8, band = (x, wd, col) => { c.fillStyle = col; c.fillRect(x, 0, wd, h); };
    band(0, q * 0.45, '#f2923c'); band(q * 0.45, q * 0.18, '#ffe0a8'); band(q * 4, q * 0.45, '#2a8f86'); band(q * 4.45, q * 0.18, '#ffe0a8');
    for (let j = 0; j < 8; j++) for (const [cx, col, s] of [[2.3, '#f2923c', 1], [2.3, '#7a1d4e', 0.62], [2.3, '#ffe0a8', 0.3], [6.3, '#c8386a', 1], [6.3, '#ffe0a8', 0.55], [6.3, '#7a1d4e', 0.3]]) { const x = cx * q, y = (j + 0.5) * q, e = q * 0.5 * s; c.fillStyle = col; c.beginPath(); c.moveTo(x - e * 1.7, y); c.lineTo(x, y - e); c.lineTo(x + e * 1.7, y); c.lineTo(x, y + e); c.fill(); }
    const r = rnd(9); for (let i = 0; i < 26000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)'; c.fillRect(r() * w, r() * h, 1.4, 4); } } },
  ramp: { size: 2.4, rough: 0.72, draw(c, w, h) { const r = rnd(3); c.fillStyle = '#a5683a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '70,30,10' : '235,170,110'},.10)`; c.fillRect(0, r() * h, w, 10 + r() * 50); } grain(c, w, h, r, 900, 0.16);
    c.strokeStyle = 'rgba(60,25,8,.35)'; for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h; for (let k = 1; k < 5; k++) { c.beginPath(); c.ellipse(x, y, k * 9, k * 4, 0, 0, 7); c.stroke(); } } c.fillStyle = 'rgba(50,20,5,.6)'; c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, h); c.fillStyle = '#e8dcc8'; for (const x of [22, w - 22]) for (const y of [22, h / 2, h - 22]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } } },
  polish: { size: 1.12, rough: 0.5, draw(c, w, h) { const q = w / 2, r = rnd(4); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#0c4348' : '#2c8d80'; c.fillRect(i * q, j * q, q, q); } for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(255,255,255,${0.05 * r()})`; c.beginPath(); c.ellipse(r() * w, r() * h, 3 + r() * 20, 1 + r() * 4, 0.6, 0, 7); c.fill(); } c.fillStyle = 'rgba(0,20,24,.8)'; for (let i = 0; i < 2; i++) { c.fillRect(i * q - 1.5, 0, 3, h); c.fillRect(0, i * q - 1.5, w, 3); } } },
};
const texOf = {};
const floorTex = k => texOf[k] || (texOf[k] = paint(k === 'polish' ? 512 : 1024, k === 'polish' ? 512 : 1024, TEX[k].draw));

/* Lanes, metre lines, the chequered finish and pools of lamp light are drawn in the floor's own shader, so they stay crisp at any zoom. */
function floorMaterial(kind, u, env) {
  const m = new THREE.MeshStandardMaterial({ map: floorTex(kind), roughness: TEX[kind].rough, metalness: 0, envMap: env, envMapIntensity: kind === 'polish' ? 0.55 : 0.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uSize: { value: TEX[kind].size } });
    s.vertexShader = 'attribute float gloss;varying float vGloss;varying vec3 vW;uniform float uSize;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2(position.x,-position.z)/uSize;vW=position;vGloss=gloss;');
    s.fragmentShader = 'varying float vGloss;varying vec3 vW;uniform float uHalf,uGap,uLit,uTrack;\nfloat ln(float d,float a,float w){a=max(a,1e-4);return (1.-smoothstep(w,w+a*1.2,abs(d)))*min(1.,w*3./a);}\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float z=vW.z,x=vW.x,inT=step(abs(z),uHalf);
        diffuseColor.rgb=mix(diffuseColor.rgb*.62,diffuseColor.rgb,max(inT,1.-uTrack));
        float lane=(z+uHalf)/uGap,li=floor(lane+.5),fade=clamp(1.-fwidth(lane)*3.,0.,1.);
        diffuseColor.rgb*=1.-.10*inT*uTrack*fade*step(.5,fract(lane*.5));
        float aw=fwidth(z),ax=fwidth(x);float a=ln((lane-li)*uGap,aw,.012)*step(abs(z),uHalf+.02)*step(-1.7,x)*step(x,11.9)*.34*uTrack;
        float mi=floor(x+.5);a=max(a,ln(x-mi,ax,.008)*inT*step(.5,mi)*step(mi,9.5)*.22);a=max(a,ln(x,ax,.035)*inT*.9);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.97,.88),a);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.62,.66),vGloss*.28);
        float fx=(x-${S.ROOM.toFixed(1)})/.17;if(fx>0.&&fx<3.&&inT>.5){vec2 g=vec2(fx,(z+uHalf)/(uGap/3.));float ck=mod(floor(g.x)+floor(g.y),2.);float blur=clamp(fwidth(g.y)*1.3-.3,0.,1.);ck=mix(ck,.5,blur);diffuseColor.rgb=mix(vec3(.012,.011,.045),vec3(.95),ck);}
        vec2 pq=vec2(mod(x+1.,4.)-2.,(abs(z)-uHalf*.45)*.75);float pool=exp(-dot(pq,pq)*.22);diffuseColor.rgb*=mix(1.,.66+.52*pool,uLit);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,vGloss);');
  };
  m.customProgramCacheKey = () => 'floor'; return m;
}
/* A strip of floor between two cells, following the real height map the letters walk on. */
function strip(floor, i0, i1, z0, z1, caps) {
  const p = [], n = [], u = [], gl = [], ix = [];
  for (let k = i0; k < i1; k++) {
    const xa = X0 + k * CELL, xb = xa + CELL, a = floor.h[k], b = floor.h[k + 1], s = (b - a) / CELL, l = Math.sqrt(1 + s * s), o = p.length / 3, wet = floor.mu[k] < 0.8 ? 1 : 0;
    p.push(xa, a, z0, xb, b, z0, xb, b, z1, xa, a, z1); for (let q = 0; q < 4; q++) { n.push(-s / l, 1 / l, 0); u.push(0, 0); gl.push(wet); } ix.push(o, o + 2, o + 1, o, o + 3, o + 2);
    if (caps && (a || b)) { const e = p.length / 3; p.push(xa, 0, z1, xb, 0, z1, xb, b, z1, xa, a, z1); for (let q = 0; q < 4; q++) { n.push(0, 0, 1); u.push(0, 0); gl.push(0); } ix.push(e, e + 1, e + 2, e, e + 2, e + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('gloss', new THREE.Float32BufferAttribute(gl, 1)); g.setIndex(ix); return g;
}
/* Letters painted flat, for the start boxes and the wall. */
export function drawLetter(c, name, x, y, k, color) {
  c.strokeStyle = color; c.lineWidth = 2 * H * k; c.lineJoin = 'round'; c.lineCap = 'butt';
  for (const p of self.LETTERS[name].parts) for (const s of p) { c.beginPath(); s.forEach(([a, b], i) => i ? c.lineTo(x + a * k, y - b * k) : c.moveTo(x + a * k, y - b * k)); c.stroke(); }
  c.fillStyle = color; for (const [, , a, b] of self.LETTERS[name].joints) { c.beginPath(); c.arc(x + a * k, y - b * k, H * k, 0, 7); c.fill(); }
}
const widthOf = n => { let m = 0; for (const p of self.LETTERS[n].parts) for (const s of p) for (const [x] of s) m = Math.max(m, x); return m + 0.1; };
export function writeLetters(c, text, x, y, k, color) { for (const ch of text) { if (ch === ' ') { x += 0.55 * k; continue; } drawLetter(c, ch, x, y, k, color); x += (widthOf(ch) + 0.17) * k; } return x; }

/* ---------- the crowd: punctuation, naturally ---------- */
const MARKS = [
  { e: [.12, .72], s: [[[.12, .34], [.12, .98]]], d: [[.12, .1, .1]] },
  { e: [.3, .9], s: [[[.04, .7], [.12, .9], [.3, .96], [.46, .82], [.38, .62], [.24, .52], [.24, .34]]], d: [[.24, .1, .1]] },
  { e: [.28, .5], s: [[[.28, .16], [.28, .84]], [[-.01, .33], [.57, .67]], [[-.01, .67], [.57, .33]]], d: [] },
  { e: [.36, .62], s: [[[.2, .05], [.28, .95]], [[.46, .05], [.54, .95]], [[.02, .32], [.7, .32]], [[.04, .66], [.72, .66]]], d: [] },
  { e: [.18, .66], s: [[[.22, .16], [.1, -.02]]], d: [[.18, .6, .17], [.2, .2, .12]] },
  { e: [.36, .56], s: [[[.06, .05], [.66, .95]]], d: [[.14, .76, .15], [.58, .22, .15]] },
  { e: [.3, .5], s: [[[.3, .14], [.3, .86]], [[-.05, .5], [.65, .5]]], d: [] },
  { e: [.2, .18], s: [], d: [[.2, .2, .2]] },
];
function crowd(group, seats, u, env) {
  const r = rnd(77), geos = MARKS.map(k => { const m = new Mold(); for (const s of k.s) s.forEach(([x, y], i) => { if (i) m.bar(...s[i - 1], x, y, 0.19, 0.2, 0.05, 1); if (i && i < s.length - 1) m.coin(x, y, 0.095, 0.2, 0.05, 10, 1); }); for (const [x, y, q] of k.d) m.coin(x, y, q, 0.24, 0.06, 14, 1); return m.build(); });
  const bob = 'uniform float uT,uJoy;\nfloat bob(float x){float h=fract(sin(x*12.9898)*43758.5);return abs(sin(uT*(3.+4.*h)+h*6.28))*(.02+.30*uJoy*(.4+.6*h));}\n';
  const mat = new THREE.MeshLambertMaterial(); mat.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = bob + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=bob(floor(batchingMatrix[3].x*50.+.5));'); };
  const b = new THREE.BatchedMesh(seats.length, geos.reduce((a, g) => a + g.attributes.position.count, 0), geos.reduce((a, g) => a + g.index.count, 0), mat); b.perObjectFrustumCulled = false; b.sortObjects = false; b.frustumCulled = false;
  const ids = geos.map(g => b.addGeometry(g)), m = new THREE.Matrix4(), col = new THREE.Color(), tones = ['#e8806a', '#d9687a', '#b65a86', '#8c5596', '#f09a72', '#c9738f', '#7a5ea6'];
  const dots = (R, color, zf) => { const g = new THREE.CircleGeometry(R, 10), q = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color }), seats.length * 2), ph = new Float32Array(seats.length * 2); g.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 1)); q.material.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute float ph;' + bob + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=bob(ph);'); }; q.frustumCulled = false; group.add(q); return { q, ph, zf }; };
  const white = dots(0.075, '#fff', 0.13), black = dots(0.038, INK, 0.135);
  seats.forEach(([x, y, z], i) => { const k = Math.floor(r() * MARKS.length), id = b.addInstance(ids[k]), px = Math.round((x + (r() - 0.5) * 0.12) * 50) / 50, e = MARKS[k].e; m.makeTranslation(px, y, z); b.setMatrixAt(id, m); b.setColorAt(id, col.set(tones[Math.floor(r() * tones.length)]));
    for (const w of [white, black]) for (const s of [0, 1]) { m.makeTranslation(px + e[0] + (s ? 0.08 : -0.08) + (w === black ? 0.012 : 0), y + e[1], z + w.zf); w.q.setMatrixAt(i * 2 + s, m); w.ph[i * 2 + s] = Math.floor(px * 50 + 0.5); } });
  group.add(b); return b;
}

/* ---------- halls ---------- */
export class Venue {
  constructor({ lanes, gap, env, names = null, hall = 'race', fans = true }) {
    Object.assign(this, { lanes, gap, env }); this.half = lanes * gap / 2; const race = hall === 'race', g = this.group = new THREE.Group(), half = this.half;
    this.u = { uHalf: { value: half }, uGap: { value: gap }, uLit: { value: 1 }, uTrack: { value: 1 } }; this.cu = { uT: { value: 0 }, uJoy: { value: 0 } };
    this.track = new THREE.Group(); g.add(this.track); this.mats = {};
    const P = race ? { wall: '#f39a80', top: '#ffd0b8', trim: '#c5455a', step: ['#a83e5b', '#8f3558'], write: '#fff3df' } : { wall: '#4d3f86', top: '#7a67b8', trim: '#2f2a63', step: ['#3b3372', '#332c66'], write: '#ffc928' }; this.tone = P.wall;
    const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; }, lam = c => new THREE.MeshLambertMaterial({ color: c });
    const back = -half - (race ? 5.3 : 1.7), W = 46, tall = race ? 6.4 : 4.4;
    // back wall: a painted frieze with every letter in it
    const text = race ? 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG' : 'PRACTICE MAKES PERFECT';
    const wall = paint(4096, Math.round(4096 * tall / W), (c, w, h) => { const k = w / W, gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P.top); gr.addColorStop(1, P.wall); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const fy = race ? 1.35 : 2.35, fh = race ? 0.95 : 1.35; c.fillStyle = P.trim; c.fillRect(0, fy * k, w, fh * k); c.fillStyle = SUN; c.fillRect(0, (fy - 0.1) * k, w, 0.1 * k); c.fillRect(0, (fy + fh) * k, w, 0.1 * k);
      const probe = document.createElement('canvas').getContext('2d'), unit = writeLetters(probe, text, 0, 0, 100, INK) / 100, size = Math.min(0.8, (race ? 20.5 : 24) / unit), len = unit * size * k; writeLetters(c, text, (w - len) / 2 + (race ? 0.6 : 1) * k, (fy + fh / 2 + size / 2) * k, size * k, P.write);
      if (!race) { c.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < W; x += 1) c.fillRect(x * k, (fy + fh + 0.1) * k, 0.5 * k, h); } }, { clamp: true });
    mesh(new THREE.PlaneGeometry(W, tall), new THREE.MeshLambertMaterial({ map: wall }), 4, tall / 2, back);
    // finish-end wall
    const end = paint(1024, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P.top); gr.addColorStop(1, P.wall); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = P.trim; c.fillRect(0, h * 0.8, w, h * 0.2); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.05)'; c.beginPath(); c.moveTo(w / 2, h); c.arc(w / 2, h, w, Math.PI + i * Math.PI / 9, Math.PI + (i + 1) * Math.PI / 9); c.fill(); } }, { clamp: true });
    const ew = mesh(new THREE.PlaneGeometry(half * 2 + 26, tall), new THREE.MeshLambertMaterial({ map: end }), race ? 18 : 15, tall / 2, back + half + 13); ew.rotation.y = -Math.PI / 2;
    // bleachers
    if (race) { const seats = []; for (let r = 0; r < 4; r++) { const z = -half - 1.5 - r * 0.95, y = 0.35 + r * 0.5; mesh(new THREE.BoxGeometry(24, y, 0.95), lam(P.step[r % 2]), 5.2, y / 2, z); mesh(new THREE.BoxGeometry(24, 0.06, 0.12), lam(SUN), 5.2, y + 0.005, z + 0.45); if (fans) for (let x = -6.4 + (r % 2) * 0.35; x < 16.6; x += 0.74) seats.push([x, y, z - 0.1]); } if (fans) this.fans = crowd(g, seats, this.cu, env); }
    // lamps
    const shade = new THREE.LatheGeometry([[0.06, 0.5], [0.1, 0.42], [0.2, 0.36], [0.44, 0.06], [0.47, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 20), lampMat = new THREE.MeshLambertMaterial({ color: race ? '#c5455a' : '#ffc928', side: THREE.DoubleSide }), glow = new THREE.MeshBasicMaterial({ color: '#fff3c9' });
    for (let i = 0; i < 4; i++) { const x = -1 + i * 4 + 2, z = -half - 0.4; mesh(shade, lampMat, x, 3.15, z); const b = mesh(new THREE.SphereGeometry(0.2, 12, 8), glow, x, 3.15, z); b.receiveShadow = false; mesh(new THREE.CylinderGeometry(0.018, 0.018, 4), lam(INK), x, 5.6, z); }
    // finish posts with flags
    const post = new Mold().bar(0, 0, 0, 2.3, 0.14, 0.14, 0.04, 1).build();
    for (const z of [-half - 0.28, half + 0.28]) { mesh(post, lam(SUN), S.ROOM + 0.25, 0, z).castShadow = true; const f = paint(128, 96, (c, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : INK; c.fillRect(i * w / 4, j * h / 3, w / 4, h / 3); } }); mesh(new THREE.PlaneGeometry(0.72, 0.54), new THREE.MeshLambertMaterial({ map: f, side: THREE.DoubleSide }), S.ROOM + 0.67, 2.0, z); }
    // start boxes: the lane's own letter, painted on the floor
    if (names) { const A = paint(2048, 1024, (c, w, h) => names.forEach((n, i) => { const k = w / 7 / 1.25, cx = (i % 7) * w / 7, cy = Math.floor(i / 7) * h / 4; drawLetter(c, n, cx + (w / 7 - (widthOf(n) - 0.1) * k * 0.82) / 2, cy + h / 4 * 0.9, k * 0.82, '#fff'); }));
      const p = [], uv = [], ix = [], nn = []; names.forEach((n, i) => { const z = this.z(i), s = gap * 0.44, o = p.length / 3, a = (i % 7) / 7, b = 1 - (Math.floor(i / 7) + 1) / 4, x = -1.45; p.push(x - s, 0.004, z + s, x + s, 0.004, z + s, x + s, 0.004, z - s, x - s, 0.004, z - s); uv.push(a, b, a + 1 / 7, b, a + 1 / 7, b + 0.25, a, b + 0.25); for (let q = 0; q < 4; q++) nn.push(0, 1, 0); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); geo.setIndex(ix);
      const m = mesh(geo, new THREE.MeshLambertMaterial({ map: A, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); m.renderOrder = 1; }
  }
  z(lane) { return (lane - (this.lanes - 1) / 2) * this.gap; }
  mat(kind) { return this.mats[kind] || (this.mats[kind] = floorMaterial(kind, this.u, this.env)); }
  setFloor(floor) {
    if (this.floor === floor) return; this.floor = floor; for (const m of [...this.track.children]) { this.track.remove(m); m.geometry.dispose(); }
    const half = this.half, add = (g, m) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; this.track.add(q); return q; }, at = x => Math.round((x - X0) / CELL);
    const flat = { h: new Float64Array(N), mu: new Float64Array(N).fill(0.9) };
    // one big floor, with the special sections let into the track
    const cuts = floor.zones.map(z => { let a = at(z.a), b = at(z.b); while (b < N - 2 && floor.h[b] > 0) b++; while (floor.h[a] > 0 && a > 1) a--; return { k: z.k, a, b }; }); for (let i = 1; i < cuts.length; i++) cuts[i].a = Math.max(cuts[i].a, cuts[i - 1].b);
    let i = 0; const last = N - 2, base = this.mat('boards'); for (const c of [...cuts, { a: last, b: last }]) { if (c.a > i) add(strip(floor, i, c.a, -half, half), base); if (c.b > c.a) add(strip(floor, c.a, c.b, -half, half, true), this.mat(c.k)); i = c.b; }
    for (const s of [-1, 1]) add(strip(flat, 0, last, s < 0 ? -half - 14 : half, s < 0 ? -half : half + 16), base);
    const far = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2); add(far, new THREE.MeshLambertMaterial({ color: '#0b3a3f' })).position.y = -0.03;
    // edging strips, rug fringe, hazard tape and real crumbs
    const trim = (x, w, mat) => { const y = Math.max(0, S.floorAt(floor, x)); const q = add(new THREE.BoxGeometry(w, 0.012, half * 2), mat); q.position.set(x, y + 0.004, 0); };
    for (const c of cuts) {
      const xa = X0 + c.a * CELL, xb = X0 + c.b * CELL;
      if (c.k === 'ramp') { const t = this.tape || (this.tape = new THREE.MeshLambertMaterial({ map: paint(64, 64, (q, w) => { q.fillStyle = SUN; q.fillRect(0, 0, w, w); q.fillStyle = INK; for (let k = -1; k < 2; k++) { q.beginPath(); q.moveTo(k * w, w); q.lineTo(k * w + w, 0); q.lineTo(k * w + w * 1.5, 0); q.lineTo(k * w + w / 2, w); q.fill(); } }) })); for (const x of [xa + 0.05, xb - 0.05]) { const g = new THREE.PlaneGeometry(0.12, half * 2).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setY(k, u.getY(k) * half * 2 / 0.24); add(g, t).position.set(x, S.floorAt(floor, x) + 0.012, 0); } }
      else if (c.k === 'rug') { const n = Math.round(half * 2 / 0.09), f = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.014, 0.03), this.cord || (this.cord = new THREE.MeshLambertMaterial({ color: '#ffe0a8' })), n * 2), m = new THREE.Matrix4(), r = rnd(8); for (let k = 0; k < n * 2; k++) { m.makeRotationY((r() - 0.5) * 0.5).setPosition((k % 2 ? xb + 0.08 : xa - 0.08), 0.01, -half + (Math.floor(k / 2) + 0.5) * 0.09); f.setMatrixAt(k, m); } this.track.add(f); }
      else trim(xa, 0.05, this.brass || (this.brass = new THREE.MeshStandardMaterial({ color: '#d9a94a', roughness: 0.35, metalness: 0.7, envMap: this.env }))), trim(xb, 0.05, this.brass);
      if (c.k === 'crumbs') { const spots = []; for (let k = c.a; k < c.b; k++) if (floor.h[k] > 0) spots.push(k); const per = this.lanes * 5, r = rnd(floor.seed + 3), f = new THREE.InstancedMesh(this.bit || (this.bit = new THREE.IcosahedronGeometry(1, 0)), this.bake || (this.bake = new THREE.MeshLambertMaterial({ color: '#fff', flatShading: true })), Math.max(1, spots.length * per)), m = new THREE.Matrix4(), e = new THREE.Euler(), col = new THREE.Color(), q = new THREE.Quaternion(); let n = 0;
        for (const k of spots) for (let j = 0; j < per; j++) { const hh = floor.h[k], s = hh * (0.5 + r() * 0.45), x = X0 + k * CELL + (r() - 0.5) * 0.09; m.compose(new THREE.Vector3(x, Math.max(0.004, S.floorAt(floor, x) - s * 0.25), -half + r() * half * 2), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(s * 1.5, s, s * 1.3)); f.setMatrixAt(n, m); f.setColorAt(n++, col.set(['#e8a24a', '#c97a2b', '#f5c679', '#a85f22'][Math.floor(r() * 4)])); } f.count = n; f.receiveShadow = true; this.track.add(f); }
    }
  }
  tick(dt, joy) { this.cu.uT.value += dt; this.cu.uJoy.value += (joy - this.cu.uJoy.value) * Math.min(1, dt * 4); }
}
