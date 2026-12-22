/* The training page. One letter's whole generation at once, or all 26 letters side by side.
   Nothing here is a film: every brain is rebuilt from the recorded run (js/learn.js, Replay) and walks again in the same physics. */
(function (g) {
  const S = Sim, D = Draw, L = Learn, B = g.BRAINS || {}, AZ = ALPHABET, $ = id => document.getElementById(id);
  const boards = S.makeFloor('boards', 0), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, m1 = v => v.toFixed(1) + ' m';
  const GAP = 0.44, FAST = 0, never = n => B[n] && !B[n].test.crossed; // 'Fastest' = as many steps as fit in a frame
  /* Run physics for one frame: dt seconds at a given speed, or as much as fits in 9 ms. */
  function spend(me, dt, speed, tick, done) {
    if (speed === FAST) { const t0 = performance.now(); do { for (let i = 0; i < 6 && !done(); i++) tick(); } while (!done() && performance.now() - t0 < 9); return; }
    me.acc = Math.min((me.acc || 0) + dt * speed, 0.1 * Math.max(1, speed)); while (me.acc >= S.DT && !done()) { me.acc -= S.DT; tick(); }
  }

  /* ---------- one letter, 24 tries at a time ---------- */
  const SECONDS = { judge: 1.7, breed: 1.9, born: 0.9 };
  class Room {
    constructor(name, run) { this.name = name; this.run = run; this.replay = new L.Replay(name, run.seed, run.log); this.begin(1, true); }
    get last() { return this.run.log.length / 48; }
    begin(gen, cut) {
      this.replay.log = this.run.log; this.gen = gen; const pop = this.replay.seek(gen), floors = L.lesson(gen - 1, 40), start = (this.pick = floors[floors.length > 1 ? gen % 3 : 0])[1]; this.floor = this.pick[0]; this.three = floors.length > 1;
      this.ranks = this.replay.ranks(gen); this.tries = pop.map((p, k) => ({ k, c: new S.Creature(this.name, p.x, this.floor, start), out: false })); this.ranks.forEach((r, i) => { this.tries[r.k].rank = i; this.tries[r.k].dist = r.dist; });
      this.t = 0; this.acc = 0; this.e = 0; this.phase = cut ? 'run' : 'born'; this.best = this.tries[this.ranks[0].k];
    }
    finale() { // the brain that races, alone, on bare boards
      this.floor = boards; this.three = false; this.solo = { k: 0, rank: 0, c: new S.Creature(this.name, this.run.final, boards, 0), out: false }; this.t = 0; this.acc = 0; this.phase = 'final';
    }
    tick(q) { const c = q.c; if (q.out && c.t > q.outAt + 1.3) return false; c.step(); if (c.fell && !q.out) { q.out = true; q.outAt = c.t; q.fellX = c.comX(); c.muscles = false; } return true; }
    update(dt, speed) {
      if (this.phase === 'run') { const end = () => this.t >= L.TRY_SECONDS || this.still; spend(this, dt, speed, () => { this.t += S.DT; let on = 0; for (const q of this.tries) if (this.tick(q)) on++; this.still = !on; }, end); if (end()) { this.still = false; this.phase = 'judge'; this.e = 0; } }
      else if (this.phase === 'final') { const c = this.solo.c, end = () => c.comX() > S.ROOM + 1 || this.t > 30 || (this.solo.out && c.t > this.solo.outAt + 1.2); spend(this, dt, speed === FAST ? 8 : speed, () => { this.t += S.DT; this.tick(this.solo); }, end); if (end()) this.phase = 'done'; }
      else if (this.phase === 'done') return;
      else if (this.phase === 'wait') { if (this.last > this.gen) this.begin(this.gen + 1); }
      else { this.e += dt / SECONDS[this.phase] * (speed === FAST ? 14 : Math.max(speed, Math.sqrt(speed))); if (this.e < 1) return; this.e = 0;
        if (this.phase === 'judge') this.phase = 'breed'; else if (this.phase === 'born') this.phase = 'run'; else if (this.last > this.gen) this.begin(this.gen + 1); else if (this.run.live) this.phase = 'wait'; else this.finale(); }
    }
    leader() { let b = null; for (const q of this.tries) { const x = q.out ? q.fellX : q.c.comX(); if (!b || x > b.x) b = { q, x }; } return b; }
    get words() {
      const n = this.name; switch (this.phase) {
        case 'run': return this.gen === 1 ? '24 random brains. Most have no idea.' : '24 tries, 24 slightly different brains';
        case 'judge': return 'The best 12 are kept'; case 'breed': case 'wait': return this.phase === 'wait' ? 'Waiting for the next generation' : 'Their brains are blended into one'; case 'born': return '24 new copies, each changed a little';
        default: return never(n) && !this.run.live ? `This is the best ${n} managed. It never learned to cross the room.` : 'This is the brain that races'; } }
    /* What to draw: 24 letters, wherever this moment of the lesson has them. */
    scene(rest, mix) {
      const n = this.name, col = D.colorOf(n), zOf = k => (k - 11.5) * GAP, solo = this.phase === 'final' || this.phase === 'done'; let list, hot = null; const start = [[-0.7, zOf(0)], [-0.7, zOf(23)], [2.6, zOf(0)], [2.6, zOf(23)]];
      if (solo) { const q = this.solo; list = [{ c: q.c, z: 0, color: col, live: true, out: q.out, happy: q.c.comX() > S.ROOM, glow: '#ffc928' }]; while (list.length < 24) list.push({ c: q.c, hide: true, z: 0, color: col }); return { list, at: [[q.c.comX() - 2.2, 0], [q.c.comX() + 1.6, 0], [q.c.comX(), 1.1], [q.c.comX(), -1.1]] }; }
      const lead = this.leader(); let at = start;
      if (this.phase === 'run') { hot = lead.x > 0.6 ? lead.q : null; list = this.tries.map(q => ({ c: q.c, z: zOf(q.k), color: col, live: true, out: q.out, fade: q.out ? 0.35 : 0, glow: q === hot ? '#ffc928' : null })); at = start.concat(this.tries.map(q => [q.c.comX() + 0.7, zOf(q.k)])); }
      else if (this.phase === 'judge') { const a = ease(this.e * 2.2), sink = ease((this.e - 0.35) / 0.65); list = this.tries.map(q => { const won = q.rank < 12; return { c: q.c, z: zOf(q.k), color: col, live: false, out: q.out && !won, happy: won, fade: won ? 0 : 0.35 + 0.5 * a, y: won ? (q.out ? 0 : 0.18 * Math.sin(Math.PI * clamp(this.e * 1.6))) : -1.5 * sink, hide: !won && sink >= 1, shade: won ? 1 : 1 - sink, glow: q.rank ? won ? '#fff' : null : '#ffc928' }; }); at = start.concat(this.tries.map(q => [q.c.comX() + 0.7, zOf(q.k)])); }
      else if (this.phase === 'born') { const e = ease(this.e); list = this.tries.map(q => ({ c: q.c, z: zOf(q.k) * e, y: 0.55 * Math.sin(Math.PI * e), color: col, idle: true, hide: e < 0.02 && q.k !== 11, shade: e, glow: e < 0.25 ? '#ffc928' : null })); }
      else { const a = this.phase === 'wait' ? 1 : this.e; list = this.tries.map(q => { const won = q.rank < 12, e = ease(clamp(a * 1.5 - q.rank * 0.018)); if (!won) return { c: q.c, hide: true, z: 0, color: col }; const top = q.rank === 0; return { pose: mix(q.c, rest(n), e), c: q.c, z: zOf(q.k) * (1 - e), y: 0.7 * Math.sin(Math.PI * e), scale: top && e >= 1 ? 1 + 0.18 * Math.sin(Math.PI * clamp((a - 0.68) / 0.32)) : 1, hide: !top && e >= 1, color: col, happy: true, shade: 1 - 0.7 * Math.sin(Math.PI * e), glow: top ? '#ffc928' : '#fff' }; }); }
      return { list, at, hot };
    }
  }

  /* ---------- all 26, each showing its best try ---------- */
  const STOPS = [1, 2, 3, 5, 8, 12, 18, 25, 35, 50, 70, 100, 140, 190];
  class Wall {
    constructor(logs) { this.logs = logs; this.replays = AZ.map(n => new L.Replay(n, B[n].seed, logs[n])); this.i = -1; this.cells = null; this.begin(0); }
    begin(i) { this.i = i; this.last = i >= STOPS.length; this.next = []; this.phase = 'load'; }
    get gen() { return this.last ? STOPS[STOPS.length - 1] : STOPS[this.i]; }
    make(j) { const n = AZ[j], r = this.replays[j], g = Math.min(this.gen, r.length); r.seek(g); const top = r.ranks(g)[0], end = this.last || this.gen > r.length, brain = end ? B[n].brains.final : r.pop[top.k].x, c = new S.Creature(n, brain, boards, end ? 0 : L.lesson(g - 1, 40)[0][1]); let best = 0; for (let k = 0; k < g; k++) best = Math.max(best, B[n].curve[k][0]); return { name: n, c, out: false, best: Math.min(10, best), end }; }
    update(dt, speed) {
      if (this.phase === 'load') { const t0 = performance.now(); while (this.next.length < 26 && performance.now() - t0 < 10) this.next.push(this.make(this.next.length)); if (this.next.length === 26) { this.cells = this.next; this.t = 0; this.acc = 0; this.phase = 'run'; } return; }
      if (this.phase === 'run') { const lim = this.last ? 30 : L.TRY_SECONDS, end = () => this.t >= lim || this.still; spend(this, dt, speed === FAST ? 20 : speed, () => { this.t += S.DT; let on = 0; for (const q of this.cells) if (!(q.out && q.c.t > q.outAt + 1) && q.c.comX() < 10.02) { on++; q.c.step(); if (q.c.fell && !q.out) { q.out = true; q.outAt = q.c.t; q.at = q.c.comX(); q.c.muscles = false; } } this.still = !on; }, end); if (end()) { this.still = false; this.phase = this.last ? 'done' : 'hold'; this.e = 0; } return; }
      if (this.phase === 'hold') { this.e += dt * Math.max(1, speed || 20); if (this.e > 0.9) this.begin(this.i + 1); }
    }
    get words() { if (!this.cells) return 'Rebuilding every brain'; let n = 0; for (const q of this.cells) if (q.c.comX() >= S.ROOM) n++; const t = n ? `${n} of 26 at the far wall` : 'Nobody has crossed yet'; if (this.last && this.phase !== 'done') return `Each room: the brain that races. ${t}.`; return this.phase === 'done' ? `${t}. ${AZ.filter(never).join(', ').replace(/, (\w)$/, ' and $1')} never learned to.` : `Each room: that letter’s best try of 24. ${t}.`; }
  }

  /* ---------- the page ---------- */
  let kind = null, name = 'S', room = null, wall = null, speed = 1, playing = true, choose = null, worker = null, loading = null, drawn = '', labels = [], cut = false, noteFor = '', wallKey = '';
  const stageEl = $('room').parentNode; Gfx.watch(stageEl);
  const data = () => g.REPLAYS ? Promise.resolve() : loading || (loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'data/replays.js'; s.onload = ok; s.onerror = () => { loading = null; no(); }; document.head.append(s); }));
  const recorded = n => ({ seed: B[n].seed, log: g.REPLAYS[n], curve: B[n].curve, final: B[n].brains.final, live: false });
  for (const n of AZ) { const b = document.createElement('button'); b.className = 'pick'; b.innerHTML = D.svg(n); b.setAttribute('aria-label', 'Watch ' + n + ' learn'); b.onclick = () => { location.hash = 'training-' + n; }; $('ttiles').append(b); }
  function stopLive() { if (worker) worker.terminate(); worker = null; }
  function open(k, n, pick) {
    choose = pick; const same = kind === k && (k === 'everyone' || (n === name && room)); kind = k; name = n; stageEl.dataset.kind = k; document.querySelector('#v-training h1').textContent = k === 'everyone' ? 'All 26 learning at once' : `Watch ${n} learn`; for (const b of $('ttiles').children) b.setAttribute('aria-pressed', b.getAttribute('aria-label') === `Watch ${n} learn`);
    $('tlive').hidden = $('tpick').hidden = k === 'everyone'; if (same) return; stopLive(); playing = true; room = null; $('tsay').textContent = 'Loading the recorded runs'; $('tnote').textContent = '';
    data().then(() => { if (kind !== k || name !== n) return; if (k === 'everyone') { if (!wall) wall = new Wall(g.REPLAYS); } else room = new Room(n, recorded(n)); cut = true; refresh(); }).catch(() => { $('tsay').textContent = 'The recorded runs did not load. Reload the page to try again.'; });
  }
  function close() { stopLive(); kind = null; room = null; }
  function refresh() {
    drawn = ''; for (const b of document.querySelectorAll('[data-speed]')) b.setAttribute('aria-pressed', +b.dataset.speed === speed); $('tplay2').textContent = playing ? 'Pause' : 'Play'; const s = $('tslide');
    if (kind === 'everyone') { s.max = STOPS.length + 1; s.value = wall ? wall.i + 1 : 1; } else if (room) { s.max = Math.max(2, room.last + (room.run.live ? 0 : 1)); s.value = room.phase === 'final' || room.phase === 'done' ? s.max : room.gen; $('tlive').textContent = room.run.live ? 'Back to the recorded run' : `Train a new ${name} live`; }
  }
  function jump(to) {
    cut = true; if (kind === 'everyone') { if (wall) wall.begin(to === 'end' ? STOPS.length : Math.max(0, STOPS.findIndex(v => v >= to))); }
    else if (room) { const r = room; if (to === 'end' || to > r.last) { if (r.run.live) r.begin(r.last, true); else { r.begin(r.last, true); r.finale(); } } else r.begin(clamp(to, 1, r.last), true); }
    playing = true; refresh();
  }
  for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => { speed = +b.dataset.speed; playing = true; refresh(); };
  for (const b of document.querySelectorAll('[data-gen]')) b.onclick = () => jump(b.dataset.gen === 'end' ? 'end' : +b.dataset.gen);
  $('tplay2').onclick = () => { if ((room && kind === 'training' && room.phase === 'done') || (wall && kind === 'everyone' && wall.phase === 'done')) return jump(1); playing = !playing; refresh(); };
  $('tslide').oninput = () => { const v = +$('tslide').value; if (kind === 'everyone') { cut = true; if (wall) wall.begin(v - 1); refresh(); } else jump(room && !room.run.live && v > room.last ? 'end' : v); };
  $('tlive').onclick = () => {
    if (room && room.run.live) { stopLive(); room = new Room(name, recorded(name)); cut = true; return refresh(); }
    const n = name, run = { seed: 1 + Math.floor(Math.random() * 99999), log: '', curve: [], live: true }; stopLive(); $('tnote').textContent = 'Starting…';
    try { worker = new Worker('js/live-worker.js'); } catch (e) { $('tnote').textContent = 'Live training needs the page to be served over http, not opened as a file.'; return; }
    worker.onerror = () => { $('tnote').textContent = 'Live training stopped because of an error. Reload to try again.'; };
    worker.onmessage = e => { const m = e.data; run.log += m.rec; run.curve.push([m.best, m.avg]); if (m.gen === 1) { room = new Room(n, run); cut = true; playing = true; } if (room && room.run === run) { room.replay.log = run.log; refresh(); if (m.gen >= 300 || m.gen > room.gen + 40) { worker.postMessage({ stop: 1 }); run.held = m.gen < 300; } } };
    worker.postMessage({ start: 1, name: n, seed: run.seed });
  };
  /* A dot for every try that has been made so far; the lines are the best and the average of each generation. */
  function chart() {
    const cv = $('tchart'), r = room, solo = r.phase === 'final' || r.phase === 'done', key = [r.name, r.run.seed, r.gen, r.last, r.phase === 'run' || r.phase === 'born', solo, cv.clientWidth].join(); if (key === drawn || !cv.clientWidth) return; drawn = key;
    const { c, w, h } = D.fit(cv), phone = w < 700, l = phone ? 38 : 46, rt = phone ? 78 : 112, tp = 10, N = Math.max(12, r.last + (r.run.live ? 0 : 1)), upto = r.phase === 'run' || r.phase === 'born' ? r.gen - 1 : r.gen, cu = r.run.curve; let hi = 4; for (let i = 0; i < r.last; i++) hi = Math.max(hi, cu[i][0]); hi = hi > 9 ? Math.max(10, hi) : hi * 1.1;
    const X = i => l + 8 + (w - l - rt - 16) * (i - 1) / (N - 1), Y = v => tp + (h - tp - 6) * (1 - clamp((v + 0.6) / (hi + 0.6), 0, 1)); c.clearRect(0, 0, w, h); c.font = '600 12px "Segoe UI",system-ui,sans-serif'; c.fillStyle = '#fff';
    c.textAlign = 'right'; for (let v = 0; v <= hi; v += hi > 7 ? 5 : hi > 3 ? 2 : 1) { c.globalAlpha = 0.2; c.fillRect(l, Y(v), w - l - rt, 1); c.globalAlpha = 0.85; c.fillText(v + ' m', l - 5, Y(v) + 4); } if (hi >= 10) { c.fillStyle = '#ffc928'; c.globalAlpha = 0.5; c.fillRect(l, Y(10), w - l - rt, 1.5); }
    c.globalAlpha = 0.55; c.fillStyle = D.colorOf(r.name); const step = Math.min(6, (w - l - rt) / N), R = clamp(step * 0.3, 1, 2.2); for (let i = 1; i <= upto; i++) for (const q of r.replay.ranks(i)) { c.beginPath(); c.arc(X(i) + (q.k / 23 - 0.5) * step * 0.7, Y(q.dist), R, 0, 7); c.fill(); }
    c.globalAlpha = 1; for (const [k, col, wd, dash] of [[1, '#fff', 1.6, [4, 3]], [0, '#ffc928', 2.6, []]]) { c.strokeStyle = col; c.lineWidth = wd; c.setLineDash(dash); c.beginPath(); for (let i = 1; i <= upto; i++) c.lineTo(X(i), Y(cu[i - 1][k])); c.stroke(); } c.setLineDash([]);
    c.textAlign = 'left'; const e = upto ? cu[upto - 1] : [0, 0]; let ya = Y(e[0]), yb = Y(e[1]); if (yb - ya < 14) { const m = clamp((ya + yb) / 2, 14, h - 12); ya = m - 7; yb = m + 7; } if (upto) { c.fillStyle = '#ffc928'; c.fillText(phone ? 'Best ' + e[0].toFixed(1) : `Best ${m1(e[0])}`, w - rt + 8, ya + 4); c.fillStyle = '#fff'; c.fillText(phone ? 'Avg ' + e[1].toFixed(1) : `Average ${m1(e[1])}`, w - rt + 8, yb + 4); }
    c.fillStyle = '#fff'; c.globalAlpha = 0.9; c.fillRect(X(solo ? N : r.gen) - 1, 2, 2, h - 2); c.globalAlpha = 1;
  }
  function note() {
    const r = room; let t; if (kind === 'everyone') t = 'Click a room to see all 24 tries. The yellow flag marks the furthest that letter has got in ten seconds.';
    else if (!r) return; else if (r.run.live) t = `Live: ${r.name} is learning on your device from random number ${r.run.seed}. ${r.last} generations trained, ${(r.last * 24).toLocaleString('en')} tries.`;
    else { const d = B[r.name].test; t = r.three ? `Each brain is now scored on three floors, and ranked on the average. You are watching ${S.FLOORS[r.floor.kind].toLowerCase()}.` : never(r.name) ? `${r.name} never learned to cross the room. ${r.last * 24} tries, and its body still beats it.` : `Recorded run, rebuilt brain by brain. ${r.name} went on to cross ${d.crossed} of ${d.of} test floors it had never seen.`; }
    if (t !== noteFor) { noteFor = t; $('tnote').textContent = t; }
  }
  function tagAt(i, x, y, text, cls) { const el = labels[i] || (labels[i] = $('ttags').appendChild(document.createElement('span'))); el.hidden = false; if (el.textContent !== text) el.textContent = text; el.className = cls || ''; el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` + (cls === undefined ? ' translate(-50%,-100%)' : ''); }
  const hideTags = n => { for (let i = n; i < labels.length; i++) labels[i].hidden = true; };
  function frame(dt) {
    if (!kind) return; const busy = kind === 'everyone' ? wall : room; if (!busy) return; const gen = busy.gen, ph = busy.phase;
    if (playing || cut) busy.update(playing ? dt : 0, speed); if (kind === 'everyone' && busy.phase === 'load' && !playing) busy.update(0, speed);
    if (room && room.run.held && worker && room.last < room.gen + 12) { room.run.held = false; worker.postMessage({ resume: 1 }); }
    if (busy.gen !== gen || busy.phase !== ph) refresh(); if ((busy.phase === 'done') !== (ph === 'done')) refresh(); if (busy.phase === 'done') $('tplay2').textContent = 'Play again';
    const solo = busy.phase === 'final' || busy.phase === 'done'; $('tgen').textContent = kind === 'everyone' ? (busy.last ? 'Finished brains' : `Generation ${busy.gen}`) : solo ? 'Finished brain' : `${busy.run.live ? 'Live: g' : 'G'}eneration ${busy.gen}`; const w = busy.words; if ($('tsay').textContent !== w) $('tsay').textContent = w; note();
    if (kind === 'training') chart(); paint(dt);
  }
  const wide = () => { const w = stageEl.clientWidth; return w > 1000 ? 3 : w > 620 ? 2 : 1; };
  function paint(dt) {
    if (stageEl.offstage && !cut) return; const cv = $('room'), W = cv.clientWidth, box = $('room3');
    if (kind === 'everyone') {
      const cols = wide(), k = [W, cols].join(); if (!W) return; if (k !== wallKey) { wallKey = k; const rows = Math.ceil(26 / cols); stageEl.style.setProperty('--wall', Math.round((W / (cols * 11.75 + 0.3)) * (rows * 1.46 + 0.25)) + 'px'); }
      if (!wall.cells) return; const h = cv.clientHeight;
      if (Gfx.on) { const st = Gfx.stage; st.mount(box); const v = st.wall(cols); v.draw(calm.matches ? 0.016 : dt, wall.cells); const a = v.project(0, 0), b = v.project(1, 1), sx = b.x - a.x, sy = b.y - a.y;
        wall.cells.forEach((q, i) => { const x = (a.x + (i % cols) * v.W * sx) * W, y = (a.y - Math.floor(i / cols) * v.Hh * sy) * h, d = q.out ? q.at : q.c.comX(); tagAt(i, x + 0.3 * sx * W, y - 0.14 * sy * h, `${q.name}\n${d >= S.ROOM ? '10 m' : m1(Math.max(0, d))}`, d >= S.ROOM ? 'far' : q.out ? 'down' : 'cell'); }); hideTags(26); }
      else if (!Gfx.waiting) { hideTags(0); D.room(cv, wall.cells, boards, { x: 5 }, { gap: 0.42, slant: W < 700 ? 0.2 : 0.4 }); }
      cut = false; return;
    }
    const r = room; if (Gfx.on) {
      const st = Gfx.stage; st.mount(box); const v = st.practice(24, GAP), q = r.scene(Gfx.mod.rest, Gfx.mod.mix), tall = W / cv.clientHeight < 1; v.open(r.name, r.floor); const solo = r.phase === 'final' || r.phase === 'done';
      v.draw(dt, q.list, r.floor, { points: q.at.map(([x, z]) => calm.matches ? [Math.ceil(x / 2) * 2, z] : [x, z]).flatMap(([x, z]) => [[x, 0, z], [x, 1.2, z]]), az: solo ? -0.35 : tall ? -0.55 : -0.82, el: solo ? 0.22 : tall ? 0.6 : 0.4, fov: 26, rate: calm.matches ? 1e4 : solo ? 2.5 : 1.8, margin: 0.03, top: solo ? 0.1 : 0.05, near: 4 }, cut || (calm.matches && r.phase === 'born'));
      let n = 0; const h = cv.clientHeight, put = (t, text) => { const c = t.c, p = v.project(c.comX(), 1.15, (t.k - 11.5) * GAP); if (p.x > 0.02 && p.x < 0.98 && p.y > 0.03) tagAt(n++, p.x * W, p.y * h, text); };
      if (r.phase === 'run' && q.hot) put(q.hot, m1(Math.max(0, q.hot.out ? q.hot.fellX : q.hot.c.comX()))); if (r.phase === 'judge' && r.e < 0.9) put(r.best, r.three ? 'Best' : 'Best, ' + m1(r.best.dist)); hideTags(n);
    } else if (!Gfx.waiting) { hideTags(0); const solo = r.phase === 'final' || r.phase === 'done', list = solo ? [{ name: r.name, c: r.solo.c, out: r.solo.out }] : r.tries.map(q => ({ name: r.name, c: q.c, out: q.out, fav: r.phase !== 'run' && r.phase !== 'born' && q.rank < 12 })); r.cam = (r.cam || 0) + ((solo ? r.solo.c.comX() : Math.max(0, r.leader().x - 1.5)) - (r.cam || 0)) * 0.08; D.room(cv, list, r.floor, { x: r.cam }, solo ? { gap: 1.7, wall: 0.8 } : { gap: 0.42, slant: 0.35 }); }
    cut = false;
  }
  $('room3').onclick = e => { if (kind !== 'everyone' || !Gfx.on || !wall) return; const b = e.currentTarget.getBoundingClientRect(), n = Gfx.stage.wall(wide()).pick((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); if (n) { if (choose) choose(n); location.hash = 'training-' + n; } };
  g.Training = { open, close, frame, Room, Wall, STOPS, get room() { return room; }, get wall() { return wall; }, set speed(v) { speed = v; refresh(); }, jump };
})(self);
