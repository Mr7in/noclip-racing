# The F1 car's own sound, second pass (Martin, 13 Dec 2026, after driving the first: "it is like one loop"; he sent two
# more clips: one with the idle and the revving, one on board at speed for the gear changes).
#   c  "BMW Sauber F1.07, F1.08, F1.09 on Race Track"  youtube.com/watch?v=S7a6ymTlGsk   the real cars: idling in the pit
#      lane (4 000 rpm), blips, pulling away, passing
#   d  "F1 2008 BMW Sauber F1.08 V8 OnBoard"           youtube.com/watch?v=-AXrOyGEsxE   on board, 9 000 to 19 000 rpm
#   a, b  the first two (sFLmImM7pEA on board, wUC1E6s0UUo): only where c and d have nothing at a pitch
# fetched with yt-dlp on his PC (Downloads/tallinn-racing-audio/f108-a..d.opus).
#
# What was wrong with the first pass: its tracker only looked from 240 to 700 Hz, so the idle loop was an 8 000 rpm
# stretch, and the game spread the loops over 850 .. 18 500 rpm on its power curve for road engines: through a whole gear the
# pitch moved by a seventh of what it does on the clips.
#
# Now every loop carries its true pitch F, the line at twice the crank's speed (one bank of the flat-plane V8):
# F = rpm / 30, 133 Hz at the 4 000 rpm idle, 633 Hz at 19 000. The tracker scores each F from 110 to 680 Hz by the lines at F,
# 2 F and 3 F and follows it through the clip (a Viterbi pass: the pitch moves smoothly, a gear change is a jump that
# costs). Loops are cut pitch-flattened (lib.warp) on a grid 9 % apart: on throttle (revs steady or rising), off throttle
# (falling), the pit-lane idle. Clip d is used wherever it reaches so the driving range comes from one microphone; c gives
# the idle and the low revs. audio.json gets `perRpm` (Hz per rpm): the game then pitches this car by its real revs.
# Writes scripts/audio/masters/engine-f108.wav + masters/engines.json (`clip`: the car always plays this recording;
# pack.py carries `clip` and `perRpm`) and public/audio/engine-f108.mp3 + audio.json.
#   python3 scripts/audio/f108-clip.py c.wav d.wav [a.wav b.wav]     (the order matters: c, d, then the fallbacks)
import sys, os, json
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import median_filter, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import SR, XFADE, PUB, load, warp, rms, write_sprite, jload
HERE = os.path.dirname(os.path.abspath(__file__)); MASTERS = os.path.join(HERE, 'masters')
LO, HI, HOP, N = 110, 680, int(0.01 * SR), 4096
IDLE_HZ, PER_RPM = 133.3, 1 / 30

