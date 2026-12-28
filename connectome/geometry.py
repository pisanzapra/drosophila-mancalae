"""Simplify hemibrain skeletons and region outlines -> ../brain-data.js
usage: python3 geometry.py <swc dir> <roi obj dir> <exported-traced-adjacencies-v1.2 dir>"""
import base64, csv, glob, json, os, re, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); SW, RO, AD = sys.argv[1:4]
W = json.load(open(H + '/wiring.json')); info = {r['bodyId']: r['type'] for r in csv.DictReader(open(AD + '/traced-neurons.csv'))}
def obj(name):
    V, F = [], []
    for l in open(f'{RO}/{name}(R).obj'):
        if l.startswith('v '): V.append(l.split()[1:4])
        elif l.startswith('f '): F.append([int(x.split('/')[0]) - 1 for x in l.split()[1:4]])
    return np.array(V, float) / 8, np.array(F)  # nm -> 8 nm voxels, like the skeletons
rois = {n: obj(n) for n in ['CA', 'PED', 'aL', "a'L", 'bL', "b'L", 'gL', 'AL']}
print({n: (v.min(0).astype(int).tolist(), v.max(0).astype(int).tolist()) for n, (v, f) in rois.items()})
cen = {n: v.mean(0) for n, (v, f) in rois.items()}
def load(b):
    a = np.loadtxt(f'{SW}/{b}.swc', comments='#', ndmin=2); return a[:, 0].astype(int), a[:, 2:5], a[:, 5], a[:, 6].astype(int)
def strips(b, start, tol, twig):
    ids, P, R, par = load(b); ix = {i: k for k, i in enumerate(ids)}; n = len(ids)
    adj = [[] for _ in range(n)]
    for k, p in enumerate(par):
        if p in ix: adj[k].append(ix[p]); adj[ix[p]].append(k)
    seen = np.zeros(n, bool); segs = []; L = np.zeros(n); left = np.argsort(((P - start) ** 2).sum(1))
    # every connected piece is walked outwards from its node nearest to the signal's starting place
    for r in left:
        if seen[r]: continue
        order, up = [r], {r: -1}; seen[r] = True
        for k in order:
            for j in adj[k]:
                if not seen[j]: seen[j] = True; up[j] = k; L[j] = L[k] + np.linalg.norm(P[j] - P[k]); order.append(j)
        far = L.copy(); kids = {k: [] for k in order}
        for k in reversed(order):
            if up[k] >= 0: far[up[k]] = max(far[up[k]], far[k]); kids[up[k]].append(k)
        if far[r] < 400: continue
        stack = [(None, r)]
        while stack:
            pre, k = stack.pop(); path = [k] if pre is None else [pre, k]
            while kids[k]:
                c = sorted(kids[k], key=lambda j: -far[j])
                for j in c[1:]:
                    if far[j] - L[k] > twig: stack.append((k, j))
                k = c[0]; path.append(k)
            if len(path) > 1: segs.append(path)
    out = []
    for path in segs:
        q = P[path]; keep = {0, len(path) - 1}; st = [(0, len(path) - 1)]
        while st:
            a, c = st.pop()
            if c - a < 2: continue
            d = q[c] - q[a]; m = q[a + 1:c] - q[a]; t = np.clip(m @ d / (d @ d + 1e-9), 0, 1); e = np.linalg.norm(m - t[:, None] * d, axis=1); i = e.argmax()
            if e[i] > tol: keep.add(a + 1 + i); st += [(a, a + 1 + i), (a + 1 + i, c)]
        out.append([(P[path[i]], R[path[i]], L[path[i]]) for i in sorted(keep)])
    soma = P[R.argmax()] if R.max() > 150 else None
    return out, soma, R.max()
groups = []
import multiprocessing
pool = multiprocessing.get_context('fork').Pool(8)
def add(name, items):
    segs, som = [], []
    ok = [os.path.exists(f'{SW}/{i[0]}.swc') for i in items]
    if not all(ok): print('missing', [i[0] for i, y in zip(items, ok) if not y])
    res = pool.starmap(strips, [i for i, y in zip(items, ok) if y], 8)
    for g, (o, s, r) in zip([g for g, y in enumerate(ok) if y], res):
        top = max((n[2] for l in o for n in l), default=1)
        for l in o: segs += [(g, l[i], l[i + 1], top) for i in range(len(l) - 1)]
        if s is not None: som.append((g, s, r))
    groups.append((name, len(items), segs, som)); print(name, len(items), 'segments', len(segs), 'somata', len(som), flush=True)
add('kc', [(b, cen['CA'], 110, 350) for b in W['kc']])
cellsof = [(c, t) for t, p in enumerate(W['pn']) for c in p['cells']]
add('pn', [(c, cen['AL'], 70, 450) for c, t in cellsof])
add('mbon', [(b, cen['gL'], 110, 700) for b in W['mbon']])
add('apl', [(b, cen['CA'], 110, 600) for b, t in info.items() if t == 'APL'])
dan = [b for b, t in info.items() if re.match(r'PPL1|PAM', t)]
add('dan', [(b, cen['gL'], 200, 2500) for b in dan])
pts = np.array([n[0] for _, _, s, _ in groups for x in s for n in (x[1], x[2])]); lo, hi = pts.min(0), pts.max(0); k = 65535 / (hi - lo).max()
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
D = dict(lo=lo.tolist(), unit=1 / k, voxel_nm=8, cells=dict(pn=[t for c, t in cellsof]), groups={}, rois={})
for name, n, segs, som in groups:
    # 10 uint16 per segment: a.xyz, b.xyz, neuron, radius, path position at a, at b
    a = np.zeros((len(segs), 10), np.uint16)
    for i, (g, p, q, top) in enumerate(segs):
        a[i, :3] = (p[0] - lo) * k; a[i, 3:6] = (q[0] - lo) * k; a[i, 6] = g; a[i, 7] = min(65535, (p[1] + q[1]) / 2 * k); a[i, 8] = p[2] / top * 65535; a[i, 9] = q[2] / top * 65535
    D['groups'][name] = dict(n=n, seg=b64(a), soma=b64(np.array([[g, *((s - lo) * k).clip(0, 65535), min(r, 700) * k] for g, s, r in som], np.float32).reshape(-1, 5)))
for n, (v, f) in rois.items():
    c = 200; key = np.floor(v / c).astype(int); u, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv)
    nv = np.stack([np.bincount(inv, v[:, i]) / cnt for i in range(3)], 1); nf = inv[f]; nf = nf[(nf[:, 0] != nf[:, 1]) & (nf[:, 1] != nf[:, 2]) & (nf[:, 0] != nf[:, 2])]; nf = np.unique(nf, axis=0)
    D['rois'][n] = dict(v=b64(((nv - lo) * k).astype(np.float32)), f=b64(nf.astype(np.uint16))); print(n, len(nv), len(nf))
s = 'const BRAINDATA=' + json.dumps(D, separators=(',', ':')) + ';\n'
open(H + '/../brain-data.js', 'w').write(s); print('MB', len(s) / 1e6, 'extent', (hi - lo).tolist())
