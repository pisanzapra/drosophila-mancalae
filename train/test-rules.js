// node train/test-rules.js : every rule of the classic game as a small case. Board: my 6 pits, my treasury, rival's 6, theirs.
const { makeConfig } = require('../rules.js'), A = require('assert'), E = makeConfig({ numPlayers: 2, pitsPerPlayer: 6, stonesPerPit: 4 });
const play = (b, p, m) => { const c = b.slice(), r = E.applyMove(c, p, m); A.strictEqual(c.reduce((x, y) => x + y), b.reduce((x, y) => x + y)); return { b: c, ...r }; };
let r = E.newBoard(); A.deepStrictEqual(r, [4,4,4,4,4,4,0,4,4,4,4,4,4,0]); A.strictEqual(r.reduce((x, y) => x + y), 48);
r = play([4,4,4,4,4,4,0,4,4,4,4,4,4,0], 1, 0); A.deepStrictEqual(r.b, [1,5,5,5,4,4,0,4,4,4,4,4,4,0]); A.strictEqual(r.nextPlayer, 2);          // 1: one stays, sow right
r = play([4,4,4,4,4,4,0,4,4,4,4,4,4,0], 1, 3); A.strictEqual(r.b[6], 1); A.strictEqual(r.nextPlayer, 1); A(r.extraTurn);                        // 1: last in treasury, again
r = play([1,3,0,0,0,2,0,4,4,4,4,4,4,0], 1, 0); A.deepStrictEqual(r.b.slice(0, 2), [0,4]);                                                       // 1: single seed moves on
r = play([1,0,0,0,0,10,0,4,4,4,4,4,4,5], 1, 5); A.strictEqual(r.b[13], 5); A.strictEqual(r.b[0], 2);                                            // 1: rival treasury skipped
r = play([4,4,4,4,4,3,0,3,4,4,4,4,4,0], 1, 5); A.deepStrictEqual([r.b[6], r.b[7], r.nextPlayer], [5,0,2]);                                       // 2: even, taken
r = play([4,4,4,4,4,3,0,4,4,4,4,4,4,0], 1, 5); A.deepStrictEqual([r.b[6], r.b[7]], [1,5]);                                                       // 2: odd, not taken
r = play([3,0,0,5,0,2,0,4,4,4,7,4,4,0], 1, 0); A.deepStrictEqual([r.b[2], r.b[10], r.b[6], r.nextPlayer], [0,0,8,2]);                            // 3: own empty pit, facing pit has 7
r = play([3,0,0,5,0,2,0,4,4,4,0,4,4,0], 1, 0); A.deepStrictEqual([r.b[2], r.b[6], r.nextPlayer], [1,0,2]);                                       // 3: facing pit empty, nothing
r = play([0,0,0,0,0,1,9,3,2,0,0,1,0,8], 1, 5); A.deepStrictEqual([r.b[6], r.b[13], r.nextPlayer, r.finisher], [16,8,-1,1]);                      // 4: I finish first, I take the rest
r = play([4,0,0,0,0,3,9,1,0,0,0,0,0,8], 1, 5); A.deepStrictEqual([r.finisher, r.b[6], r.b[13]], [2,12,13]);                                      // 4: my capture empties the rival, who takes my side
for (let i = 0; i < 6; i++) A.strictEqual(E.opposite[i], 12 - i);
const { makeBrain } = require('../brain.js'), W = require('../connectome/wiring.json'); // the planner's two faster copies of the rules must agree with rules.js
let moves = 0; for (let N = 2; N <= 5; N++) { const F = makeConfig({ numPlayers: N, pitsPerPlayer: 6, stonesPerPit: 4 }), B = makeBrain(F, 1, W), all = new Uint8Array(3 * F.TOTAL_POS);
  F.opposite.forEach((o, i) => { if (o >= 0) { A.strictEqual(F.opposite[o], i); A.notStrictEqual(F.playerOfIdx(o), F.playerOfIdx(i)); } });
  for (let g = 0; g < 3000; g++) { let b = F.newBoard(), p = 1; while (p > 0) { const m = F.getValidMoves(b, p); A(m.length); const i = m[Math.random() * m.length | 0], c = b.slice(), S = F.TOTAL_POS; all.fill(9); all.set(b, S);
    const n1 = B.sow(c, p, i), n2 = B.drop(all, S, p, i), x = F.applyMove(b, p, i), n = Math.max(0, x.nextPlayer); moves++; p = x.nextPlayer;
    if (n1 !== n || n2 !== n || b.some((v, j) => v !== c[j] || v !== all[S + j] || all[j] !== 9 || all[2 * S + j] !== 9)) A.fail(`fast copy of the rules differs with ${N} players`);
    A.strictEqual(b.reduce((s, v) => s + v), 24 * N); if (p < 0) A.strictEqual(F.totalPitStones(b), 0); } } }
console.log('all rules hold;', moves, 'random moves checked');
