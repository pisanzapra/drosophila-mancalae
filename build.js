// node build.js  ->  index.html (one self-contained page)
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8'), W = {};
for (const n of [2, 3, 4, 5]) W[n] = Array.from({ length: n }, (_, i) => JSON.parse(r(`train/w${n}_${i + 1}.json`)));
W.shuffled = {};
for (const n of [2, 3, 4, 5]) W.shuffled[n] = JSON.parse(r(`train/w${n}_shuffled.json`)).trained_vs_greedy.win;
fs.writeFileSync(__dirname + '/wiring.js', 'const WIRING=' + r('connectome/wiring.json') + ';\n');
W.match = JSON.parse(r('train/match_results.json'));
const parts = { ENGINE: r('rules.js'), BRAIN: r('brain.js'), WEIGHTS: JSON.stringify(W) };
fs.writeFileSync(__dirname + '/index.html', r('template.html').replace(/\/\*(ENGINE|BRAIN|WEIGHTS)\*\//g, (_, k) => parts[k]));
