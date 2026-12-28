// Mushroom-body style network: senses (PN) -> sparse Kenyon cells (KC) -> one output neuron.
// Only the KC -> output weights learn. They predict how much the lead will still change.
function makeBrain(E, seed, wiring, shuffle) {
  const N = E.N, K = E.K, NKC = wiring.kc.length, ACTIVE = Math.round(NKC * 0.05), SCALE = 10;
  const RING = N * K + 1;
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function lead(b, p) {
    let o = -1;
    for (let q = 1; q <= N; q++) if (q !== p) o = Math.max(o, b[E.ownStoreIdx(q)]);
    return b[E.ownStoreIdx(p)] - o;
  }
  // Where player q's sowing from local pit i ends, as a board index (first lap approximation).
  function landing(b, q, i) {
    const c = b[E.pitStart(q) + i];
    if (!c) return -1;
    const pos = (i + (c === 1 ? 1 : c - 1)) % RING;
    if (pos === K) return E.ownStoreIdx(q);
    const pit = pos < K ? pos : pos - 1;
    const owner = (q - 1 + Math.floor(pit / K)) % N;
    return owner * (K + 1) + pit % K;
  }
  function senses(b, p, next) {
    const x = [], s = E.pitStart(p);
    for (let i = 0; i < K; i++) x.push(Math.min(b[s + i], 12) / 12);
    for (let i = 0; i < K; i++) x.push(b[s + i] % 2);
    for (let r = 1; r < N; r++) {
      const t = E.pitStart((p - 1 + r) % N + 1);
      let sum = 0;
      for (let i = 0; i < K; i++) sum += b[t + i];
      x.push(Math.min(sum, 36) / 36);
    }
    const nx = E.pitStart(p % N + 1);
    for (let i = 0; i < K; i++) x.push(Math.min(b[nx + i], 12) / 12);
    let own = 0, empty = 0, danger = 0, dangerSum = 0, chance = 0, store = 0;
    for (let i = 0; i < K; i++) { own += b[s + i]; if (!b[s + i]) empty++; }
    for (let q = 1; q <= N; q++) for (let i = 0; i < K; i++) {
      const l = landing(b, q, i);
      if (l < 0) continue;
      if (q === p) {
        if (l === E.ownStoreIdx(p)) store++;
        else if (!E.isOwnPit(p, l) && b[l] % 2) chance = Math.max(chance, b[l] + 1);
        else if (E.isOwnPit(p, l) && !b[l] && b[E.opposite[l]]) chance = Math.max(chance, b[E.opposite[l]] + 1);
      } else if (!E.isStore(l)) {
        const o = E.opposite[l], loss = E.isOwnPit(p, l) ? (b[l] % 2 ? b[l] + 1 : 0) : E.isOwnPit(q, l) && !b[l] && E.isOwnPit(p, o) ? b[o] : 0;
        danger = Math.max(danger, loss); dangerSum += loss;
      }
    }
    const L = Math.max(-1, Math.min(1, lead(b, p) / 30));
    x.push(Math.min(own, 36) / 36, empty / K, Math.min(danger, 12) / 12, Math.min(dangerSum, 36) / 36,
      Math.min(chance, 12) / 12, Math.min(store, 3) / 3, (L + 1) / 2,
      E.totalPitStones(b) / (N * K * E.cfg.stonesPerPit), next === p ? 1 : 0);
    const n = x.length;
    for (let i = 0; i < n; i++) x.push(1 - x[i]);
    return x;
  }

  // Fixed input wiring: CSR lists of (sense, weight) for every Kenyon cell, from the Male CNS connectome.
  // Each input type (olfactory projection neurons) carries one board sense. shuffle=true keeps every
  // cell's number and strength of inputs but rewires them at random (the control brain).
  const probe = senses(E.newBoard(), 1, 2).length;
  const sense = Array.from({ length: wiring.pn.length }, (_, i) => i);
  for (let i = sense.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = sense[i]; sense[i] = sense[j]; sense[j] = t; }
  const inputs = Array.from({ length: NKC }, () => []);
  wiring.pn.forEach((p, t) => { if (sense[t] < probe) for (const [k, n] of p.to) inputs[k].push([sense[t], n]); });
  if (shuffle) for (const l of inputs) { const used = new Set(); for (const e of l) { let c; do c = Math.floor(rnd() * probe); while (used.has(c)); used.add(c); e[0] = c; } }
  const from = new Int32Array(NKC + 1), src = [], syn = [];
  inputs.forEach((l, k) => {
    let z = 0; for (const e of l) z += e[1] * e[1]; z = Math.sqrt(z) || 1;
    for (const e of l) { src.push(e[0]); syn.push(e[1] / z); }
    from[k + 1] = src.length;
  });
  const SRC = Int32Array.from(src), SYN = Float64Array.from(syn), X = new Float64Array(probe);
  const w = new Float32Array(NKC), act = new Float32Array(NKC), hist = new Int32Array(512);
  const bin = v => Math.max(0, Math.min(511, ((v + 2) * 128) | 0));

  // Only the most strongly driven 5% of cells fire (the job of the APL neuron in a real fly).
  function fire(b, p, next) {
    const x = senses(b, p, next);
    hist.fill(0);
    for (let i = 0; i < probe; i++) X[i] = x[i] - 0.5;
    for (let k = 0; k < NKC; k++) {
      if (from[k] === from[k + 1]) { act[k] = -9; continue; }
      let v = 0;
      for (let j = from[k]; j < from[k + 1]; j++) v += X[SRC[j]] * SYN[j];
      act[k] = v; hist[bin(v)]++;
    }
    let cut = 511, n = 0;
    while (cut > 0 && n + hist[cut] < ACTIVE) n += hist[cut--];
    const on = [];
    for (let k = 0; k < NKC; k++) if (act[k] > -9 && bin(act[k]) >= cut && on.length < ACTIVE * 1.3) on.push(k);
    return on;
  }
  // How strongly each input type is driven, in wiring order (for the 3D view).
  const drive = (b, p, next) => { const x = senses(b, p, next); return sense.map(c => c < probe ? x[c] : 0); };
  const value = on => { let v = 0; for (const k of on) v += w[k]; return v * SCALE / on.length; };
  function learn(on, target) {
    const err = (target - value(on)) / SCALE;
    return d => { for (const k of on) w[k] += d * err; };
  }

  // Look at every legal move once. mode: 'trained' | 'greedy'
  function think(b, p, mode, family) {
    return E.getValidMoves(b, p).map(move => {
      const nb = b.slice(), res = E.applyMove(nb, p, move, family);
      const now = lead(nb, p);
      const on = mode === 'trained' ? (res.gameOver ? [] : fire(nb, p, res.nextPlayer)) : [];
      return { move, nb, res, now, on, future: on.length ? value(on) : 0, score: now + (on.length ? value(on) : 0) };
    });
  }
  function best(options, rand) {
    let m = -Infinity, c = [];
    for (const o of options) { if (o.score > m + 1e-9) { m = o.score; c = [o]; } else if (o.score > m - 1e-9) c.push(o); }
    return c[Math.floor(rand() * c.length)];
  }
  // ---------- planning: ordinary search code; the network judges the boards at the end of each line ----------
  const SIZE = N * (K + 1), judge = (b, p, next) => lead(b, p) + value(fire(b, p, next));
  let stopAt = 0;
  // Plays pit i for p on b itself. Returns who moves next, or 0 when the set is over. Same rules as rules.js, but fast.
  function sow(b, p, i) {
    const home = p * (K + 1) - 1, s = home - K; let h = b[i], l = i;
    if (h > 1) { b[i] = 1; h--; } else b[i] = 0;
    while (h) { if (++l === SIZE) l = 0; if (l % (K + 1) === K && l !== home) continue; b[l]++; h--; }
    if (l !== home) {
      const o = E.opposite[l];
      if (l < s || l > home) { if (b[l] % 2 === 0) { b[home] += b[l]; b[l] = 0; } }
      else if (b[l] === 1 && b[o]) { b[home] += 1 + b[o]; b[l] = 0; b[o] = 0; }
    }
    for (let k = 0; k < N; k++) {
      const t = ((p - 1 + k) % N) * (K + 1); let any = 0; for (let j = 0; j < K; j++) any |= b[t + j];
      if (!any) { let z = 0; for (let j = 0; j < SIZE; j++) if (j % (K + 1) !== K) { z += b[j]; b[j] = 0; } b[t + K] += z; return 0; }
    }
    return l === home ? p : p % N + 1;
  }
  // Two players: alpha-beta. The rival is expected to find its best answer.
  function duel(b, me, q, d, lo, hi, ply) {
    if (Date.now() > stopAt) throw stopAt;
    const s = E.pitStart(q), mine = q === me, L = []; let m = mine ? -1e9 : 1e9;
    for (let k = K - 1; k >= 0; k--) if (b[s + k]) { const c = b.slice(), n = sow(c, q, s + k); L.push([c, n, lead(c, q) + (n === q ? 1.5 : 0)]); }
    L.sort((x, y) => y[2] - x[2]);
    for (const [c, n] of L) {
      const left = n === q ? d - .34 : d - 1; // playing again costs only a third of a turn, so chains are followed
      const v = !n ? lead(c, me) : left <= 0 || ply > 14 ? (mine ? judge(c, me, n) : -judge(c, q, n)) : duel(c, me, n, left, lo, hi, ply + 1);
      if (mine) { m = Math.max(m, v); lo = Math.max(lo, m); } else { m = Math.min(m, v); hi = Math.min(hi, m); }
      if (lo >= hi) break;
    }
    return m;
  }
  // More players: every rival answers with the move that gains it most, the fly's own turns are searched in full.
  function reply(b, q) {
    const s = E.pitStart(q); let m = -1e9, x = -1;
    for (let k = K - 1; k >= 0; k--) if (b[s + k]) { const c = b.slice(), n = sow(c, q, s + k), v = lead(c, q) + (n === q ? 1.5 : 0); if (v > m) { m = v; x = s + k; } }
    return x;
  }
  function rounds(c, me, n, r, chain) {
    if (Date.now() > stopAt) throw stopAt;
    if (!n) return lead(c, me);
    if (n !== me) { if (r <= 0) return judge(c, me, n); r--; chain = 0; for (let g = 0; n && n !== me && g < 40; g++) n = sow(c, n, reply(c, n)); if (!n) return lead(c, me); }
    else if (chain > 4) return judge(c, me, n);
    const s = E.pitStart(me); let m = -1e9;
    for (let k = K - 1; k >= 0; k--) if (c[s + k]) { const d = c.slice(), q = sow(d, me, s + k); m = Math.max(m, rounds(d, me, q, r, chain + 1)); }
    return m;
  }
  // Rescore the options by looking deeper and deeper until the time is up. Returns how many turns or rounds ahead it got.
  function plan(options, p, ms, deepest) {
    stopAt = Date.now() + ms; let done = 0;
    for (let d = 1; d <= (deepest || 12); d++) {
      let v;
      try {
        v = options.map(o => { const c = Uint8Array.from(o.nb), n = o.res.gameOver ? 0 : o.res.nextPlayer; if (!n) return lead(c, p);
          return N === 2 ? duel(c, p, n, n === p ? d + .66 : d, -1e9, 1e9, 1) : rounds(c, p, n, d, 1); });
      } catch (e) { if (e !== stopAt) throw e; break; }
      options.forEach((o, i) => { o.score = v[i]; o.future = v[i] - o.now; }); done = d;
    }
    return done;
  }
  return { wires: { from, SRC, SYN, probe, ACTIVE }, NKC, w, think, plan, sow, best, lead, learn, value, fire, drive, landing };
}
if (typeof module !== 'undefined') module.exports = { makeBrain };
