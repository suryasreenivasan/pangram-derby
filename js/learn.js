/* How a letter learns: separable CMA-ES, an evolution strategy. Each generation it makes a batch of slightly
   different brains, tries them all, and moves its best guess towards the ones that got furthest.
   Nobody shows it how to walk; it is only told how far it got. */
(function (g) {
  const S = g.Sim, TRY_SECONDS = 10;
  const exp = x => { let y = 1 + x / 1024; for (let i = 0; i < 10; i++) y *= y; return y; }; // same in every browser
  const ln2 = 0.6931471805599453;
  const log = x => { let k = 0; while (x > 1.5) { x /= 2; k++; } while (x < 0.75) { x *= 2; k--; } const z = (x - 1) / (x + 1), q = z * z; return k * ln2 + 2 * z * (1 + q / 3 + q * q / 5 + q * q * q / 7 + q * q * q * q / 9 + q * q * q * q * q / 11); };

  /* One attempt. Score = metres travelled in 10 s, minus a little for wobbling and wasted effort. Falling ends the try. */
  function attempt(name, genome, floor, startSeed, seconds) {
    const c = new S.Creature(name, genome, floor, startSeed), steps = Math.round((seconds || TRY_SECONDS) / S.DT);
    let wob = 0, i = 0;
    for (; i < steps && !c.fell; i++) { c.step(); if (!c.bp.rolls) wob += c.a[0] * c.a[0]; }
    const dist = c.comX(), alive = i / steps;
    return { dist, alive, fell: c.fell, score: dist + alive - 0.6 * wob / steps - 0.004 * c.work / c.bp.mass - (c.fell ? 0.5 : 0), c };
  }

  class Learner {
    constructor(name, seed, lambda) {
      this.name = name; this.n = S.blueprint(name).nParams; this.lambda = lambda || 24; this.seed = seed;
      this.rand = S.rng(seed * 1000 + name.charCodeAt(0)); this.gen = 0; this.sigma = 0.5;
      const n = this.n, L = this.lambda, mu = L >> 1; this.mu = mu;
      this.mean = new Float64Array(n); this.C = new Float64Array(n).fill(1); this.pc = new Float64Array(n); this.ps = new Float64Array(n);
      this.wt = []; let s = 0, s2 = 0; for (let i = 0; i < mu; i++) { const v = log(mu + 0.5) - log(i + 1); this.wt.push(v); s += v; }
      this.wt = this.wt.map(v => v / s); for (const v of this.wt) s2 += v * v; const me = this.me = 1 / s2;
      this.cs = (me + 2) / (n + me + 5); this.ds = 1 + this.cs + 2 * Math.max(0, Math.sqrt((me - 1) / (n + 1)) - 1); this.cc = (4 + me / n) / (n + 4 + 2 * me / n);
      const c1 = 2 / ((n + 1.3) * (n + 1.3) + me), cm = Math.min(1 - c1, 2 * (me - 2 + 1 / me) / ((n + 2) * (n + 2) + me));
      const boost = (n + 2) / 3; this.c1 = Math.min(0.5, c1 * boost); this.cm = Math.min(0.5, cm * boost); this.chi = Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n));
    }
    gauss() { let s = -6; for (let i = 0; i < 12; i++) s += this.rand(); return s; }
    /* floorsFor(gen) returns [[floor, startSeed], ...]; every brain in the batch meets the same floors. */
    generation(floors) {
      const { n, lambda: L } = this, pop = [];
      for (let k = 0; k < L; k++) {
        const z = new Float64Array(n), x = new Float64Array(n);
        for (let i = 0; i < n; i++) { z[i] = this.gauss() * Math.sqrt(this.C[i]); x[i] = this.mean[i] + this.sigma * z[i]; }
        let score = 0, dist = 0; for (const [f, s] of floors) { const r = attempt(this.name, x, f, s); score += r.score; dist += r.dist; }
        pop.push({ x, z, score: score / floors.length, dist: dist / floors.length, k });
      }
      if (!this.gen) this.first = pop[0].x; // the very first brain it ever tried
      pop.sort((a, b) => b.score - a.score || a.k - b.k);
      const old = this.mean, zw = new Float64Array(n); this.mean = new Float64Array(n);
      for (let q = 0; q < this.mu; q++) for (let i = 0; i < n; i++) zw[i] += this.wt[q] * pop[q].z[i];
      let ps2 = 0;
      for (let i = 0; i < n; i++) { this.mean[i] = old[i] + this.sigma * zw[i]; this.ps[i] = (1 - this.cs) * this.ps[i] + Math.sqrt(this.cs * (2 - this.cs) * this.me) * zw[i] / Math.sqrt(this.C[i]); ps2 += this.ps[i] * this.ps[i]; }
      const hs = Math.sqrt(ps2) < (1.4 + 2 / (n + 1)) * this.chi * 1.5 ? 1 : 0;
      for (let i = 0; i < n; i++) {
        this.pc[i] = (1 - this.cc) * this.pc[i] + hs * Math.sqrt(this.cc * (2 - this.cc) * this.me) * zw[i];
        let r = 0; for (let q = 0; q < this.mu; q++) r += this.wt[q] * pop[q].z[i] * pop[q].z[i];
        this.C[i] = (1 - this.c1 - this.cm) * this.C[i] + this.c1 * this.pc[i] * this.pc[i] + this.cm * r;
      }
      this.sigma *= exp(Math.min(1, this.cs / this.ds * (Math.sqrt(ps2) / this.chi - 1))); if (this.sigma > 2) this.sigma = 2;
      this.gen++;
      let avg = 0; for (const p of pop) avg += p.dist; 
      return { best: pop[0], avg: avg / L };
    }
  }
  const KINDS = ['boards', 'crumbs', 'rug', 'ramp', 'polish', 'mixed'];
  /* The lesson plan: bare boards first, then two new random floors every generation as well. */
  const boards = S.makeFloor('boards', 0);
  function lesson(gen, easy) {
    if (gen < easy) return [[boards, 0]];
    return [[boards, gen], [S.makeFloor(KINDS[1 + gen % 5], 5000 + gen), gen + 1], [S.makeFloor(KINDS[1 + (gen + 2) % 5], 6000 + gen), gen + 2]];
  }
  g.Learn = { attempt, Learner, lesson, KINDS, TRY_SECONDS };
})(typeof self !== 'undefined' ? self : globalThis);
