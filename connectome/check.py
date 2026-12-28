"""Compare the drawn neurons with the original Male CNS skeletons: python3 check.py <swc dir>"""
import base64, json, multiprocessing as mp, os, re, sys
import numpy as np
from scipy.spatial import cKDTree
H = os.path.dirname(os.path.abspath(__file__)); D = json.loads(open(H + '/../brain-data.js').read()[len('const BRAINDATA='):-2]); W = json.load(open(H + '/wiring.json')); C = json.load(open(H + '/cells.json')); FL = np.array(D['flip'])
lo, u = np.array(D['lo']), D['unit']; ids = dict(kc=W['kc'], pn=[c for p in W['pn'] for c in p['cells']], mbon=W['mbon'], next=W['next'], dn=W['dn'], bg=C['bg'])
def one(a):
    name, g = a; s = SEG[name]; s = s[s[:, 6] == g].astype(float)
    if not len(s): return 0, 0, 0, 0
    A, B = (s[:, :3] * u + lo) * FL, (s[:, 3:6] * u + lo) * FL
    t = np.loadtxt(f'{sys.argv[1]}/{ids[name][g]}.swc', comments='#', ndmin=2); t = t[t[:, 4] < 52000]; ix = {int(i): k for k, i in enumerate(t[:, 0])}; P = t[:, 2:5]
    e = np.array([(k, ix[int(p)]) for k, p in enumerate(t[:, 6]) if int(p) in ix]); full = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1).sum(); drawn = np.linalg.norm(A - B, axis=1).sum()
    q = np.concatenate([A + (B - A) * f for f in np.linspace(0, 1, 9)]); d = cKDTree(np.concatenate([P[e[:, 0]] + (P[e[:, 1]] - P[e[:, 0]]) * f for f in np.linspace(0, 1, 5)])).query(q)[0]
    return full, drawn, np.percentile(d, 99) * .008, d.max() * .008
SEG = {n: np.frombuffer(base64.b64decode(D['groups'][n]['seg']), np.uint16).reshape(-1, 10) for n in ids}
if __name__ == '__main__':
    with mp.Pool(5) as p:
        for n in ids:
            step = dict(kc=16, bg=8, next=4).get(n, 2); r = np.array(p.map(one, [(n, g) for g in range(0, len(ids[n]), step)]))
            print(n, 'checked', len(r), 'cable kept %.0f%%' % (100 * r[:, 1].sum() / r[:, 0].sum()), 'offset from original: 99%% within %.2f um, worst %.2f um' % (np.median(r[:, 2]), r[:, 3].max()))
    c = {n: (np.frombuffer(base64.b64decode(D['rois'][n]['v']), np.float32).reshape(-1, 3) * u + lo).mean(0).astype(int) for n in ['CA(L)', 'CA(R)', 'gL(L)', 'aL(L)', 'bL(L)', 'AL(L)', 'AL(R)']}
    print('page axes: x to the fly\'s left, y up, z out of the face\n', {k: v.tolist() for k, v in c.items()})
    print('left side at larger x', c['CA(L)'][0] > c['CA(R)'][0], '| calyx behind lobes', c['CA(L)'][2] < c['gL(L)'][2], '| vertical lobe above medial', c['aL(L)'][1] > c['bL(L)'][1], '| antennal lobe below calyx', c['AL(L)'][1] < c['CA(L)'][1], '| medial lobe towards the midline', c['bL(L)'][0] < c['aL(L)'][0])
