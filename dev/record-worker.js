/* Runs a letter's stored training again from its seed and writes down only the rankings (see Replay in js/learn.js). */
importScripts('../js/letters.js', '../js/sim.js', '../js/learn.js', '../data/brains.js');
const r2 = v => Math.round(v * 100) / 100, r4 = g => Array.from(g, v => Math.round(v * 1e4) / 1e4);
onmessage = e => {
  const name = e.data, d = BRAINS[name], L = new Learn.Learner(name, d.seed), bad = []; let log = '';
  const same = (k, a) => { if (r4(a).join() !== d.brains[k].join()) bad.push(k); };
  for (let g = 0; g < d.gen; g++) {
    const r = L.generation(Learn.lesson(g, 40)); log += Learn.record(r.pop);
    if (r2(r.best.dist) !== d.curve[g][0] || r2(r.avg) !== d.curve[g][1]) bad.push('gen ' + (g + 1));
    if (g === 0) same('first', L.first); if (g === 4) same('early', L.mean); if (g === 24) same('middle', L.mean); if (g === d.gen - 1) same('final', L.mean);
  }
  postMessage({ name, log, bad });
};
