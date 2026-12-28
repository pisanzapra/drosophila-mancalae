"""Compare the drawn neurons with the original hemibrain skeletons: python3 check.py <swc dir>"""
import base64, json, multiprocessing as mp, os, re, sys
import numpy as np
from scipy.spatial import cKDTree
H = os.path.dirname(os.path.abspath(__file__)); D = json.loads(open(H + '/../brain-data.js').read()[len('const BRAINDATA='):-2]); W = json.load(open(H + '/wiring.json'))
lo, u = np.array(D['lo']), D['unit']; ids = dict(kc=W['kc'], pn=[c for p in W['pn'] for c in p['cells']], mbon=W['mbon'])
def one(a):
    name, g = a; s = SEG[name]; s = s[s[:, 6] == g].astype(float); A, B = s[:, :3] * u + lo, s[:, 3:6] * u + lo
    t = np.loadtxt(f'{sys.argv[1]}/{ids[name][g]}.swc', comments='#'); ix = {int(i): k for k, i in enumerate(t[:, 0])}; P = t[:, 2:5]
    e = np.array([(k, ix[int(p)]) for k, p in enumerate(t[:, 6]) if int(p) in ix]); full = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1).sum(); drawn = np.linalg.norm(A - B, axis=1).sum()
    q = np.concatenate([A + (B - A) * f for f in np.linspace(0, 1, 9)]); d = cKDTree(np.concatenate([P[e[:, 0]] + (P[e[:, 1]] - P[e[:, 0]]) * f for f in np.linspace(0, 1, 5)])).query(q)[0]
    return full, drawn, np.percentile(d, 99) * .008, d.max() * .008
SEG = {n: np.frombuffer(base64.b64decode(D['groups'][n]['seg']), np.uint16).reshape(-1, 10) for n in ids}
if __name__ == '__main__':
    with mp.Pool(8) as p:
        for n in ids:
            step = 8 if n == 'kc' else 2; r = np.array(p.map(one, [(n, g) for g in range(0, len(ids[n]), step)]))
            print(n, 'checked', len(r), 'cable kept %.0f%%' % (100 * r[:, 1].sum() / r[:, 0].sum()), 'offset from original: 99%% within %.2f um, worst %.2f um' % (np.median(r[:, 2]), r[:, 3].max()))
    c = {}
    for n in ['CA', 'aL', 'bL', 'gL', 'AL']: c[n] = (np.frombuffer(base64.b64decode(D['rois'][n]['v']), np.float32).reshape(-1, 3) * u + lo).mean(0).astype(int)
    print({k: v.tolist() for k, v in c.items()})
    print('calyx behind lobes', c['CA'][1] < c['gL'][1], '| vertical lobe above medial lobe', c['aL'][2] < c['bL'][2], '| antennal lobe below', c['AL'][2] > c['CA'][2], '| medial lobe points to the midline (larger x, right hemisphere)', c['bL'][0] > c['CA'][0])
