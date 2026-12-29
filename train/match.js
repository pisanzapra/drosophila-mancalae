// node train/match.js <players> <seconds> [opponent: greedy | quick | random] [deepest]
// One planning fly, as in the game, against copies of the opponent. quick = the same flies without planning.
// depth: turns looked ahead with 2 players, sets imagined per move with more.
const { makeConfig } = require('../rules.js'), { makeBrain } = require('../brain.js'), W = require('../connectome/wiring.json');
const N = +process.argv[2], SEC = +process.argv[3], FOE = process.argv[4] || 'greedy', MAX = +process.argv[5] || 2, R = Math.random;
const E = makeConfig({ numPlayers: N, pitsPerPlayer: 6, stonesPerPit: 4 });
const brains = Array.from({ length: N }, (_, f) => {
  const w = require(`./w${N}_${f + 1}.json`), B = makeBrain(E, 1000 + N + 100 * f, W);
  new Int8Array(Uint8Array.from(Buffer.from(w.w, 'base64')).buffer).forEach((v, i) => { B.w[i] = v * w.scale; }); return B; });
const t0 = Date.now(); let win = 0, g = 0, D = 0, M = 0;
while (Date.now() - t0 < SEC * 1000 || g % (N * N)) {
  const hero = 1 + g % N; let b = E.newBoard(), p = 1 + Math.floor(g / N) % N, n = 0;
  while (p > 0 && n++ < 400) {
    const B = brains[p - 1], kind = p === hero || FOE === 'quick' ? 'trained' : 'greedy', o = B.think(b, p, kind, 'parity');
    const c = R() < 0.02 || (p !== hero && FOE === 'random') ? o[Math.floor(R() * o.length)] : (p === hero && (D += B.plan(o, p, 250, MAX), M++), B.best(o, R));
    b = c.nb; p = c.res.nextPlayer;
  }
  const s = E.getScores(b).slice(1), m = Math.max(...s); if (s[hero - 1] === m) win += 1 / s.filter(v => v === m).length; g++;
}
console.log(JSON.stringify({ N, foe: FOE, games: g, wins: +win.toFixed(2), percent: +(100 * win / g).toFixed(1), luck: +(100 / N).toFixed(1), depth: +(D / M).toFixed(1) }));
