# prep.py: the raw models -> outer shells in metres (x ahead, y up, z to the right) and their baked, repainted views. See build.sh.
import sys, os, json, numpy as np
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
from common import *
OUT = sys.argv[1]; RAW = sys.argv[2]
def canon(P, k, y0): P = P * k; Q = np.stack([P[..., 2], P[..., 1] - y0, -P[..., 0]], -1); c = (Q.reshape(-1, 3).min(0) + Q.reshape(-1, 3).max(0)) / 2; Q[..., 0] -= c[0]; Q[..., 2] -= c[2]; return Q.astype('f4')
def seen(P, k, n=40, need=2):  # triangles that show from outside
    C = np.zeros((len(P), 3, 3), 'f4'); cnt = np.zeros(len(P), int); ga = np.pi * (3 - 5 ** .5)
    D = [(np.cos(ga * i) * (1 - (y := -.25 + 1.24 * i / n) ** 2) ** .5, y, np.sin(ga * i) * (1 - y ** 2) ** .5) for i in range(n)] + [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, .999, .04)]
    for d in D:
        d = np.array(d); r = np.cross((0., 1, 0), d * 1.); r = r / np.linalg.norm(r); u = np.cross(d, r); t = view(P, C, np.arange(len(P), dtype='i4'), r, u, k)[3]; cnt += np.bincount(t[t >= 0], minlength=len(P))
    return cnt >= need
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f, k, y0 in (('trollino12', 1, -.044), ('rabe523', 2.9 / 1.51, -1.166 * 2.9 / 1.51), ('irizar-i6', .01, -.01526)):  # the scale: the vehicle's real width
        P, C, M, N, A, G, _ = load(f'{RAW}/{f}.glb'); Q = canon(P, k, y0); s = seen(Q, 60 if f != 'rabe523' else 24); np.savez(f'{OUT}/{f}.npz', P=Q[s], C=C[s], M=M[s], N=np.array(N)); Q[s].reshape(-1, 3).astype('f4').tofile(f'{OUT}/{f}.f32'); print(f, len(Q), s.sum())
