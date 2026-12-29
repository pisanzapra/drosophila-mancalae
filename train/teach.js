// node train/teach.js <players 3-5> <seconds> [runs at once, default 3]
// Teaches all flies for one number of players. First come sets in which every player imagines thousands of sets before each move.
// Then every fly, and a control brain with shuffled inputs, learns from them how well each possible move turned out.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawn } = require('child_process');
const { makeConfig } = require('../rules.js'), { makeBrain } = require('../brain.js'), W = require('../connectome/wiring.json');
const N = +process.argv[2], SEC = +process.argv[3], RUNS = +process.argv[4] || 3, E = makeConfig({ numPlayers: N, pitsPerPlayer: 6, stonesPerPit: 4 });
if (!(N > 2 && N < 6 && SEC)) { console.error('node train/teach.js <players 3-5> <seconds> [runs at once]'); process.exit(1); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fly-teach-')), at = f => path.join(dir, f), bin = at('teach');
execFileSync('gcc', ['-O3', '-march=native', '-o', bin, path.join(__dirname, 'teach.c'), '-lm']);
const files = process.argv[5] ? process.argv.slice(5) : Array.from({ length: RUNS }, (_, i) => at('sets' + i)), raw = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const play = process.argv[5] ? [] : files.map((f, i) => new Promise((ok, no) => spawn(bin, ['play', N, SEC, N * 100 + i + 1, f]).on('close', c => c ? no(Error('play failed')) : ok())));
Promise.all(play).then(() => {
  for (let fly = 1; fly <= N + 1; fly++) {
    const SH = fly > N, B = makeBrain(E, 1000 + N + (SH ? 0 : 100 * (fly - 1)), W, SH), { from, SRC, SYN, probe, ACTIVE } = B.wires;
    fs.writeFileSync(at('in'), Buffer.concat([Int32Array.of(N, B.NKC, probe, ACTIVE, SRC.length), from, SRC, SYN].map(raw)));
    const [lessons, agrees, win] = execFileSync(bin, ['learn', at('in'), at('out'), ...files]).toString().split(' ').map(Number), b = fs.readFileSync(at('out'));
    const w = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), mx = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0), q = Int8Array.from(w, v => Math.round(v / mx * 127));
    const out = { N, fly: SH ? 1 : fly, wiring: SH ? 'shuffled' : 'real', taughtBy: 'imagined sets', lessons, picksTeachersMove: agrees, evalGames: 6000, chance: +(100 / N).toFixed(1), trained_vs_greedy: { win } };
    fs.writeFileSync(path.join(__dirname, `w${N}_${SH ? 'shuffled' : fly}.json`), JSON.stringify({ ...out, scale: mx / 127, w: Buffer.from(q.buffer).toString('base64') }));
    console.log(JSON.stringify(out));
  }
  fs.rmdirSync(dir, { recursive: true });
});