def track(x, lo=LO, hi=HI):
    """per-sample F (twice crank speed), whether it is trusted, and a label (1 revs steady / rising, 2 falling, 0 neither)"""
    cands = np.arange(lo, hi, 1.0); win = np.hanning(N); nb = N // 2 + 1
    bins = lambda f: np.clip(np.round(f * N / SR).astype(int), 1, nb - 2)
    S = []
    for s in range(0, len(x) - N, HOP):
        m = np.abs(np.fft.rfft(x[s:s + N] * win)); m = np.log1p(m / (np.median(m[:bins(np.array([4000.]))[0]]) + 1e-9))
        m = np.maximum(m, np.maximum(np.roll(m, 1), np.roll(m, -1)))  # a line may sit between two bins
        S.append(m[bins(cands)] + 0.8 * m[bins(cands * 2)] + 0.6 * m[bins(cands * 3)])
    S = np.array(S, np.float32); T, C = S.shape
    # Viterbi: stay within +-K candidates a frame nearly for free, any jump costs JUMP (a gear change, a cut in the film)
    K, JUMP = 14, 3.0; D = np.zeros((T, C), np.float32); B = np.zeros((T, C), np.int32); D[0] = S[0]; ar = np.arange(C)
    for t in range(1, T):
        prev = D[t - 1]; best = np.full(C, -1e9, np.float32); arg = np.zeros(C, np.int32)
        for d in range(-K, K + 1):
            sh = np.full(C, -1e9, np.float32)
            if d > 0: sh[d:] = prev[:C - d]
            elif d < 0: sh[:d] = prev[-d:]
            else: sh[:] = prev
            sh -= 0.02 * abs(d); up = sh > best; best[up] = sh[up]; arg[up] = (ar - d)[up]
        j = int(prev.argmax()); up = (prev[j] - JUMP) > best; best[up] = prev[j] - JUMP; arg[up] = j
        D[t] = best + S[t]; B[t] = arg
    path = np.zeros(T, np.int32); path[-1] = int(D[-1].argmax())
    for t in range(T - 1, 0, -1): path[t - 1] = B[t, path[t]]
    F = cands[path].astype(float); conf = S[np.arange(T), path]
    Fm = median_filter(F, 5)
    ok = (np.abs(F - Fm) / Fm < 0.03) & (conf > np.percentile(conf, 20)); ok = median_filter(ok.astype(np.uint8), 7) > 0
    d = uniform_filter1d(np.gradient(np.log(Fm), HOP / SR), 15)
    lab = np.where(d < -0.2, 2, np.where(d > -0.05, 1, 0))
    ts = np.arange(len(x)) / SR; tf = (np.arange(T) * HOP + N / 2) / SR
    return dict(f=np.interp(ts, tf, Fm), ok=np.interp(ts, tf, ok.astype(float)) > 0.5, lab=np.interp(ts, tf, lab).round().astype(int))

def longest(mask, minlen):
    idx = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(np.int8), [0]]))); best = None
    for a, b in zip(idx[::2], idx[1::2]):
        if b - a >= minlen and (best is None or b - a > best[1] - best[0]): best = (a, b)
    return best

