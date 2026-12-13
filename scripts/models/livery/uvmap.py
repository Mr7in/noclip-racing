# Position / normal maps of a .glb's materials in texture space, for painting a livery from where a texel is on the car.
# python3 uvmap.py car.glb out.npz 'material regex' [size]   -> pos (H,W,3), nrm (H,W,3), tri (H,W) (-1 = no triangle), mat (H,W)
# Raw model coordinates (node transforms baked). KHR_texture_transform scale is applied; texels wrap.
import sys, json, struct, re, numpy as np
def load(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    o = 20 + n; bl = struct.unpack('<I', b[o:o + 4])[0]; return j, b[o + 8:o + 8 + bl]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(j, bin_, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); nc = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride') or dt.itemsize * nc
    if st == dt.itemsize * nc: r = np.frombuffer(bin_, dt, a['count'] * nc, off).reshape(a['count'], nc)
    else: r = np.stack([np.frombuffer(bin_, dt, nc, off + k * st) for k in range(a['count'])])
    r = r.astype(np.float64) if dt != np.uint32 and dt != np.uint16 and dt != np.uint8 or a['type'] != 'SCALAR' else r.astype(np.int64)
    if a.get('normalized'): r = r / np.iinfo(dt).max
    return r
def nodemat(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    m = np.eye(4)
    if 'scale' in n: m = np.diag(list(n['scale']) + [1.0]) @ m
    if 'rotation' in n:
        x, y, z, w = n['rotation']; r = np.eye(4)
        r[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
        m = r @ m
    if 'translation' in n: t = np.eye(4); t[:3, 3] = n['translation']; m = t @ m
    return m
def tris(p, rx=None):
    """world-space triangles: list of dict(mat, name, P (n,3,3), N (n,3,3), UV (n,3,2))"""
    j, bin_ = load(p); out = []
    def walk(i, M):
        n = j['nodes'][i]; M = M @ nodemat(n)
        if 'mesh' in n:
            for pr in j['meshes'][n['mesh']]['primitives']:
                mi = pr.get('material'); name = j['materials'][mi].get('name', '') if mi is not None else ''
                if rx and not re.search(rx, name): continue
                P = acc(j, bin_, pr['attributes']['POSITION']); P = (np.c_[P, np.ones(len(P))] @ M.T)[:, :3]
                N = acc(j, bin_, pr['attributes']['NORMAL']) @ np.linalg.inv(M[:3, :3]) if 'NORMAL' in pr['attributes'] else np.zeros_like(P)
                N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
                UV = acc(j, bin_, pr['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in pr['attributes'] else np.zeros((len(P), 2))
                tt = (j['materials'][mi].get('pbrMetallicRoughness', {}).get('baseColorTexture', {}).get('extensions', {}).get('KHR_texture_transform', {})) if mi is not None else {}
                s = tt.get('scale', [1, 1]); o = tt.get('offset', [0, 0]); UV = UV * s + o
                I = acc(j, bin_, pr['indices']).reshape(-1, 3).astype(int) if 'indices' in pr else np.arange(len(P)).reshape(-1, 3)
                out.append(dict(mat=mi, name=name, node=n.get('name', ''), P=P[I], N=N[I], UV=UV[I]))
        for c in n.get('children', []): walk(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return out
def bake(T, S):
    pos = np.zeros((S, S, 3), np.float32); nrm = np.zeros((S, S, 3), np.float32); tri = -np.ones((S, S), np.int32); k = 0
    for g in T:
        for P, N, UV in zip(g['P'], g['N'], g['UV']):
            k += 1; uv = UV * S; uv = uv - np.floor(uv.min(0) / S) * S
            x0, y0 = np.floor(uv.min(0) - 1).astype(int); x1, y1 = np.ceil(uv.max(0) + 1).astype(int)
            if (x1 - x0) * (y1 - y0) > S * S: continue
            xs, ys = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            a, b, c = uv; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(d) < 1e-12: continue
            w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d; w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d; w2 = 1 - w0 - w1
            e = 0.6 / max(np.sqrt(abs(d)), 1e-6) + 1e-4   # about half a texel of bleed over the triangle's edge
            m = (w0 >= -e) & (w1 >= -e) & (w2 >= -e)
            if not m.any(): continue
            inside = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
            yy = (ys[m] - 0.5).astype(int) % S; xx = (xs[m] - 0.5).astype(int) % S
            keep = inside[m] | (tri[yy, xx] < 0)   # bleed never overwrites a texel another triangle owns
            yy, xx = yy[keep], xx[keep]; W = np.stack([w0[m][keep], w1[m][keep], w2[m][keep]], 1)
            pos[yy, xx] = W @ P; nrm[yy, xx] = W @ N; tri[yy, xx] = k - 1
    return pos, nrm, tri
if __name__ == '__main__':
    T = tris(sys.argv[1], sys.argv[3]); S = int(sys.argv[4]) if len(sys.argv) > 4 else 1024
    pos, nrm, tri = bake(T, S); np.savez_compressed(sys.argv[2], pos=pos, nrm=nrm, tri=tri)
    A = np.concatenate([g['P'].reshape(-1, 3) for g in T]); print('tris', sum(len(g['P']) for g in T), 'min', A.min(0).round(3), 'max', A.max(0).round(3), 'texels', int((tri >= 0).sum()))
