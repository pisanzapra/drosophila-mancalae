// node train/train.js <players> <extraTurn 0|1> <seconds> [fly 1-5 | shuffle]
// Every fly has its own links from board senses to input types, and learns by itself.
const fs = require('fs'), path = require('path');
const { makeConfig } = require('../rules.js'), { makeBrain } = require('../brain.js');
const N = +process.argv[2], X = process.argv[3] === '1', SEC = +process.argv[4];
const E = makeConfig({ numPlayers: N, pitsPerPlayer: 6, stonesPerPit: 4, captureParity: 'even', terminationMode: 'klasik', grantExtraTurn: X });
const SH = process.argv[5] === 'shuffle', FLY = +process.argv[5] || 1;
const B = makeBrain(E, 1000 + N + 100 * (FLY - 1), JSON.parse(fs.readFileSync(path.join(__dirname, '../connectome/wiring.json'))), SH);
let a = 77 + N * 10 + X + 1000 * (FLY - 1); // separate random stream for play
const R = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const CAP = 400;
function selfPlay(alpha, eps) {
  let b = E.newBoard(), p = 1 + Math.floor(R() * N), n = 0; const log = Array.from({ length: N + 1 }, () => []);
  while (p > 0 && n++ < CAP) {
    const o = B.think(b, p, 'trained', 'parity'), c = R() < eps ? o[Math.floor(R() * o.length)] : B.best(o, R);
    if (!c.res.gameOver) log[p].push({ on: c.on, now: c.now });
    b = c.nb; p = c.res.nextPlayer;
  }
  if (p > 0) return;
  for (let q = 1; q <= N; q++) {
    let later = B.lead(b, q), G = 0; const L = log[q], lam = 0.8;
    for (let i = L.length - 1; i >= 0; i--) {
      const boot = i === L.length - 1 ? 0 : B.value(L[i + 1].on);
      const target = (later - L[i].now) + (i === L.length - 1 ? 0 : (1 - lam) * boot + lam * G);
      B.learn(L[i].on, target)(alpha); G = target; later = L[i].now;
    }
  }
}
// Seat 'hero' among N-1 copies of 'foe'; every seat and starter used equally. Shared wins count as a fraction.
function match(hero, foe, games) {
  let win = 0, cut = 0;
  for (let g = 0; g < games; g++) {
    const h = 1 + g % N; let b = E.newBoard(), p = 1 + Math.floor(g / N) % N, n = 0;
    while (p > 0 && n++ < CAP) {
      const kind = p === h ? hero : foe, o = B.think(b, p, kind, 'parity');
      const c = kind === 'random' || R() < 0.02 ? o[Math.floor(R() * o.length)] : B.best(o, R);
      b = c.nb; p = c.res.nextPlayer;
    }
    if (p > 0) cut++;
    const s = E.getScores(b).slice(1), m = Math.max(...s), t = s.filter(v => v === m).length;
    if (s[h - 1] === m) win += 1 / t;
  }
  return { win: +(100 * win / games).toFixed(1), cut };
}
const t0 = Date.now(); let g = 0;
while (Date.now() - t0 < SEC * 1000) { const f = (Date.now() - t0) / SEC / 1000; selfPlay(0.05 * (1 - f) + 0.004, 0.12 * (1 - f) + 0.02); g++; }
const G = 1200, out = { N, fly: FLY, extraTurn: X, wiring: SH ? 'shuffled' : 'real', games: g, evalGames: G, chance: +(100 / N).toFixed(1),
  trained_vs_greedy: match('trained', 'greedy', G), trained_vs_random: match('trained', 'random', G), greedy_vs_random: match('greedy', 'random', G) };
let mx = 0; for (const v of B.w) mx = Math.max(mx, Math.abs(v));
const q = Int8Array.from(B.w, v => Math.round(v / mx * 127));
fs.writeFileSync(path.join(__dirname, `w${N}${X ? 'x' : ''}${SH ? '_shuffled' : '_' + FLY}.json`), JSON.stringify({ ...out, scale: mx / 127, w: Buffer.from(q.buffer).toString('base64') }));
console.log(JSON.stringify(out));
