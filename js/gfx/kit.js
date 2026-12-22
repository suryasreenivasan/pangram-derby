/* Building blocks for the 3D view: chunky rounded shapes, floor decals and particles.
   Nothing in js/gfx can affect the simulation: it only ever reads poses. */
import * as THREE from '../../vendor/three/three.module.min.js';
export { THREE };
export const INK = '#1c1b3a', SUN = '#ffc928', H = self.Sim.HALF;

/* Collects vertices for one merged geometry. */
export class Mold {
  constructor() { this.p = []; this.n = []; this.i = []; }
  get count() { return this.p.length / 3; }
  /* A bar from a to b with rounded edges, w wide and d deep. */
  bar(ax, ay, bx, by, w, d, r = 0.035, detail = 2, z = 0) {
    const t = boxTemplate(detail), L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, mx = (ax + bx) / 2, my = (ay + by) / 2, o = this.count;
    r = Math.min(r, L / 2, w / 2, d / 2);
    for (let k = 0; k < t.n.length; k += 3) {
      const nx = t.n[k], ny = t.n[k + 1], nz = t.n[k + 2], x = t.s[k] * (L / 2 - r) + nx * r, y = t.s[k + 1] * (w / 2 - r) + ny * r;
      this.p.push(mx + ux * x - uy * y, my + uy * x + ux * y, z + t.s[k + 2] * (d / 2 - r) + nz * r); this.n.push(ux * nx - uy * ny, uy * nx + ux * ny, nz);
    }
    for (const q of t.i) this.i.push(o + q); return this;
  }
  /* A thick coin facing the viewer. */
  coin(cx, cy, R, d, r = 0.035, sides = 18, detail = 2, z = 0) {
    const prof = [[0, d / 2, 0, 1]], o = this.count; r = Math.min(r, R, d / 2);
    for (let k = 0; k <= detail; k++) { const a = k / detail * Math.PI / 2; prof.push([R - r + r * Math.sin(a), d / 2 - r + r * Math.cos(a), Math.sin(a), Math.cos(a)]); }
    for (let k = detail; k >= 0; k--) { const a = k / detail * Math.PI / 2; prof.push([R - r + r * Math.sin(a), -d / 2 + r - r * Math.cos(a), Math.sin(a), -Math.cos(a)]); }
    prof.push([0, -d / 2, 0, -1]);
    for (const [q, h, nr, nz] of prof) for (let s = 0; s < sides; s++) { const a = s / sides * Math.PI * 2, c = Math.cos(a), e = Math.sin(a); this.p.push(cx + q * c, cy + q * e, z + h); this.n.push(nr * c, nr * e, nz); }
    for (let k = 0; k + 1 < prof.length; k++) for (let s = 0; s < sides; s++) { const a = o + k * sides + s, b = o + k * sides + (s + 1) % sides, c = a + sides, e = b + sides; if (k) this.i.push(a, c, b); if (k + 2 < prof.length) this.i.push(b, c, e); else this.i.push(a, c, b); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const boxes = {};
function boxTemplate(detail) {
  if (boxes[detail]) return boxes[detail];
  const m = detail * 2 + 1, b = new THREE.BoxGeometry(1, 1, 1, m, m, m), P = b.attributes.position.array, s = [], n = [], h = 0.5 / m;
  for (let i = 0; i < P.length; i += 3) { const v = [0, 1, 2].map(k => P[i + k] - Math.sign(P[i + k]) * h), l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) { s.push(Math.sign(P[i + k])); n.push(v[k] / l); } }
  return boxes[detail] = { s, n, i: Array.from(b.index.array) };
}

/* A canvas painted once and used as a texture. */
export function paint(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/* One material for nearly everything: soft daylight plus a painted-on reflection of a bright hall, stronger at the edges.
   Sharing it matters. Every different shader takes the graphics driver up to a second to build on a small laptop. */
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true;
export const HALL = `
vec3 hall(vec3 r){vec3 c=mix(vec3(.16,.13,.22),vec3(.95,.86,.78),smoothstep(-.35,.75,r.y));c+=vec3(3.,2.75,2.3)*smoothstep(.86,.97,dot(r,vec3(-.36,.86,.36)));c+=vec3(.5,.75,1.)*smoothstep(.8,1.,dot(r,vec3(.8,.35,-.48)));return c;}
vec3 sheen(vec3 light,vec3 nrm,vec3 view,float k,float sharp){vec3 r=(vec4(reflect(-view,nrm),0.)*viewMatrix).xyz;float f=1.-clamp(dot(nrm,view),0.,1.);return light+hall(normalize(r))*k*(sharp+(1.-sharp)*f*f*f);}
`;
export function toy(color, shine = 0.35, o = {}) {
  const m = new THREE.MeshLambertMaterial({ color, map: o.map || blank, ...o.extra }), u = { value: shine };
  m.onBeforeCompile = s => { s.uniforms.uShine = u; if (o.uniforms) Object.assign(s.uniforms, o.uniforms); s.fragmentShader = 'uniform float uShine;\n' + s.fragmentShader.replace('void main() {', HALL + 'void main() {').replace('#include <opaque_fragment>', 'outgoingLight=sheen(outgoingLight,normal,normalize(vViewPosition),uShine,.16);\n#include <opaque_fragment>'); if (o.vertex) s.vertexShader = o.vertex(s.vertexShader); };
  m.customProgramCacheKey = () => 'toy' + (o.key || ''); return m;
}

/* Flat marks on the floor: soft shadows and scuffs. A ring buffer, one draw call. */
export class Decals {
  constructor(max, { soft = true, order = 1 } = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const q of [this.a, this.b, this.c]) q.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('ia', this.a); g.setAttribute('ib', this.b); g.setAttribute('ic', this.c); g.instanceCount = 0; this.max = max; this.at = 0; this.g = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 * order, polygonOffsetUnits: -2 * order,
      vertexShader: 'attribute vec4 ia,ib,ic;varying vec2 q;varying vec4 col;void main(){q=position.xz;col=ic;vec3 p=vec3(position.x*ib.x,0.,position.z*ib.y);p.y+=p.x*ib.z;gl_Position=projectionMatrix*viewMatrix*vec4(ia.xyz+p,1.);}',
      fragmentShader: soft ? 'varying vec2 q;varying vec4 col;void main(){float d=max(0.,1.-dot(q,q));gl_FragColor=vec4(col.rgb,col.a*d*d);}'
        : 'varying vec2 q;varying vec4 col;void main(){float n=fract(sin(floor(q.y*5.+col.a*90.)*12.9)*43.7);float d=(1.-q.x*q.x)*(1.-q.y*q.y);gl_FragColor=vec4(col.rgb,col.a*smoothstep(0.,.6,d)*(.35+.65*n));}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  put(i, x, y, z, sx, sz, slope, r, g, b, a) { this.a.setXYZW(i, x, y, z, 0); this.b.setXYZW(i, sx, sz, slope, 0); this.c.setXYZW(i, r, g, b, a); }
  add(...v) { this.put(this.at, ...v); this.at = (this.at + 1) % this.max; this.g.instanceCount = Math.min(this.max, Math.max(this.g.instanceCount, this.at || this.max)); this.dirty(); }
  show(n) { this.g.instanceCount = n; this.dirty(); }
  dirty() { this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; }
  clear() { this.at = 0; this.g.instanceCount = 0; }
}

/* Dust puffs, crumbs and confetti: little squares that face the camera, moved here on the CPU. */
export class Bits {
  constructor(max) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.k = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    for (const q of [this.a, this.c, this.k]) q.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('ia', this.a); g.setAttribute('ic', this.c); g.setAttribute('ik', this.k); g.instanceCount = 0; this.g = g; this.max = max; this.list = [];
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 ia,ic;attribute vec2 ik;varying vec2 q;varying vec4 col;varying float hard;void main(){q=position.xy;col=ic;hard=ik.x;float s=sin(ik.y),c=cos(ik.y);vec2 p=mat2(c,s,-s,c)*(position.xy*vec2(1.,mix(1.,abs(cos(ik.y*2.3))*.9+.1,hard)));vec4 v=viewMatrix*vec4(ia.xyz,1.);v.xy+=p*ia.w;gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec2 q;varying vec4 col;varying float hard;void main(){float d=clamp(1.-dot(q,q),0.,1.);gl_FragColor=vec4(col.rgb,col.a*mix(d,1.,hard));}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(b) { if (this.list.length < this.max) this.list.push(b); }
  tick(dt) {
    let n = 0;
    for (const b of this.list) {
      b.age += dt; if (b.age >= b.life) continue; this.list[n] = b;
      const drag = Math.exp(-b.drag * dt); b.vx *= drag; b.vz *= drag; b.vy = b.vy * drag - b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.spin * dt;
      if (b.y < b.floor) { b.y = b.floor; b.vy *= -0.3; b.vx *= 0.5; b.vz *= 0.5; }
      const u = b.age / b.life; this.a.setXYZW(n, b.x, b.y, b.z, b.size * (1 + b.grow * u)); this.c.setXYZW(n, b.c[0], b.c[1], b.c[2], b.alpha * (1 - u * u)); this.k.setXY(n, b.hard, b.r); n++;
    }
    this.list.length = n; this.g.instanceCount = n; this.a.needsUpdate = this.c.needsUpdate = this.k.needsUpdate = true;
  }
  puff(x, y, z, vx, amount, col, r) { this.add({ x, y, z, vx: vx * 0.3 + (r() - 0.5) * 0.5, vy: 0.15 + r() * 0.35 * amount, vz: (r() - 0.5) * 0.5, g: -0.1, drag: 2.5, floor: -1, age: 0, life: 0.45 + r() * 0.5, size: 0.04 + 0.05 * amount * r(), grow: 2.2, alpha: 0.3 + 0.25 * amount, c: col, hard: 0, r: r() * 6, spin: 0 }); }
  chip(x, y, z, vx, col, r, size = 0.018) { this.add({ x, y, z, vx: vx * 0.5 + (r() - 0.5), vy: 0.8 + r() * 1.4, vz: (r() - 0.5) * 0.9, g: 9.8, drag: 0.4, floor: y, age: 0, life: 0.7 + r() * 0.5, size: size * (0.7 + r()), grow: 0, alpha: 1, c: col, hard: 1, r: r() * 6, spin: (r() - 0.5) * 20 }); }
  shoot(x, y, z, vx, col, r) { this.add({ x, y, z: z + (r() - 0.5) * 0.4, vx: vx * (0.5 + r()), vy: 3.6 + r() * 3.2, vz: (r() - 0.5) * 1.6, g: 5.5, drag: 0.9, floor: 0.02, age: 0, life: 4 + r() * 3, size: 0.04 + r() * 0.03, grow: 0, alpha: 1, c: col, hard: 1, r: r() * 6, spin: 3 + r() * 6 }); }
  confetti(x, y, z, col, r, wide = 3) { this.add({ x: x + (r() - 0.5) * wide, y: y + r() * 1.5, z: z + (r() - 0.5) * 2, vx: (r() - 0.5) * 1.5, vy: 0.5 + r() * 2, vz: (r() - 0.5), g: 2.4, drag: 1.1, floor: 0.02, age: 0, life: 3 + r() * 2.5, size: 0.035 + r() * 0.03, grow: 0, alpha: 1, c: col, hard: 1, r: r() * 6, spin: 3 + r() * 6 }); }
}
export const rgb = hex => { const c = new THREE.Color(hex); c.convertLinearToSRGB(); return [c.r, c.g, c.b]; }; // for the plain shaders above, which write sRGB directly
