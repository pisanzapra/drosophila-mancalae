// node train/train.js <players> <seconds> [fly 1-5 | shuffle]
// Every fly has its own links from board senses to input types, and learns by itself.
const fs = require('fs'), path = require('path');
const { makeConfig } = require('../rules.js'), { makeBrain } = require('../brain.js');
const N = +process.argv[2], SEC = +process.argv[3];
const E = makeConfig({ numPlayers: N, pitsPerPlayer: 6, stonesPerPit: 4 });
const SH = process.argv[4] === 'shuffle', FLY = +process.argv[4] || 1;
const B = makeBrain(E, 1000 + N + 100 * (FLY - 1), JSON.parse(fs.readFileSync(path.join(__dirname, '../connectome/wiring.json'))), SH);
const { execFileSync } = require('child_process'), os = require('os'), bin = path.join(os.tmpdir(), 'fly-mancala-train'), tag = path.join(os.tmpdir(), `fly-${process.pid}`);
// The practice games run in C (fast.c), several times faster than in JavaScript.
if (!fs.existsSync(bin) || fs.statSync(bin).mtimeMs < fs.statSync(path.join(__dirname, 'fast.c')).mtimeMs) {
  execFileSync('gcc', ['-O3', '-march=native', '-o', tag + '.exe', path.join(__dirname, 'fast.c'), '-lm']); fs.renameSync(tag + '.exe', bin); }
const { from, SRC, SYN, probe, ACTIVE } = B.wires, raw = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
fs.writeFileSync(tag + '.in', Buffer.concat([Int32Array.of(N, B.NKC, probe, ACTIVE, SRC.length), from, SRC, SYN].map(raw)));
if (process.argv[5] === 'check') { // node train/train.js <players> 0 1 check : C and JavaScript must fire the same cells
  let b = E.newBoard(), p = 1, q = '', want = []; for (let i = 0; i < 4000; i++) { const m = E.getValidMoves(b, p), r = E.applyMove(b, p, m[Math.random() * m.length | 0]); if (r.gameOver) { b = E.newBoard(); p = 1; continue; }
    const o = B.fire(b, p, r.nextPlayer); q += `${p} ${r.nextPlayer} ${b.join(' ')}\n`; want.push(o.reduce((s, k) => (s * 31 + k) % 1000003, o.length)); p = r.nextPlayer; }
  const got = execFileSync(bin, [tag + '.in', 'check'], { input: q }).toString().trim().split('\n').map(Number); fs.unlinkSync(tag + '.in');
  console.log(N, 'players:', got.filter((g, i) => g === want[i]).length, 'of', want.length, 'boards fire identical cells'); process.exit(); }
const [g, tg, tr, gr] = execFileSync(bin, [tag + '.in', tag + '.out', SEC, 77 + N * 10 + 1000 * FLY + (SH ? 500 : 0)]).toString().split(' ').map(Number);
const res = fs.readFileSync(tag + '.out'); B.w.set(new Float32Array(res.buffer.slice(res.byteOffset, res.byteOffset + res.length))); fs.unlinkSync(tag + '.in'); fs.unlinkSync(tag + '.out');
const out = { N, fly: FLY, wiring: SH ? 'shuffled' : 'real', games: g, evalGames: 6000, chance: +(100 / N).toFixed(1), trained_vs_greedy: { win: tg }, trained_vs_random: { win: tr }, greedy_vs_random: { win: gr } };
let mx = 0; for (const v of B.w) mx = Math.max(mx, Math.abs(v));
const q = Int8Array.from(B.w, v => Math.round(v / mx * 127));
fs.writeFileSync(path.join(__dirname, `w${N}${SH ? '_shuffled' : '_' + FLY}.json`), JSON.stringify({ ...out, scale: mx / 127, w: Buffer.from(q.buffer).toString('base64') }));
console.log(JSON.stringify(out));
