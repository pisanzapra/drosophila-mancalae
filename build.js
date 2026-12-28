// node build.js  ->  index.html (one self-contained page)
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8'), W = {};
for (const n of [2, 3, 4, 5]) for (const x of ['', 'x']) W[n + x] = Array.from({ length: n }, (_, i) => JSON.parse(r(`train/w${n}${x}_${i + 1}.json`)));
for (const n of [2, 3, 4, 5]) W[n].shuffled = JSON.parse(r(`train/w${n}_shuffled.json`)).trained_vs_greedy.win;
fs.writeFileSync(__dirname + '/wiring.js', 'const WIRING=' + r('connectome/wiring.json') + ';\n');
const parts = { ENGINE: r('rules.js'), BRAIN: r('brain.js'), WEIGHTS: JSON.stringify(W) };
fs.writeFileSync(__dirname + '/index.html', r('template.html').replace(/\/\*(ENGINE|BRAIN|WEIGHTS)\*\//g, (_, k) => parts[k]));
