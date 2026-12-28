"""Add a low-detail outline of every scanned brain region to ../brain-data.js: python3 hull.py <roi obj dir>"""
import base64, glob, json, multiprocessing as mp, os, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)) + '/../brain-data.js'; C = 720
def low(f):
    V, F = [], []
    for l in open(f):
        if l[:2] == 'v ': V.append(l.split()[1:4])
        elif l[:2] == 'f ': F.append([int(x.split('/')[0]) - 1 for x in l.split()[1:4]])
    v = np.array(V, float) / 8; f = np.array(F); u, i = np.unique(np.floor(v / C).astype(int), axis=0, return_inverse=True); i = i.ravel(); n = np.bincount(i)
    w = np.stack([np.bincount(i, v[:, k]) / n for k in range(3)], 1); t = i[f]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return w, np.unique(t, axis=0)
if __name__ == '__main__':
    with mp.Pool(8) as p: R = p.map(low, sorted(glob.glob(sys.argv[1] + '/*.obj')), 1)
    D = json.loads(open(H).read()[len('const BRAINDATA='):-2]); V, T, o = [], [], 0
    for v, t in R: V.append(v); T.append(t + o); o += len(v)
    V, T = np.concatenate(V), np.concatenate(T); assert o < 65536, o
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    D['rois']['brain'] = dict(v=b(((V - np.array(D['lo'])) / D['unit']).astype(np.float32)), f=b(T.astype(np.uint16)))
    open(H, 'w').write('const BRAINDATA=' + json.dumps(D, separators=(',', ':')) + ';\n'); print('regions', len(R), 'points', o, 'faces', len(T))
