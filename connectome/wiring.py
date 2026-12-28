"""Learning-centre wiring of both brain halves, and the path from there to the descending neurons, from Male CNS v1.0
usage: python3 wiring.py <body-annotations.feather> <connectome-weights-traced-only.feather>   -> wiring.json, cells.json"""
import json, os, sys
import numpy as np, pandas as pd
H = os.path.dirname(os.path.abspath(__file__)) + '/'
A = pd.read_feather(sys.argv[1], columns=['bodyId', 'type', 'instance', 'class', 'superclass', 'somaSide', 'status']); A = A[A.status == 'Traced'].drop_duplicates('bodyId').set_index('bodyId')
A['type'] = A.type.fillna('').astype(str); A['side'] = A.somaSide.astype(object).where(A.somaSide.notna(), '').astype(str)
W = pd.read_feather(sys.argv[2], columns=['body_pre', 'body_post', 'weight']); W = W[W.weight >= 3]
kc = A[A['class'] == 'Kenyon_Cell'].sort_values(['side', 'type']).index.to_numpy(); KI = {b: i for i, b in enumerate(kc)}
pnall = A[(A['class'] == 'ALPN') & (A.type != '')]
E = W[W.body_post.isin(kc) & W.body_pre.isin(pnall.index)].copy(); E['t'] = pnall.type.reindex(E.body_pre).to_numpy()
order = E.groupby('t').weight.sum().sort_values(ascending=False); types = list(order.index[:64]); pn = []
for t in types:
    e = E[E.t == t]; to = e.groupby('body_post').weight.sum(); pn.append(dict(type=t, cells=sorted(map(int, e.body_pre.unique())), to=sorted([KI[b], int(w)] for b, w in to.items())))
mb = A[A['class'] == 'MBON'].sort_values(['type', 'side']); O = W[W.body_pre.isin(kc) & W.body_post.isin(mb.index)]; s = O.groupby('body_post').weight.sum(); mbon = [b for b in mb.index if s.get(b, 0) >= 200]; MI = {b: i for i, b in enumerate(mbon)}
O = O[O.body_post.isin(MI)]
busy = set(kc) | set(mb.index) | set(A[A['class'].isin(['ALPN', 'DAN'])].index) | set(A[A.type == 'APL'].index)
total = W.groupby('body_post').weight.sum()
def after(src, pool, n, least):
    e = W[W.body_pre.isin(src) & W.body_post.isin(pool) & (W.weight >= 5)]; s = e.groupby('body_post').weight.sum(); share = s / total.reindex(s.index); s = s[(s >= least)]
    pick = share.reindex(s.index).sort_values(ascending=False).index[:n]; return list(pick), e[e.body_post.isin(pick)], share.reindex(pick)
central = A[A.superclass.isin(['cb_intrinsic', 'visual_centrifugal'])].index.difference(list(busy))
nxt, L1, s1 = after(mbon, central, 420, 60); XI = {b: i for i, b in enumerate(nxt)}
dn, L2, s2 = after(nxt, A[A.superclass == 'descending_neuron'].index, 130, 60); DI = {b: i for i, b in enumerate(dn)}
link = lambda e, a, b: [[a[p], b[q], int(w)] for p, q, w in zip(e.body_pre, e.body_post, e.weight)]
ty = lambda l: [f'{A.type[b] or "untyped"} {A.side[b]}'.strip() for b in l]
d = dict(kc=list(map(int, kc)), kcType=ty(kc), pn=pn, mbon=list(map(int, mbon)), mbonType=ty(mbon), out=link(O, KI, MI),
         next=list(map(int, nxt)), nextType=ty(nxt), toNext=link(L1, MI, XI), dn=list(map(int, dn)), dnType=ty(dn), toDn=link(L2, XI, DI))
json.dump(d, open(H + 'wiring.json', 'w'), separators=(',', ':'))
used = busy | set(nxt) | set(dn); r = np.random.default_rng(1); bg = []
for sc, n in [('visual_projection', 420), ('cb_intrinsic', 420), ('ol_intrinsic', 700), ('cb_sensory', 120)]:
    for side in 'LR': q = A[(A.superclass == sc) & (A.side == side)].index.difference(list(used)).to_numpy(); bg += list(map(int, r.choice(q, min(len(q), n // 2), replace=False)))
json.dump(dict(apl=list(map(int, A[A.type == 'APL'].index)), dan=list(map(int, A[(A['class'] == 'DAN') & A.type.str.match('PAM|PPL1')].index)), bg=bg), open(H + 'cells.json', 'w'))
deg = np.zeros(len(kc), int)
for p in pn:
    for k, _ in p['to']: deg[k] += 1
print('KC', len(kc), 'without input', int((deg == 0).sum()), 'mean input types', deg.mean().round(2), '| PN types', len(order), 'kept', len(pn), 'cells', sum(len(p['cells']) for p in pn), 'synapses', sum(w for p in pn for _, w in p['to']))
print('MBON', len(mbon), 'KC>MBON', int(O.weight.sum()), '| next', len(nxt), 'share of input from MBONs', s1.max().round(2), '..', s1.min().round(2), '| dn', len(dn), s2.max().round(2), '..', s2.min().round(2), ty(dn)[:12])
print('background', len(bg), 'mb', os.path.getsize(H + 'wiring.json') / 1e6, 'types', types[:6], types[-4:])
