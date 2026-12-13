# The F1 car's own sound (Martin, 13 Dec 2026): two YouTube clips he picked for the BMW Sauber F1.08,
#   "F1 2008 BMW-Sauber F1.08 Onboard Engine Sounds" (youtube.com/watch?v=sFLmImM7pEA, 5 min 24 s on board) and
#   "Robert Kubica Reunited With BMW Sauber F1.08" (youtube.com/shorts/wUC1E6s0UUo, 15 s),
# fetched with yt-dlp on his PC (Downloads/tallinn-racing-audio/f108-a.opus, f108-b.opus).
# The recorded-engine pipeline (engine.py) tracks pitch below 2 kHz for road engines idling at 850 rpm; a 2.4 V8 that
# runs from 4 000 to 19 000 rpm has its strongest line at twice the crank's speed (one bank of the flat-plane V8: 130 to
# 630 Hz), so this has its own tracker (the harmonic comb with the most energy, 240 .. 700 Hz: outside that it locked onto other orders) and then cuts the clips the same way: pitch-flattened seamless loops (lib.warp) on a
# grid of pitches, an on-throttle set (revs steady or rising) and an off-throttle set (revs falling), the lowest steady
# stretch as the idle. Writes scripts/audio/masters/engine-f108.wav + masters/engines.json (`clip`: the car always plays
# this recording, like the Batmobile; pack.py carries the flag) and public/audio/engine-f108.mp3 + audio.json.
#   python3 scripts/audio/f108-clip.py <f108-a.(opus|wav)> [<f108-b>]
import sys, os, json
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import median_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import SR, XFADE, PUB, load, warp, rms, write_sprite, jload
HERE = os.path.dirname(os.path.abspath(__file__)); MASTERS = os.path.join(HERE, 'masters')
LO, HI, HOP, N = 240, 700, int(0.01 * SR), 4096

def track(x):
    """per-sample firing frequency, a confidence and a label (1 revs steady / rising and loud, 2 falling, 0 neither)"""
    cands = np.arange(LO, HI, 1.0); win = np.hanning(N); bins = lambda f: np.round(f * N / SR).astype(int)
    F, C, E = [], [], []
    for s in range(0, len(x) - N, HOP):
        m = np.abs(np.fft.rfft(x[s:s + N] * win)); m = np.log1p(m / (np.median(m[:bins(np.array([6000]))[0]]) + 1e-9))
        sc = sum((m[bins(cands * k)] - 0.7 * m[bins(cands * (k - 0.5))]) / k ** 0.4 for k in (1, 2, 3, 4))
        i = int(sc.argmax()); F.append(cands[i]); C.append(sc[i]); E.append(rms(x[s:s + N]))
    F, C, E = np.array(F), np.array(C), np.array(E)
    Fm = median_filter(F, 9); ok = (np.abs(F - Fm) / Fm < 0.06) & (C > np.percentile(C, 12)); ok = median_filter(ok.astype(np.uint8), 7) > 0
    d = np.gradient(np.log(Fm), HOP / SR)  # octaves-ish a second (natural log)
    d = np.convolve(d, np.ones(15) / 15, 'same'); lab = np.where(d < -0.2, 2, np.where(d > -0.05, 1, 0))
    ts = np.arange(len(x)) / SR; tf = (np.arange(len(F)) * HOP + N / 2) / SR
    return dict(f=np.interp(ts, tf, Fm), ok=np.interp(ts, tf, ok.astype(float)) > 0.5, lab=np.interp(ts, tf, lab).round().astype(int))

def longest(mask, minlen):
    idx = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(np.int8), [0]]))); best = None
    for a, b in zip(idx[::2], idx[1::2]):
        if b - a >= minlen and (best is None or b - a > best[1] - best[0]): best = (a, b)
    return best

recs = [load(p) for p in sys.argv[1:]]
As = [(x, track(x)) for x in recs]
allf = np.concatenate([A['f'][A['ok']] for x, A in As]); f0, f1 = np.percentile(allf, 3), np.percentile(allf, 98)
print(f'firing frequency {f0:.0f} .. {f1:.0f} Hz = {f0 * 30:.0f} .. {f1 * 30:.0f} rpm, {sum(A["ok"].mean() * len(x) for x, A in As) / SR:.0f} s tracked')
loops = []
def cut(kind, fT, tols=(1.06, 1.12), minlen=0.22):
    # the steadiest stretch first; at the top of the revs and on the way down (an F1 car changes down in a tenth of a second)
    # there are only short, gliding ones: wider and shorter windows, warped flat
    cand = None
    for tol, ml in [(t, minlen) for t in tols] + [(1.2, 0.14), (1.3, 0.09)]:
        for x, A in As:
            m = A['ok'] & (A['f'] >= fT / tol) & (A['f'] <= fT * tol)
            if kind != 'idle': m &= A['lab'] == (1 if kind == 'on' else 2)
            w = longest(m, int(SR * ml))
            if w and (not cand or w[1] - w[0] > cand[2][1] - cand[2][0]): cand = (x, A, w)
        if cand: break
    if not cand: return False
    x, A, (a, b) = cand; b = min(b, a + int(1.6 * SR))
    cyc = np.sum(A['f'][a:b]) / SR; nc = int(cyc * 0.8)
    if nc < 24: return False
    y, fo = warp(x[a:b], A['f'][a:b], fT, nc)
    if y is None: return False
    X = int(XFADE * SR); y = y / rms(y[:-X]) * 0.16
    loops.append(dict(kind=kind, f=round(float(fo), 3), y=y)); return True
assert cut('idle', f0 * 1.05, (1.1, 1.2)), 'no idle'
grid, g = [], f0 * 1.05 * 1.16
while g < f1 * 1.01: grid.append(g); g *= 1.16
for kind in ('on', 'off'):
    for fT in grid: cut(kind, fT)
print([(l['kind'], round(l['f'])) for l in loops])
assert sum(l['kind'] == 'on' for l in loops) >= 4 and any(l['kind'] == 'off' for l in loops)

X = int(XFADE * SR); buf, meta, pos = [], [], 0
for l in loops: buf.append(l['y']); meta.append(dict(kind=l['kind'], f=l['f'], s=pos, n=len(l['y']), x=X)); pos += len(l['y'])
out = np.concatenate(buf); out = out / max(1, np.abs(out).max() / 0.98)
wavfile.write(os.path.join(MASTERS, 'engine-f108.wav'), SR, (out * 32767).astype(np.int16))
fs = [l['f'] for l in loops]
doc = jload(os.path.join(MASTERS, 'engines.json'))
doc['engines']['f108'] = dict(sr=SR, fIdle=min(fs), fTop=max(fs), clip=True, loops=meta, sources=['youtube:sFLmImM7pEA', 'youtube:wUC1E6s0UUo'])
json.dump(doc, open(os.path.join(MASTERS, 'engines.json'), 'w'), indent=1)
# the game's files, as pack.py writes them
idx = write_sprite('engine-f108', [(f"{l['kind']}{i}", l['y'], dict(kind=l['kind'], f=l['f'], x=X)) for i, l in enumerate(loops)], 112)
P = os.path.join(PUB, 'audio.json'); d = json.load(open(P))
d['engines']['f108'] = dict(file='engine-f108.mp3', sr=SR, fIdle=min(fs), fTop=max(fs), loops=[dict(v, key=k) for k, v in idx.items()], clip=True)
json.dump(d, open(P, 'w'), separators=(',', ':'))
print('loops', len(loops), 'mp3', os.path.getsize(os.path.join(PUB, 'engine-f108.mp3')) // 1024, 'KB')
