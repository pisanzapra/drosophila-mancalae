// Mushroom-body style network: senses (PN) -> sparse random Kenyon cells (KC) -> one output neuron.
// Only the KC -> output weights learn. They predict how much the lead will still change.
function makeBrain(E, seed) {
  const N = E.N, K = E.K, NKC = 2000, CLAWS = 6, ACTIVE = 100, SCALE = 10;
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
        else if (!E.isStore(l) && !E.isOwnPit(p, l) && b[l] % 2) chance = Math.max(chance, b[l] + 1);
      } else if (!E.isStore(l) && E.isOwnPit(p, l) && b[l] % 2) {
        danger = Math.max(danger, b[l] + 1); dangerSum += b[l] + 1;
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

  const probe = senses(E.newBoard(), 1, 2).length;
  const claw = new Uint8Array(NKC * CLAWS), gain = new Float32Array(NKC * CLAWS);
  for (let i = 0; i < claw.length; i++) { claw[i] = Math.floor(rnd() * probe); gain[i] = 0.3 + rnd(); }
  const w = new Float32Array(NKC), act = new Float32Array(NKC), hist = new Int32Array(512);

  function fire(b, p, next) {
    const x = senses(b, p, next);
    hist.fill(0);
    for (let k = 0, j = 0; k < NKC; k++) {
      let v = 0;
      for (let c = 0; c < CLAWS; c++, j++) v += x[claw[j]] * gain[j];
      act[k] = v; hist[Math.min(511, (v * 64) | 0)]++;
    }
    let bin = 511, n = 0;
    while (bin > 0 && n + hist[bin] < ACTIVE) n += hist[bin--];
    const on = [];
    for (let k = 0; k < NKC; k++) if (Math.min(511, (act[k] * 64) | 0) >= bin && on.length < ACTIVE * 1.3) on.push(k);
    return on;
  }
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
  return { NKC, w, think, best, lead, learn, value, fire, landing };
}
if (typeof module !== 'undefined') module.exports = { makeBrain };
