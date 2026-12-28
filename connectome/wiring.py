"""Real mushroom body wiring from the hemibrain v1.2 tables -> wiring.json
usage: python3 wiring.py <exported-traced-adjacencies-v1.2 dir>"""
import csv, json, os, re, sys
from collections import defaultdict
A = sys.argv[1]
info = {r['bodyId']: (r['type'], r['instance']) for r in csv.DictReader(open(A + '/traced-neurons.csv'))}
kc = sorted(b for b, (t, i) in info.items() if t.startswith('KC'))
KI = {b: i for i, b in enumerate(kc)}
is_pn = lambda b: b in info and re.match(r'[A-Z0-9a-z+]+_(ad|l|v|il|lv|l2|ad)PN', info[b][0])
mbon = sorted((b for b, (t, i) in info.items() if t.startswith('MBON')), key=lambda b: info[b][0])
MI = {b: i for i, b in enumerate(mbon)}
pn = defaultdict(lambda: defaultdict(int)); cells = defaultdict(set); out = []
for r in csv.DictReader(open(A + '/traced-total-connections.csv')):
    a, b, w = r['bodyId_pre'], r['bodyId_post'], int(r['weight'])
    if b in KI and is_pn(a) and w >= 3: pn[info[a][0]][KI[b]] += w; cells[info[a][0]].add(a)
    if a in KI and b in MI and w >= 3: out.append([KI[a], MI[b], w])
order = sorted(pn, key=lambda t: -sum(pn[t].values()))
used = {m for _, m, _ in out}; keep = [i for i in range(len(mbon)) if sum(w for _, m, w in out if m == i) >= 200]
RE = {m: i for i, m in enumerate(keep)}
d = dict(kc=kc, kcType=[info[b][0] for b in kc], pn=[dict(type=t, cells=sorted(cells[t]), to=sorted(pn[t].items())) for t in order[:64]],
         mbon=[mbon[i] for i in keep], mbonType=[info[mbon[i]][0] for i in keep], out=[[k, RE[m], w] for k, m, w in out if m in RE])
json.dump(d, open(os.path.dirname(os.path.abspath(__file__)) + '/wiring.json', 'w'), separators=(',', ':'))
deg = [0] * len(kc)
for p in d['pn']:
    for k, _ in p['to']: deg[k] += 1
print('KC', len(kc), 'PN types', len(order), 'kept', len(d['pn']), 'PN cells', sum(len(p['cells']) for p in d['pn']), 'PN>KC synapses', sum(w for p in d['pn'] for _, w in p['to']),
      'KC with 0 inputs', deg.count(0), 'mean input types', sum(deg) / len(kc), 'MBON', len(keep), 'KC>MBON synapses', sum(w for *_, w in d['out']))
print([(p['type'], len(p['to'])) for p in d['pn']][:8], [(p['type'], len(p['to'])) for p in d['pn']][-4:])
