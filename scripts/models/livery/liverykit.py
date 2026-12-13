# Shared pieces of the livery painters (paint-fabia.py, paint-i20.py): a livery is a function of where a texel is on the car
# (uvmap.py position / normal maps), painted at 2048 and saved at the atlas' own size.
import numpy as np, cv2, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__))
S = 2048
def srgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], np.float32) / 255
def maps(glb, rx, cache):
    if not os.path.exists(cache): subprocess.check_call([sys.executable, '-I', HERE + '/uvmap.py', glb, cache, rx, str(S)])
    d = np.load(cache); return d['pos'], d['nrm'], d['tri']
def original(path): return np.asarray(Image.open(path).convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def put(img, mask, col):   # mask 0..1 (H,W), col (3,) or (H,W,3)
    m = np.clip(mask, 0, 1)[..., None]; img[:] = img * (1 - m) + np.asarray(col, np.float32) * m
def bars(y, y0, pitch, thick, n, e=0.004):
    """n level bars from y0 downwards; returns (coverage 0..1, bar index or -1)"""
    k = np.floor((y0 - y) / pitch); f = (y0 - y) - k * pitch
    on = ss(0, e, f) * (1 - ss(thick - e, thick, f)) * ((k >= 0) & (k < n)); return on, np.where((k >= 0) & (k < n), k, -1)
def text(s, h=256, font='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', pad=0.12, shear=0.0):
    f = ImageFont.truetype(font, h); l, t, r, b = f.getbbox(s); w = r - l; p = int(h * pad)
    im = Image.new('L', (w + 2 * p + int(abs(shear) * h), b - t + 2 * p), 0); ImageDraw.Draw(im).text((p - l + (int(shear * h) if shear > 0 else 0), p - t), s, 255, font=f)
    if shear: im = im.transform(im.size, Image.AFFINE, (1, shear, -shear * im.size[1] if shear > 0 else 0, 0, 1, 0), Image.BICUBIC)
    return np.asarray(im, np.float32) / 255
def decal(a, u, v):
    """coverage of picture a (h,w 0..1) at u (0 left .. 1 right), v (0 top .. 1 bottom); 0 outside"""
    h, w = a.shape; ok = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)
    r = cv2.remap(a, (u * (w - 1)).astype(np.float32), (v * (h - 1)).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    return r * ok
def finish(img, own, keep, out, size=1024):
    """img painted where own (texels of the paint triangles that are repainted); keep = the original atlas. The paint is pushed
    a few texels over the islands' edges so that mip-mapping never pulls the old colours in."""
    idx = ndimage.distance_transform_edt(~own, return_distances=True, return_indices=True)
    d, (iy, ix) = idx; spread = img[iy, ix]; near = (d <= 10) & ~own
    res = np.where(own[..., None], img, np.where(near[..., None], spread, keep))
    Image.fromarray((np.clip(res, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(out, quality=95, subsampling=0)
    print('wrote', out)