if __name__ == '__main__':
    names = [os.path.basename(p)[:-4] for p in sys.argv[1:]]
    recs = [load(p) for p in sys.argv[1:]]
    As = [(x, track(x)) for x in recs]
    for n, (x, A) in zip(names, As):
        f = A['f'][A['ok']]; print(f'{n}: {len(x) / SR:.0f} s, tracked {A["ok"].mean() * 100:.0f} %, F {np.percentile(f, 2):.0f} .. {np.percentile(f, 98):.0f} Hz = {np.percentile(f, 2) * 30:.0f} .. {np.percentile(f, 98) * 30:.0f} rpm')

    loops = []
    def cut(kind, fT, order, tols=(1.05, 1.1), minlen=0.25, src_first=False):
        """the longest steady stretch at fT, from the first recording in `order` that has one. src_first: a short gliding
        stretch from an earlier recording wins over a long one from a later (off throttle: on board first; the trackside
        film's falling pitch is mostly a car passing flat out, not one slowing)"""
        tiers = [(t, minlen) for t in tols] + [(1.16, 0.14), (1.25, 0.09)]
        for tol, ml, i in ([(t, m, i) for i in order for t, m in tiers] if src_first else [(t, m, i) for t, m in tiers for i in order]):
            if True:
                x, A = As[i]
                m = A['ok'] & (A['f'] >= fT / tol) & (A['f'] <= fT * tol)
                if kind != 'idle': m &= A['lab'] == (1 if kind == 'on' else 2)
                w = longest(m, int(SR * ml))
                if not w: continue
                a, b = w; b = min(b, a + int(1.4 * SR))
                nc = int(np.sum(A['f'][a:b]) / SR * 0.8)
                if nc < 20: continue
                y, fo = warp(x[a:b], A['f'][a:b], fT, nc)
                if y is None: continue
                # an octave too high? then the line at half the label is the stronger one: not this stretch
                sp = np.abs(np.fft.rfft(y * np.hanning(len(y)), 131072)); ff = np.fft.rfftfreq(131072, 1 / SR)
                pk = lambda F: sp[(ff > F * 0.97) & (ff < F * 1.03)].max()
                if pk(fo / 2) > pk(fo) or pk(fo / 3) > pk(fo): continue
                X = int(XFADE * SR); y = y / rms(y[:-X]) * 0.16
                loops.append(dict(kind=kind, f=round(float(fo), 3), y=y, src=names[i], at=round(a / SR, 2))); return True
        return False
    n = len(As); LOW = list(range(n)); DRIVE = ([1, 0] if n > 1 else [0]) + list(range(2, n))
    assert cut('idle', IDLE_HZ, [0], (1.04, 1.08), 0.8), 'no idle'
    grid, g = [], IDLE_HZ * 1.09
    while g < 640: grid.append(g); g *= 1.09
    for fT in grid: cut('on', fT, LOW if fT < 210 else DRIVE)
    # Off the throttle (third pass, Martin: "a strange sound as if wind blew into the microphone" on every lift): the
    # stretches where the revs fall are braking zones, and on the real on-board film those are full of wind and tyre noise.
    # So the off-throttle set is the on-throttle set itself, duller and quieter (the same engine with the throttles shut:
    # the pitch stays, the intake's roar goes): each loop tiled, low-passed at 2.6 kHz and cut again, seam and tail kept.
    from scipy.signal import butter, sosfiltfilt
    sos = butter(2, 2600, 'low', fs=SR, output='sos'); X = int(XFADE * SR)
    for l in [l for l in loops if l['kind'] == 'on']:
        core = l['y'][:-X]; f3 = sosfiltfilt(sos, np.tile(core, 3)); y = f3[len(core):2 * len(core) + X] * 0.8
        loops.append(dict(kind='off', f=l['f'], y=y, src=l['src'] + ' (on, muffled)', at=l['at']))
    for l in loops: print(f"  {l['kind']:4} {l['f']:6.1f} Hz {l['f'] * 30:6.0f} rpm  {len(l['y']) / SR:.2f} s  from {l['src']} at {l['at']} s")
    assert sum(l['kind'] == 'on' for l in loops) >= 10 and sum(l['kind'] == 'off' for l in loops) >= 3

    X = int(XFADE * SR); buf, meta, pos = [], [], 0
    for l in loops: buf.append(l['y']); meta.append(dict(kind=l['kind'], f=l['f'], s=pos, n=len(l['y']), x=X)); pos += len(l['y'])
    out = np.concatenate(buf); out = out / max(1, np.abs(out).max() / 0.98)
    wavfile.write(os.path.join(MASTERS, 'engine-f108.wav'), SR, (out * 32767).astype(np.int16))
    fs = [l['f'] for l in loops]
    doc = jload(os.path.join(MASTERS, 'engines.json'))
    doc['engines']['f108'] = dict(sr=SR, fIdle=min(fs), fTop=max(fs), clip=True, perRpm=round(PER_RPM, 6), loops=meta,
                                  sources=['youtube:S7a6ymTlGsk', 'youtube:-AXrOyGEsxE', 'youtube:sFLmImM7pEA', 'youtube:wUC1E6s0UUo'])
    json.dump(doc, open(os.path.join(MASTERS, 'engines.json'), 'w'), indent=1)
    idx = write_sprite('engine-f108', [(f"{l['kind']}{i}", l['y'], dict(kind=l['kind'], f=l['f'], x=X)) for i, l in enumerate(loops)], 112)
    P = os.path.join(PUB, 'audio.json'); d = json.load(open(P))
    d['engines']['f108'] = dict(file='engine-f108.mp3', sr=SR, fIdle=min(fs), fTop=max(fs), loops=[dict(v, key=k) for k, v in idx.items()], clip=True, perRpm=round(PER_RPM, 6))
    json.dump(d, open(P, 'w'), separators=(',', ':'))
    print('loops', len(loops), 'mp3', os.path.getsize(os.path.join(PUB, 'engine-f108.mp3')) // 1024, 'KB')
