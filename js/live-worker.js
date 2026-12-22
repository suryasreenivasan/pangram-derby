/* Trains one letter in the visitor's browser, with exactly the code that trained the stored brains. */
importScripts('letters.js', 'sim.js', 'learn.js');
let L = null, going = false;
const loop = () => {
  if (!going) return;
  const r = L.generation(Learn.lesson(L.gen, 40));
  postMessage({ gen: L.gen, best: r.best.dist, avg: r.avg, brain: Array.from(L.gen === 1 ? L.first : L.mean), rec: Learn.record(r.pop) });
  setTimeout(loop, 0);
};
onmessage = e => { if (e.data.start) { L = new Learn.Learner(e.data.name, e.data.seed); going = true; loop(); } else if (e.data.stop) going = false; else if (e.data.resume && L && !going) { going = true; loop(); } };
