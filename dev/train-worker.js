importScripts('../js/letters.js', '../js/sim.js', '../js/learn.js');
const round = g => Array.from(g, v => Math.round(v * 1e4) / 1e4), r2 = v => Math.round(v * 100) / 100;
const boards = Sim.makeFloor('boards', 0);
// Validation floors choose which brain to keep; test floors (different seeds) are only used for the reported numbers.
const course = base => { const c = []; for (let i = 0; i < 12; i++) c.push([Sim.makeFloor(Learn.KINDS[i % 6], base + i), base + i]); return c; };
const VALID = course(9000), TEST = course(20000);
function run(n, g, f, s) { const c = new Sim.Creature(n, g, f, s); while (c.t < 30 && c.finish === null && !c.fell) c.step(); return c; }
function exam(n, g, set) {
  let fin = 0, dist = 0, time = 0, falls = 0;
  for (const [f, s] of set) { const c = run(n, g, f, s); dist += Math.min(10, c.comX()); if (c.finish !== null) { fin++; time += c.finish; } else if (c.fell) falls++; }
  return { crossed: fin, of: set.length, falls, dist: r2(dist / set.length), time: fin ? r2(time / fin) : null, rank: dist / set.length + fin / 2 - (fin ? time / fin / 10 : 3) };
}
onmessage = e => {
  const { name, seeds, gens } = e.data; let best = null;
  for (const seed of seeds) {
    const L = new Learn.Learner(name, seed), curve = [], saves = {}; let keep = null;
    for (let g = 0; g < gens; g++) {
      const r = L.generation(Learn.lesson(g, 40));
      curve.push([r2(r.best.dist), r2(r.avg)]);
      if (g === 0) saves.first = round(L.first);
      if (g === 4) saves.early = round(L.mean);
      if (g === 24) saves.middle = round(L.mean);
      if (g >= 60 && g % 10 === 9) { const q = round(L.mean), x = exam(name, q, VALID); if (!keep || x.rank > keep.x.rank) keep = { q, x, gen: g + 1 }; }
    }
    if (!best || keep.x.rank > best.keep.x.rank) best = { seed, curve, saves, keep };
  }
  const brains = { ...best.saves, final: best.keep.q }, c = run(name, brains.final, boards, 0), tries = {};
  for (const k in brains) { const t = run(name, brains[k], boards, 0); tries[k] = { dist: r2(Math.min(10, t.comX())), time: t.finish && r2(t.finish), fell: t.fell && t.finish === null, hash: t.hash() }; }
  const { rank, ...test } = exam(name, brains.final, TEST);
  postMessage({ name, seed: best.seed, seeds: seeds.length, gen: best.keep.gen, gens, perGen: 24, valid: r2(best.keep.x.rank), curve: best.curve, brains, tries, test });
};
