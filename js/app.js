(function () {
  const S = Sim, D = Draw, $ = id => document.getElementById(id), AZ = ALPHABET, B = self.BRAINS || {};
  const wants = matchMedia('(prefers-reduced-motion: reduce)'); let motion = null; // follow the system unless the visitor picks
  const calm = self.calm = { get matches() { return motion ? motion === 'calm' : wants.matches; } };
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const LIMIT = 40;
  const secs = t => t.toFixed(2) + ' s';
  document.querySelector('.mark').innerHTML = D.svg('PANGRAM DERBY', D.INK);

  /* ---------- the race ---------- */
  class Race {
    constructor(kind, seed) {
      this.kind = kind; this.seed = seed; this.floor = S.makeFloor(kind, seed); this.t = 0; this.tick = 0; this.over = false; this.events = [];
      this.runners = AZ.map(name => ({ name, c: new S.Creature(name, B[name] && B[name].brains.final, this.floor, seed), out: false, still: 0, photo: null, air: false }));
    }
    step() {
      if (this.over) return; this.tick++; this.t = this.tick * S.DT; let busy = 0;
      for (const r of this.runners) {
        const c = r.c; if (r.done) continue; c.step();
        if (c.finish !== null && !r.photo) { r.photo = D.snap(c); this.events.push(['finish', r.name]); }
        if (c.fell && !r.out && c.finish === null) { r.out = true; c.muscles = false; r.at = c.comX(); this.events.push(['fall', r.name]); }
        if (c.finish !== null && c.comX() > S.ROOM + 1) c.muscles = false;
        if ((r.out && c.t > c.fellAt + 3) || (c.finish !== null && c.t > c.finish + 4)) r.done = true;
        if (c.finish === null && !r.out) busy++;
      }
      if (!busy || this.t >= LIMIT) this.over = true;
    }
    order() { // finishers by time, then everyone else by distance
      return this.runners.slice().sort((a, b) => {
        const f = a.c.finish, k = b.c.finish;
        if (f !== null && k !== null) return f - k || b.photo.com - a.photo.com;
        if (f !== null) return -1; if (k !== null) return 1;
        return (b.out ? b.at : b.c.comX()) - (a.out ? a.at : a.c.comX());
      });
    }
  }
  let race, running = false, fav = store.get('derby-fav'), camX = 0, acc = 0, prev = 0, shown = false, phase = 'ready', intro = 0, look = null, stale = true, hudAt = 0;
  if (!AZ.includes(fav)) fav = 'S';
  const params = new URLSearchParams(location.search); motion = ['calm', 'full'].find(m => m === params.get('motion') || (!params.get('motion') && m === store.get('derby-motion'))) || null;
  for (const k in S.FLOORS) $('floor').add(new Option(S.FLOORS[k], k));
  $('floor').value = S.FLOORS[params.get('floor')] ? params.get('floor') : 'mixed';
  $('seed').value = Math.max(1, Math.min(99999, parseInt(params.get('race'), 10) || 1));
  const tiles = {};
  for (const n of AZ) {
    const b = document.createElement('button'); b.className = 'tile'; b.innerHTML = D.svg(n) + '<span>–</span>'; b.setAttribute('aria-label', 'Favourite ' + n);
    b.onclick = () => choose(n); tiles[n] = b; $('tiles').append(b);
  }
  function choose(n) { fav = n; store.set('derby-fav', n); marks(); if (!running) say(`${n} is your favourite.`); if (race.over) table(); paint(); }
  const say = t => { $('say').textContent = t; };
  function marks() { for (const n of AZ) tiles[n].setAttribute('aria-pressed', n === fav); }
  function setup() {
    const seed = Math.max(1, Math.min(99999, parseInt($('seed').value, 10) || 1)); $('seed').value = seed;
    race = new Race($('floor').value, seed); running = false; phase = 'ready'; intro = 0; race.alpha = 1; camX = 0; acc = 0; shown = false; $('results').hidden = true; $('go').textContent = 'Start race'; $('skip').disabled = false;
    for (const n of AZ) { tiles[n].lastChild.textContent = '–'; tiles[n].classList.remove('out'); }
    $('clock').textContent = '0.0'; $('leader').textContent = 'Ready'; marks(); hud(true); paint();
  }
  function positions() {
    const o = race.order(); o.forEach((r, i) => { tiles[r.name].lastChild.textContent = r.out ? 'out' : i + 1; tiles[r.name].classList.toggle('out', r.out); });
    const l = o[0]; $('clock').textContent = (race.over && l.c.finish !== null ? l.c.finish : race.t).toFixed(1); $('leader').textContent = l.c.finish !== null ? `${l.name} won` : race.t < 0.5 ? 'Go' : `${l.name} leads`; return o;
  }
  /* Which camera the 3D view uses; the flat view has only two. */
  const camMode = () => $('cam').value;
  function paint(dt = 0) {
    stale = true; if (Gfx.on) { paint3(dt); return; } if (Gfx.waiting) return;
    const cv = $('race'); if (!cv.clientWidth) return;
    const phone = cv.clientWidth < 700, mode = camMode(), f = race.runners[AZ.indexOf(fav)];
    let aim = 0; if (mode === 'fav') aim = f.c.comX(); else { const xs = race.runners.filter(r => !r.out && r.c.finish === null).map(r => r.c.comX()).sort((a, b) => b - a); aim = xs.length ? xs[Math.min(3, xs.length - 1)] : S.ROOM; }
    if (race.over) aim = mode === 'fav' ? f.c.comX() : S.ROOM;
    if (calm.matches) aim = Math.round(aim / 3) * 3;
    camX += (aim - camX) * (calm.matches || race.tick === 0 ? 1 : 0.07);
    D.room(cv, race.runners.map(r => ({ name: r.name, c: r.c, out: r.out, fav: r.name === fav })), race.floor, { x: camX, zoom: mode === 'fav' ? (phone ? 1.7 : 2.2) : 1, lane: AZ.indexOf(fav) }, { gap: phone ? 0.36 : 0.42, slant: phone ? 0.2 : 0.4 });
  }
  const stageEl = $('race').parentNode; Gfx.watch(stageEl);
  function paint3(dt) {
    if (stageEl.offstage || $('v-race').hidden || (calm.matches && !dt && !stale)) return; stale = false; Gfx.stage.mount($('race3')); const v = Gfx.stage.race(); if (v.race !== race) v.open(race);
    v.draw(dt, { fav, mode: camMode(), phase, intro, calm: calm.matches, look }); tags(v);
  }
  /* Slow motion while a contender is on the line. Only the clock of the picture changes, never the physics. */
  function tempo() {
    if (!Gfx.on || calm.matches || camMode() !== 'pack' || $('speed').value !== '1') return 1;
    const o = race.order(), done = o.filter(r => r.c.finish !== null), next = o.find(r => r.c.finish === null && !r.out), x = next ? next.c.comX() : 0;
    if (done.length < 3 && x > S.ROOM - (done.length ? 0.35 : 0.6)) return 0.28; const last = done[Math.min(3, done.length) - 1]; return last && race.t - last.c.finish < 0.16 ? 0.28 : 1;
  }
  const chips = {}; for (const n of AZ) { const i = document.createElement('i'); i.textContent = n; i.style.setProperty('--c', D.colorOf(n)); $('strip').append(i); chips[n] = i; }
  function hud(now) {
    const t = performance.now(); if (!now && t - hudAt < 120) return; hudAt = t; const o = race.order(); stageEl.dataset.phase = phase;
    for (const r of race.runners) { const c = chips[r.name]; c.style.left = Math.max(0, Math.min(1, (r.out ? r.at : r.c.comX()) / S.ROOM)) * 100 + '%'; c.className = (r.out ? 'out ' : '') + (r.name === fav ? 'fav' : r === o[0] && race.tick ? 'lead' : ''); }
    const list = o.slice(0, 5), i = o.findIndex(r => r.name === fav); if (i > 4) list.push(o[i]);
    $('top').innerHTML = list.map((r, k) => `<li class="${r.name === fav ? 'fav' : ''}"><span>${k > 4 ? i + 1 : k + 1}</span><b style="color:${D.colorOf(r.name)}">${r.name}</b><em>${r.c.finish !== null ? r.c.finish.toFixed(2) + ' s' : r.out ? 'out' : Math.max(0, r.c.comX()).toFixed(1) + ' m'}</em></li>`).join('');
  }
  function tags(v) {
    const lead = race.tick > 60 ? race.order()[0].name : '', w = stageEl.clientWidth, h = $('race3').clientHeight, put = (el, n, text) => { const r = race.runners[AZ.indexOf(n)], on = n && phase === 'run' && !(r.out && n !== fav) && !(r.c.finish !== null && r.c.comX() > 10.9); el.hidden = !on; if (!on) return; const p = v.tag(n), x = p.x * w, off = p.x < 0.02 || p.x > 0.98 || p.y > 0.97 || p.y < 0; el.textContent = text + (off ? (p.x < 0.02 ? ' ←' : p.x > 0.98 ? ' →' : p.y > 0.9 ? ' ↓' : ' ↑') : ''); el.classList.toggle('off', off); el.style.transform = `translate(${Math.max(34, Math.min(w - 34, x)).toFixed(1)}px,${Math.max(46, Math.min(h - 58, p.y * h)).toFixed(1)}px) translate(-50%,-100%)`; };
    const does = lead && race.order()[0].c.finish !== null ? ' won' : ' leads'; put($('tagf'), fav, fav === lead ? fav + does : fav); put($('tagl'), lead === fav ? '' : lead, lead + does);
  }
  $('race3').onpointermove = e => { const b = e.currentTarget.getBoundingClientRect(); look = e.pointerType === 'touch' ? null : [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; if (phase === 'ready' && Gfx.on && Gfx.stage.views.race) e.currentTarget.style.cursor = Gfx.stage.race().pick(...look || [9, 9]) ? 'pointer' : ''; else e.currentTarget.style.cursor = ''; };
  $('race3').onpointerleave = () => { look = null; };
  $('race3').onclick = e => { if (phase !== 'ready' || !Gfx.on) return; const b = e.currentTarget.getBoundingClientRect(), n = Gfx.stage.race().pick((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); if (n) choose(n); };
  function advance(dt) {
    acc = Math.min(acc + dt, 0.6); const slow = Gfx.on && dt < 0.012;
    while (acc >= S.DT && !race.over) {
      acc -= S.DT; if (slow) for (const r of race.runners) r.prev = { x: r.c.x.slice(), y: r.c.y.slice(), a: r.c.a.slice() }; race.step();
      if (race.tick % 6 === 0) for (const r of race.runners) { let on = 0; for (const v of r.c.touch) on += v; if (on && r.air) Sound.step(r.name); r.air = !on; }
      for (const [e, n] of race.events.splice(0)) if (e === 'fall') Sound.fall(); else Sound.bell(race.order()[0].name === n);
    }
    race.alpha = slow ? Math.min(1, acc / S.DT) : 1;
  }
  function finish() {
    running = false; shown = true; race.alpha = 1; $('go').textContent = 'Replay'; $('skip').disabled = true; const o = positions(), i = o.findIndex(r => r.name === fav), r = o[i];
    const won = o[0].c.finish !== null ? `${o[0].name} wins in ${secs(o[0].c.finish)}.` : 'Nobody made it across.';
    say(won + (i ? ` Your favourite, ${fav}, ` + (r.c.finish !== null ? `came ${ordinal(i + 1)}.` : r.out ? `fell at ${r.at.toFixed(1)} m.` : `ran out of time at ${r.c.comX().toFixed(1)} m.`) : ' That was your favourite!'));
    phase = o[0].c.finish !== null ? 'podium' : 'run'; $('results').hidden = false; table(); photo(o); hud(true); paint();
  }
  const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function table() {
    const o = race.order(), t0 = o[0].c.finish;
    $('rows').innerHTML = o.map((r, i) => { const t = r.c.finish; return `<tr class="${r.name === fav ? 'fav' : ''}"><td>${t !== null ? i + 1 : '–'}</td><td><a href="#letter-${r.name}">${r.name}</a></td><td>${t !== null ? secs(t) : ''}</td><td>${t !== null && i ? '+' + (t - t0).toFixed(2) : ''}</td><td>${t !== null ? 'Crossed the room' : r.out ? `Fell at ${r.at.toFixed(1)} m` : `Out of time at ${r.c.comX().toFixed(1)} m`}</td></tr>`; }).join('');
  }
  function photo(o) {
    const fin = o.filter(r => r.photo), cv = $('photo'); if (!fin.length) { cv.style.width = '100%'; D.fit(cv); return; }
    const K = 62, t0 = fin[0].c.finish, t1 = fin[fin.length - 1].c.finish, per = Math.max(46, Math.min(150, 1000 / Math.max(1, t1 - t0))), rows = 3; // px per second
    const slot = []; const xs = fin.map(r => { let x = 60 + (r.c.finish - t0) * per, k = 0, best = 0; for (k = 0; k < rows; k++) if ((slot[k] || 0) <= x) { best = k; break; } if (k === rows) best = slot.indexOf(Math.min(...slot)); const at = Math.max(x, slot[best] || 0); slot[best] = at + 82; return [x, at, best]; });
    cv.style.width = Math.max(cv.parentNode.clientWidth, Math.max(...xs.map(q => q[1])) + 60) + 'px'; const { c, w } = D.fit(cv);
    c.clearRect(0, 0, w, 300); c.font = '600 13px "Segoe UI",system-ui,sans-serif'; c.textAlign = 'center';
    fin.forEach((r, i) => { const [x, at, k] = xs[i], y = 82 + k * 90; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 284); c.lineTo(x, 292); c.stroke();
      c.save(); c.translate(at - r.photo.com * K, y - 10); c.scale(K, -K); D.letter(c, r.name, r.photo); c.restore(); c.fillStyle = '#fff'; c.fillText(r.c.finish.toFixed(2), at, y + 7); });
  }
  $('go').onclick = () => { Sound.unlock(); if (race.over) setup(); running = !running; if (running && phase === 'ready') { phase = Gfx.on && !calm.matches ? 'intro' : 'run'; hud(true); } $('go').textContent = running ? 'Pause' : 'Resume'; if (running) { say(''); $('v-race').querySelector('.stage').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); } };
  $('skip').onclick = () => { while (!race.over) race.step(); race.events.length = 0; camX = S.ROOM; finish(); };
  $('next').onclick = () => { $('seed').value = 1 + Math.floor(Math.random() * 99999); setup(); say(`Race ${race.seed} on ${S.FLOORS[race.kind].toLowerCase()}.`); };
  $('floor').onchange = $('seed').onchange = setup; $('cam').onchange = () => paint();
  for (const k in Gfx.CHOICES) $('gfx').add(new Option(Gfx.CHOICES[k], k)); $('gfx').value = Gfx.choice; $('gfx').onchange = () => Gfx.set($('gfx').value);
  $('motion').value = calm.matches ? 'calm' : 'full'; $('motion').onchange = () => { motion = $('motion').value; store.set('derby-motion', motion); stale = true; }; $('go2').onclick = () => $('go').click();
  Gfx.onchange(() => { if (Gfx.stage) Gfx.stage.onswap = () => { stale = true; }; $('gfx').value = Gfx.choice; stale = true; hud(true); if (!$('v-race').hidden) paint(); ready(); });
  /* The loading message goes as soon as either view has drawn the track. */
  const load = self.Loading || { done() {}, again() {} }; let told = false; // an older copy of the page may still be cached, without the message
  function ready() {
    if (Gfx.waiting) { if (told) load.again(); return; } load.done(); told = true;
    if (Gfx.failed && Gfx.broke && Gfx.choice !== 'flat' && !running && !race.over) say('The 3D view is not available, so this is the flat view. The race is the same.');
  }
  const soundLabel = () => { $('sound').textContent = Sound.on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', Sound.on); };
  $('sound').onclick = () => { Sound.toggle(); if (Sound.on) Sound.unlock(); soundLabel(); }; soundLabel();

  /* ---------- the field ---------- */
  const verdict = d => d.test.crossed === d.test.of ? `Crossed all ${d.test.of} exam floors` : d.test.crossed ? `Crossed ${d.test.crossed} of ${d.test.of} exam floors` : 'Never crossed an exam floor';
  $('field').innerHTML = AZ.map(n => B[n] ? `<a href="#letter-${n}" aria-label="Letter ${n}">${D.svg(n, null, true)}${verdict(B[n])}${B[n].test.time ? `, about ${B[n].test.time.toFixed(1)} s` : ''}</a>` : '').join('');

  /* ---------- one letter ---------- */
  let page = null;
  function chart(curve, marksAt, label) {
    const W = 560, H = 270, l = 40, r = 96, t = 14, b = 34, n = Math.max(curve.length, 2), top = Math.max(12, Math.ceil(Math.max(...curve.map(p => p[0])) / 4) * 4);
    const X = i => l + (W - l - r) * i / (n - 1), Y = v => t + (H - t - b) * (1 - Math.max(0, v) / top), line = k => curve.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join('');
    const end = curve[curve.length - 1]; let ya = Y(end[0]), yb = Y(end[1]); if (yb - ya < 15) yb = ya + 15;
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><g fill="#1c1b3a" stroke="none">`;
    for (let v = 0; v <= top; v += 4) s += `<rect x="${l}" y="${Y(v)}" width="${W - l - r}" height="1" opacity=".18"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}${v ? '' : ' m'}</text>`;
    for (const g of marksAt) if (g <= n) s += `<rect x="${X(g - 1)}" y="${t}" width="1" height="${H - t - b}" opacity=".45"/><text x="${X(g - 1)}" y="${H - 16}" text-anchor="middle">${g}</text>`;
    return s + `<text x="${(l + W - r) / 2}" y="${H - 1}" text-anchor="middle">Generation</text><text x="${W - r + 8}" y="${ya + 4}" font-weight="700">Best of 24</text><text x="${W - r + 8}" y="${yb + 4}">Average</text></g><path d="${line(1)}" fill="none" stroke="#1c1b3a" stroke-width="1.6" stroke-dasharray="4 3"/><path d="${line(0)}" fill="none" stroke="#c4321a" stroke-width="2.6"/></svg>`;
  }
  const TRIES = [['first', 'Very first try'], ['early', 'After 5 generations'], ['middle', 'After 25 generations'], ['final', 'Finished walk']];
  const boards = S.makeFloor('boards', 0);
  const outcome = t => t.dist < -0.5 ? `went ${(-t.dist).toFixed(1)} m the wrong way` : t.time ? `crossed in ${t.time.toFixed(1)} s` : t.fell ? `fell at ${t.dist.toFixed(1)} m` : `got to ${t.dist.toFixed(1)} m in 30 s`;
  function openLetter(n) {
    const d = B[n], bp = S.blueprint(n), el = $('v-letter'), i = AZ.indexOf(n); closeLetter();
    const probe = new S.Creature(n, d.brains.final, boards, 0), strip = [], feet = []; let vmax = 0, x0 = 0;
    for (let k = 0; k < 120 * 6 && !probe.fell; k++) { probe.step(); if (k % 120 === 119) { vmax = Math.max(vmax, probe.comX() - x0); x0 = probe.comX(); } if (k >= 240 && k < 600) { if (k % 24 === 0) strip.push(D.snap(probe)); feet.push(Array.from(probe.touch)); } }
    el.innerHTML = `<div class="lh">${D.svg(n, D.INK)}<div><h1>Letter ${n}</h1><p>${verdict(d)}${d.test.crossed ? `, in ${d.test.time.toFixed(1)} s on average` : ''}.${d.test.falls ? ` It fell on ${d.test.falls}.` : ''} <a class="watch" href="#training-${n}">Watch ${n} learn</a></p></div><div class="pager"><a href="#letter-${AZ[(i + 25) % 26]}">← ${AZ[(i + 25) % 26]}</a><a href="#letters">All letters</a><a href="#letter-${AZ[(i + 1) % 26]}">${AZ[(i + 1) % 26]} →</a></div></div>
    <h2>From first try to finished walk</h2>
    <div class="stage letter"><canvas id="tries" role="img" aria-label="${TRIES.map(([k, t]) => t + ' ' + outcome(d.tries[k])).join('; ')}"></canvas><div id="tries3" class="three"></div><div id="ltags" aria-hidden="true"></div></div>
    <div class="bar"><button id="tplay" class="main">Play</button><span>${TRIES.map(([k, t]) => `${t}: ${outcome(d.tries[k])}.`).join(' ')}</span></div>
    <div class="two"><div><h2>Learning curve</h2><p class="note">Metres covered in ten seconds, averaged over the floors tried. Vertical lines mark the saved brains. From generation 41 on, two of its three tries are on bumpy or slippery floors.</p>${chart(d.curve, [5, 25, d.gen], `Learning curve for ${n}: the best of 24 tries went from ${d.curve[0][0]} m in generation 1 to ${d.curve[d.curve.length - 1][0]} m in generation ${d.curve.length}`)}</div>
    <div><h2>How it moves</h2><p class="note">Three seconds of the finished walk, five pictures a second. Bars show which parts are pressing on the floor.</p><canvas id="gait" class="gait" role="img" aria-label="Stop-motion strip of ${n} walking, with footfall bars"></canvas></div></div>
    <dl class="facts"><div><dt>Parts</dt><dd>${bp.parts.length}</dd></div><div><dt>Muscles</dt><dd>${bp.joints.length}</dd></div><div><dt>Numbers in its brain</dt><dd>${bp.nParams}</dd></div><div><dt>Clock</dt><dd>${probe.freq.toFixed(1)} beats a second</dd></div><div><dt>Quickest second</dt><dd>${vmax.toFixed(2)} m/s</dd></div><div><dt>Tries before the final brain</dt><dd>${(d.gen * 24).toLocaleString('en')}</dd></div></dl>
    <div class="live"><h2>Teach ${n} yourself</h2><p>Start from a random brain and train it here, on your device. A different starting number gives a different history.</p>
    <div class="bar" style="padding-bottom:12px"><button id="lgo" class="main">Start teaching</button><label>Starting number <input id="lseed" type="number" min="1" max="99999" value="${1 + Math.floor(Math.random() * 999)}"></label><span id="lsay" role="status">Not started.</span></div>
    <div class="two" id="lwrap" hidden><canvas id="lview" role="img" aria-label="The newest brain trying to walk"></canvas><div id="lchart"></div></div></div>`;
    const p = page = { n, playing: !calm.matches, entries: null, t: 0, live: null, curve: [], worker: null, brain: null, cam: 0, lcam: 0 };
    const reset = () => { p.t = 0; p.cam = 0; p.entries = TRIES.map(([k, label]) => ({ name: n, c: new S.Creature(n, d.brains[k], boards, 0), label })); }; reset();
    p.reset = reset; const pb = $('tplay'), lab = () => { pb.textContent = p.playing ? 'Pause' : 'Play'; }; lab(); pb.onclick = () => { if (p.end) { p.end = false; reset(); p.playing = true; } else p.playing = !p.playing; lab(); }; p.lab = lab;
    gait($('gait'), n, strip, feet, bp);
    const lgo = $('lgo');
    lgo.onclick = () => {
      if (p.worker && p.on) { p.worker.postMessage({ stop: 1 }); p.on = false; lgo.textContent = 'Keep teaching'; return; }
      if (p.worker) { p.worker.postMessage({ resume: 1 }); p.on = true; lgo.textContent = 'Pause'; return; }
      try { p.worker = new Worker('js/live-worker.js'); } catch (e) { $('lsay').textContent = 'Live teaching needs the page to be served over http, not opened as a file.'; return; }
      p.on = true; $('lwrap').hidden = false; lgo.textContent = 'Pause'; $('lseed').disabled = true; $('lsay').textContent = 'First generation…';
      p.worker.onerror = () => { $('lsay').textContent = 'Teaching stopped because of an error. Reload to try again.'; };
      p.worker.onmessage = e => {
        const m = e.data; p.curve.push([m.best, m.avg]); p.brain = m.brain; if (!p.live) p.live = new S.Creature(n, p.brain, boards, 0);
        $('lchart').innerHTML = chart(p.curve, [m.gen], 'Learning curve of the letter you are teaching');
        if (m.gen === 1 || m.gen % 10 === 0) $('lsay').textContent = `Generation ${m.gen}, ${m.gen * 24} tries. Best reached ${m.best.toFixed(1)} m.`;
        if (m.gen >= 300) { p.worker.postMessage({ stop: 1 }); p.on = false; lgo.disabled = true; lgo.textContent = 'Finished'; }
      };
      p.worker.postMessage({ start: 1, name: n, seed: parseInt($('lseed').value, 10) || 1 });
    };
    paintLetter();
  }
  function gait(cv, n, strip, feet, bp) {
    const { c, w, h } = D.fit(cv); if (!strip.length) { c.fillStyle = '#fff'; c.font = '16px "Segoe UI",sans-serif'; c.fillText('It fell before it got going.', 16, 40); return; }
    const rows = bp.parts.length, floorY = 124, step = (w - 90) / Math.max(1, strip.length - 1), K = Math.min(78, step * 1.5 + 12);
    strip.forEach((s, i) => { c.save(); c.translate(45 + i * step - s.com * K, floorY); c.scale(K, -K); c.globalAlpha = 1; D.letter(c, n, s); c.restore(); });
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, floorY, w, 1.5);
    const rh = Math.min(16, (h - floorY - 22) / rows); const q = (w - 90) / feet.length;
    for (let r = 0; r < rows; r++) {
      const y = floorY + 14 + r * rh; c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(45, y, w - 90, rh - 3); c.fillStyle = '#ffc928';
      for (let k = 0; k < feet.length; k++) if (feet[k][r]) { let e = k; while (e < feet.length && feet[e][r]) e++; c.fillRect(45 + k * q, y, (e - k) * q, rh - 3); k = e; }
    }
  }
  function closeLetter() { if (page && page.worker) page.worker.terminate(); page = null; $('v-letter').innerHTML = ''; }
  function stepLetter(dt) {
    const p = page; if (p.playing) { p.acc = Math.min((p.acc || 0) + dt, 0.3);
      while (p.acc >= S.DT) { p.acc -= S.DT; p.t += S.DT; for (const e of p.entries) { const c = e.c; if (c.t < 30 && !(e.out && c.t > c.fellAt + 2) && c.comX() < S.ROOM + 1.2) { c.step(); if (c.fell && !e.out && c.finish === null) { e.out = true; c.muscles = false; } } } }
      if (p.t > 30 || p.entries[3].c.comX() >= S.ROOM + 1.2 && p.t > 14) { p.playing = false; p.end = true; p.lab(); $('tplay').textContent = 'Play again'; } }
    if (p.live) { p.lacc = Math.min((p.lacc || 0) + dt, 0.3); while (p.lacc >= S.DT) { p.lacc -= S.DT; p.live.step(); } if (p.live.fell || p.live.t > 9) { p.live = new S.Creature(p.n, p.brain, boards, 0); p.lcam = 0; } }
  }
  function paintLetter(dt = 0) {
    const p = page, box = $('tries3');
    if (Gfx.on) {
      if (!box.seen) { box.seen = true; Gfx.watch(box); } if (box.offstage) return; const st = Gfx.stage; st.mount(box); const v = st.practice(4, 1.15), tall = box.clientWidth < box.clientHeight, w = box.clientWidth, h = box.clientHeight; v.open(p.n, boards);
      const xs = p.entries.map(e => e.c.comX()), lead = Math.max(...xs), ahead = calm.matches ? Math.ceil(lead / 2) * 2 : lead, x1 = Math.max(3.4, ahead + 1.3), x0 = Math.max(-1.6, tall ? ahead - 4 : ahead - 12.4);
      v.draw(calm.matches ? 0.016 : dt, p.entries.map((e, i) => ({ c: e.c, lane: i, color: D.colorOf(p.n), live: p.playing, out: e.out, fade: e.out ? 0.3 : 0, happy: e.c.comX() >= S.ROOM, idle: !p.playing && !p.end, glow: i === 3 ? '#ffc928' : null })), boards, { points: [[x0, 0], [x0 + 1, 2], [x1, 0], [x1, 3], ...(calm.matches ? [] : xs.flatMap((x, i) => [[Math.max(x0, x - 0.6), i], [Math.max(x0, x + 0.6), i]]))].flatMap(([x, i]) => [[x, 0, v.venue.z(i)], [x, 1.15, v.venue.z(i)]]), az: tall ? -0.5 : -0.34, el: tall ? 0.42 : 0.25, margin: 0.03, bottom: 0.06, fov: 26, rate: calm.matches ? 1e4 : 4 }, !p.shot); p.shot = true;
      if (!p.tags) { $('ltags').innerHTML = ''; p.tags = TRIES.map(([, t]) => { const q = document.createElement('span'); q.textContent = t; $('ltags').append(q); return q; }); }
      p.tags.forEach((q, i) => { const e = v.project(Math.max(x0 + 0.5, Math.min(x1, xs[i])), 0, v.venue.z(i) + 0.3); q.hidden = false; q.textContent = TRIES[i][1] + (xs[i] < x0 - 0.3 ? ' ←' : ''); q.style.transform = `translate(${Math.max(8, Math.min(w - q.offsetWidth - 8, e.x * w - q.offsetWidth / 2)).toFixed(1)}px,${(e.y * h + 4).toFixed(1)}px)`; });
      paintLive(p); return;
    }
    if (p.tags) { $('ltags').innerHTML = ''; p.tags = null; } if (Gfx.waiting) return paintLive(p);
    const cv = $('tries'), aim = p.entries[3].c.comX(); p.cam += (aim - p.cam) * (calm.matches ? 1 : 0.1);
    D.room(cv, p.entries, boards, { x: p.cam }, { gap: 1.4, wall: 0.85 }); paintLive(p);
  }
  function paintLive(p) {
    if (p.live) { p.lcam += (p.live.comX() - p.lcam) * 0.1; D.room($('lview'), [{ name: p.n, c: p.live }], boards, { x: p.lcam }, { gap: 1.7, wall: 0.4 }); }
  }

  /* ---------- pages and the clock ---------- */
  function route(first) {
    let h = location.hash.slice(1) || 'race'; const m = /^letter-([A-Z])$/.exec(h); if (h === 'main') return; const tr = /^(everyone|training)(?:-([A-Z]))?$/.exec(h); if (!m && !tr && !['race', 'letters', 'how'].includes(h)) h = 'race'; if (tr) h = 'training';
    if (h !== 'race' && running) { running = false; $('go').textContent = 'Resume'; }
    for (const v of ['race', 'training', 'letters', 'letter', 'how']) $('v-' + v).hidden = v !== (m ? 'letter' : h);
    document.querySelectorAll('nav a').forEach(a => { const on = a.closest('.doors') ? a.hash === '#' + (tr && tr[1] === 'everyone' ? 'everyone' : h) : a.hash === '#' + (m ? 'letters' : h); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (m && B[m[1]]) openLetter(m[1]); else closeLetter();
    if (tr) Training.open(tr[1], tr[2] || fav, choose); else Training.close();
    document.title = (m ? `Letter ${m[1]} · ` : tr ? 'Watch them learn · ' : h === 'letters' ? 'The field · ' : h === 'how' ? 'How it works · ' : '') + 'Pangram Derby';
    if (first !== true) { scrollTo(0, 0); $('main').focus({ preventScroll: true }); } if (h === 'race') paint();
  }
  function frame(dt) {
    if (running && phase === 'intro') { intro += dt / 2.8; if (intro >= 1 || !Gfx.on) { phase = 'run'; hud(true); } }
    else if (running) { advance(dt * +$('speed').value * tempo()); if (race.tick) positions(); hud(); if (!Gfx.on) paint(); if (race.over) finish(); }
    if (Gfx.on && !$('v-race').hidden) paint3(calm.matches && !running ? 0 : dt);
    if (page) { stepLetter(dt); paintLetter(dt); }
    if (!$('v-training').hidden) Training.frame(dt);
  }
  function loop(now) { const ms = now - prev || 0; frame(Math.min(0.1, ms / 1000)); if (Gfx.on) Gfx.stage.pace(ms); prev = now; requestAnimationFrame(loop); }
  addEventListener('hashchange', route); addEventListener('resize', () => { if (!$('v-race').hidden) { paint(); if (shown) photo(race.order()); } });
  Gfx.warm = st => st.warm(race); setup(); Gfx.start(); route(true); ready(); requestAnimationFrame(loop);
  self.DERBY = { Race, frame, get race() { return race; }, get page() { return page; }, get phase() { return phase; } }; // used by dev/ checks
})();
