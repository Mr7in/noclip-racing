# The concert's files (src/concert.js): Lil Pilla Palla's album "Pillerkaar" on the stage at Lauluväljak.
#   python3 scripts/concert/build.py <folder with the album's mp3s>      (pictures and videos: scripts/concert/originals)
# Writes public/music/lil-pilla-palla-<song>.mp3 (the sender's own stream, cover picture and tags taken out), public/music/art/pillerkaar-N.jpg,
# public/concert/covers.webp (the four covers, 2 x 2), public/concert/screen-N.mp4 (the side screens' clips, no sound) and
# public/concert/show.json: every song's length, tempo, first beat and its bass 20 times a second (what the lights and the car lamps follow).
import sys, os, re, json, base64, subprocess, glob, numpy as np
from PIL import Image
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); PUB = os.path.join(ROOT, 'public')
SONGS = [(1, 'pilla-palla', 'Pilla Palla'), (2, 'kes-aias', 'Kes aias?'), (3, 'tuhi-tunn', 'Tühi tünn'), (4, 'kiik', 'Kiik (feat. Kiigepiiga)'), (5, 'no-cap-loits', 'No Cap Loits'),
         (7, 'libahunt', 'Libahunt'), (8, 'ajumada', 'Ajumäda'), (9, 'ghostitud', 'Ghostitud'), (10, 'cooked', 'Cooked'), (11, 'suukene', 'Suukene')]   # (no. 6 was not in what Martin sent, 23 Dec 2026)
SR, HOP = 11025, 256
def find(n):
    for f in glob.glob(os.path.join(SRC, '*.mp3')):
        if re.search(r'(^|[-_/])%d\._' % n, os.path.basename(f)): return f
    raise SystemExit('no file for song %d' % n)
def pcm(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
def analyse(x):
    n = (len(x) - 1024) // HOP; W = np.hanning(1024); F = np.abs(np.fft.rfft(np.stack([x[i * HOP:i * HOP + 1024] * W for i in range(n)]), axis=1))
    fr = SR / HOP; bass = F[:, 2:15].sum(1)                                   # about 20..160 Hz
    flux = np.maximum(0, np.diff(np.log1p(F[:, :200] * 50), axis=0)).sum(1); flux -= flux.mean()
    # tempo: the lag of the flux's autocorrelation between 75 and 170 beats a minute, the nearest to a hip hop pace when two fit
    ac = np.correlate(flux, flux, 'full')[len(flux) - 1:]; lo, hi = int(fr * 60 / 170), int(fr * 60 / 75); lag = lo + int(np.argmax(ac[lo:hi]))
    # finer: a parabola through the peak
    a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]; lagf = lag + .5 * (a - c) / (a - 2 * b + c); bpm = 60 * fr / lagf
    # the first beat: the phase where a comb of that period gathers the most flux
    per = lagf; best, off = -1, 0
    for k in range(int(per)):
        idx = np.round(k + np.arange(0, (len(flux) - k - 1) / per) * per).astype(int); s = flux[idx[idx < len(flux)]].sum()
        if s > best: best, off = s, k
    # the bass 20 times a second, 0..255 against the song's own loud passages
    t20 = int(len(bass) / fr * 20); env = np.array([bass[int(i * fr / 20):int((i + 1) * fr / 20) + 1].max() for i in range(t20)]); env = np.clip(env / np.percentile(env, 97), 0, 1) ** .8
    return round(float(bpm), 2), round((off + 1) / fr, 3), (env * 255).astype(np.uint8)
show = {'artist': 'Lil Pilla Palla', 'album': 'Pillerkaar', 'songs': []}
for n, slug, name in SONGS:
    f = find(n); out = os.path.join(PUB, 'music', 'lil-pilla-palla-%s.mp3' % slug)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-map', '0:a', '-c', 'copy', '-map_metadata', '-1', '-metadata', 'title=' + name, '-metadata', 'artist=Lil Pilla Palla', '-metadata', 'album=Pillerkaar', '-id3v2_version', '3', out], check=True)
    x = pcm(out); bpm, off, env = analyse(x); dur = round(len(x) / SR, 2)
    show['songs'].append({'f': os.path.basename(out), 'n': n, 'name': name, 'dur': dur, 'bpm': bpm, 'off': off, 'env': base64.b64encode(env.tobytes()).decode()})
    print(n, name, dur, 's', bpm, 'bpm, first beat', off, os.path.getsize(out) // 1000, 'kB', flush=True)
json.dump(show, open(os.path.join(PUB, 'concert', 'show.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
covers = sorted(glob.glob(os.path.join(HERE, 'originals', 'cover-*.jpg'))); sheet = Image.new('RGB', (1024, 1024))
for i, c in enumerate(covers):
    im = Image.open(c).convert('RGB'); im.resize((512, 512), Image.LANCZOS).save(os.path.join(PUB, 'music', 'art', 'pillerkaar-%d.jpg' % (i + 1)), quality=82)
    sheet.paste(im.resize((512, 512), Image.LANCZOS), ((i % 2) * 512, (i // 2) * 512))
sheet.save(os.path.join(PUB, 'concert', 'covers.webp'), quality=82)
for i, v in enumerate(sorted(glob.glob(os.path.join(HERE, 'originals', 'video-*.mp4')))):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', v, '-an', '-vf', 'scale=320:560,fps=24', '-c:v', 'libx264', '-profile:v', 'baseline', '-pix_fmt', 'yuv420p', '-crf', '30', '-g', '48', '-movflags', '+faststart', os.path.join(PUB, 'concert', 'screen-%d.mp4' % (i + 1))], check=True)
print('show.json', os.path.getsize(os.path.join(PUB, 'concert', 'show.json')) // 1000, 'kB;', ', '.join('%s %d kB' % (f, os.path.getsize(os.path.join(PUB, 'concert', f)) // 1000) for f in sorted(os.listdir(os.path.join(PUB, 'concert')))))
