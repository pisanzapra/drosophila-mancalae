"""Simplify Male CNS skeletons and region outlines -> ../brain-data.js
usage: python3 geometry.py <swc dir> <region ngmesh dir> <brain shell ngmesh>
Page axes: x = towards the fly's left, y = up, z = out of the face, so a front view is not mirrored."""
import base64, glob, json, multiprocessing, os, struct, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); SW, RO, SH = sys.argv[1:4]; FLIP = np.array([1, -1, -1.]); NECK = 52000
W = json.load(open(H + '/wiring.json')); C = json.load(open(H + '/cells.json'))
def ngmesh(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[:4])[0]
    return np.frombuffer(b, '<f4', n * 3, 4).reshape(-1, 3).astype(float) / 8, np.frombuffer(b, '<u4', -1, 4 + 12 * n).reshape(-1, 3).astype(int)
def low(v, f, c):
    u, i = np.unique(np.floor(v / c).astype(int), axis=0, return_inverse=True); i = i.ravel(); n = np.bincount(i)
    t = i[f]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return np.stack([np.bincount(i, v[:, a]) / n for a in range(3)], 1), np.unique(t, axis=0)
def load(b):
    a = np.loadtxt(f'{SW}/{b}.swc', comments='#', ndmin=2); a = a[a[:, 4] < NECK]; return a[:, 0].astype(int), a[:, 2:5], a[:, 5], a[:, 6].astype(int)
def strips(b, start, tol, twig):
    ids, P, R, par = load(b); ix = {i: k for k, i in enumerate(ids)}; n = len(ids)
    if n < 2: return [], None, 0, 0, 0
    adj = [[] for _ in range(n)]; full = 0
    for k, p in enumerate(par):
        if p in ix: adj[k].append(ix[p]); adj[ix[p]].append(k); full += np.linalg.norm(P[k] - P[ix[p]])
    seen = np.zeros(n, bool); segs = []; L = np.zeros(n)
    # every connected piece is walked outwards from its node nearest to the signal's starting place
    for r in np.argsort(((P - start) ** 2).sum(1)):
        if seen[r]: continue
        order, up = [r], {r: -1}; seen[r] = True
        for k in order:
            for j in adj[k]:
                if not seen[j]: seen[j] = True; up[j] = k; L[j] = L[k] + np.linalg.norm(P[j] - P[k]); order.append(j)
        far = L.copy(); kids = {k: [] for k in order}
        for k in reversed(order):
            if up[k] >= 0: far[up[k]] = max(far[up[k]], far[k]); kids[up[k]].append(k)
        if far[r] < 600: continue
        stack = [(None, r)]
        while stack:
            pre, k = stack.pop(); path = [k] if pre is None else [pre, k]
            while kids[k]:
                c = sorted(kids[k], key=lambda j: -far[j])
                for j in c[1:]:
                    if far[j] - L[k] > twig: stack.append((k, j))
                k = c[0]; path.append(k)
            if len(path) > 1: segs.append(path)
    out = []; kept = 0
    for path in segs:
        q = P[path]; keep = {0, len(path) - 1}; st = [(0, len(path) - 1)]
        while st:
            a, c = st.pop()
            if c - a < 2: continue
            d = q[c] - q[a]; m = q[a + 1:c] - q[a]; t = np.clip(m @ d / (d @ d + 1e-9), 0, 1); e = np.linalg.norm(m - t[:, None] * d, axis=1); i = e.argmax()
            if e[i] > tol: keep.add(a + 1 + i); st += [(a, a + 1 + i), (a + 1 + i, c)]
        o = sorted(keep); kept += sum(np.linalg.norm(q[i] - q[j]) for i, j in zip(o, o[1:])); out.append([(P[path[i]], R[path[i]], L[path[i]]) for i in o])
    return out, P[R.argmax()], R.max(), full, kept
if __name__ == '__main__':
    roi = {}
    for f in sorted(glob.glob(RO + '/*.ngmesh')): roi[os.path.basename(f)[:-7]] = ngmesh(f)
    cen = {n: v.mean(0) for n, (v, f) in roi.items()}; mid = np.mean([cen['CA(L)'], cen['CA(R)']], 0)
    side = lambda t: 'R' if t.endswith('R') else 'L'
    pool = multiprocessing.get_context('fork').Pool(6); groups = []
    def add(name, items, somar):
        ok = [os.path.exists(f'{SW}/{i[0]}.swc') for i in items]
        if not all(ok): print('MISSING', name, ok.count(False))
        segs, som, F, K = [], [], 0, 0
        for g, (o, s, r, full, kept) in zip([g for g, y in enumerate(ok) if y], pool.starmap(strips, [i for i, y in zip(items, ok) if y], 8)):
            top = max((n[2] for l in o for n in l), default=1); F += full; K += kept
            for l in o: segs += [(g, l[i], l[i + 1], top) for i in range(len(l) - 1)]
            if s is not None and r > somar: som.append((g, s, r))
        groups.append((name, len(items), segs, som)); print(name, len(items), 'segments', len(segs), 'somata', len(som), 'cable kept %.0f%%' % (100 * K / max(F, 1)), flush=True)
    add('kc', [(b, cen[f'CA({side(t)})'], 170, 700) for b, t in zip(W['kc'], W['kcType'])], 180)
    cells = [(c, t) for t, p in enumerate(W['pn']) for c in p['cells']]
    near = lambda b, a: min((cen[a + '(L)'], cen[a + '(R)']), key=lambda c: ((load(b)[1] - c) ** 2).sum(1).min())
    add('pn', [(c, near(c, 'AL'), 130, 900) for c, t in cells], 180)
    add('mbon', [(b, cen[f'gL({side(t)})'], 150, 1000) for b, t in zip(W['mbon'], W['mbonType'])], 180)
    add('next', [(b, cen[f'gL({side(t)})'], 180, 2200) for b, t in zip(W['next'], W['nextType'])], 180)
    add('dn', [(b, mid, 180, 2200) for b in W['dn']], 180)
    add('apl', [(b, near(b, 'CA'), 160, 1500) for b in C['apl']], 180)
    add('dan', [(b, near(b, 'gL'), 250, 3500) for b in C['dan']], 180)
    add('bg', [(b, mid, 260, 3500) for b in C['bg']], 180)
    v, f = low(*ngmesh(SH), 1100); print('shell', len(v), len(f)); assert len(v) < 65536
    pts = np.concatenate([np.array([n[0] for _, _, s, _ in groups for x in s for n in (x[1], x[2])]), v]) * FLIP; lo, hi = pts.min(0), pts.max(0); k = 65535 / (hi - lo).max()
    b64 = lambda a: base64.b64encode(a.tobytes()).decode(); q = lambda p: (np.asarray(p) * FLIP - lo) * k
    D = dict(lo=lo.tolist(), flip=FLIP.tolist(), unit=1 / k, voxel_nm=8, cells=dict(pn=[t for c, t in cells]), groups={}, rois={})
    for name, n, segs, som in groups:
        # 10 uint16 per segment: a.xyz, b.xyz, neuron, radius, path position at a, at b
        a = np.zeros((len(segs), 10), np.uint16)
        a[:, :3] = q([s[1][0] for s in segs]).clip(0, 65535); a[:, 3:6] = q([s[2][0] for s in segs]).clip(0, 65535); a[:, 6] = [s[0] for s in segs]
        a[:, 7] = [min(65535, (s[1][1] + s[2][1]) / 2 * k) for s in segs]; a[:, 8] = [s[1][2] / s[3] * 65535 for s in segs]; a[:, 9] = [s[2][2] / s[3] * 65535 for s in segs]
        D['groups'][name] = dict(n=n, seg=b64(a), soma=b64(np.array([[g, *q(s).clip(0, 65535), min(r, 700) * k] for g, s, r in som], np.float32).reshape(-1, 5)))
    D['rois']['shell'] = dict(v=b64(q(v).astype(np.float32)), f=b64(f.astype(np.uint16)))
    for n in [a + s for a in ['CA', 'PED', 'aL', "a'L", 'bL', "b'L", 'gL', 'AL'] for s in ('(L)', '(R)')]:
        if n not in roi: print('no region', n); continue
        v, f = low(*roi[n], 260); D['rois'][n] = dict(v=b64(q(v).astype(np.float32)), f=b64(f.astype(np.uint16)))
    s = 'const BRAINDATA=' + json.dumps(D, separators=(',', ':')) + ';\n'
    open(H + '/../brain-data.js', 'w').write(s); print('MB', len(s) / 1e6, 'segments', sum(len(g[2]) for g in groups), 'extent um', ((hi - lo) * .008).round().tolist())
