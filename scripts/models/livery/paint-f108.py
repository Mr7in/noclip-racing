# BMW Sauber F1.08 (Tyler_Dave, CC BY 4.0) as Marko Asmer's car (Martin, 13 Dec 2026): the 2008 BMW Sauber colours stay,
# the sponsor marks go (rule of 7 Dec: no sponsor words, only the car's own marks), Heidfeld's name and race number go,
# "M. Asmer" comes where the driver's name was. The maker's own marks (the BMW roundels, "BMW Power") stay.
# Each box is inpainted from the paint around it, so the shading and panel lines carry on under where a mark was:
#   d = dark marks on light paint, l = light marks on dark paint, a = the whole box (a logo with its own background),
#   f = dark marks painted over flat with the panel's own colour (the wing endplate: rivets and scuffs smeared when inpainted)
#   python3 -I paint-f108.py raw/tr-f108.glb raw/tr-f108-livery.glb
import sys, os, json, struct, io, subprocess, shutil, tempfile
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
src, dst = sys.argv[1:3]

SIDE = [  # the two side atlases carry the same marks at the same places (the lettering mirrored)
    'l 583,12,692,62', 'l 600,108,705,188', 'l 878,128,972,168', 'f 70,168,246,268', 'd 66,298,130,418', 'l 322,302,448,326',
    'l 538,328,902,432', 'a 898,536,946,580', 'd 238,638,428,702', 'd 218,828,412,954', 'd 640,826,856,864',
    'd 672,888,788,958', 'd 684,972,862,1012', 'l 10,918,42,1002']
NOSE = [
    'd 52,8,152,62', 'a 230,28,274,72', 'd 352,8,452,62', 'd 812,6,966,44', 'd 820,118,928,262', 'd 820,402,928,544',
    'a 352,360,396,416', 'd 308,470,442,500', 'd 355,568,392,608', 'd 168,588,224,688', 'd 514,588,572,688',
    'd 308,702,442,792', 'd 302,848,448,928', 'd 318,978,432,998', 'l 782,620,832,982']
WHEEL = ['l 428,300,506,360']  # the chip maker's oval on the steering wheel

def clean(img, boxes, lo=118, hi=92):
    bgr = cv2.cvtColor(np.asarray(img.convert('RGB')), cv2.COLOR_RGB2BGR)
    lum = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.int32)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    mask = np.zeros(lum.shape, np.uint8)
    for b in boxes:
        kind, box = b.split(); x0, y0, x1, y1 = [int(v) for v in box.split(',')]
        sub = np.s_[y0:y1, x0:x1]
        if kind == 'f':
            m = lum[sub] < 190; m = cv2.dilate(m.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
            patch = bgr[sub].copy(); patch[m] = np.median(patch[~m], 0); bgr[sub] = np.where(m[..., None], cv2.GaussianBlur(patch, (9, 9), 0), patch); continue
        if kind == 'a': m = np.ones(lum[sub].shape, bool)
        elif kind == 'd': m = (lum[sub] < lo) & ~((hsv[sub][..., 1] > 150) & ((hsv[sub][..., 0] < 12) | (hsv[sub][..., 0] > 168)))  # red markers stay
        else: m = lum[sub] > hi
        mask[sub] |= m.astype(np.uint8) * 255
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
    return Image.fromarray(cv2.cvtColor(cv2.inpaint(bgr, mask, 5, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB))

def name(img, box, s, flag=True):
    """the driver's name in the team's dark blue, with the Estonian flag in front of it; the island is drawn upside down"""
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; K = 4
    im = Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', int(h * K * 0.74))
    fw = int(h * K * 0.82) if flag else 0; fh = int(fw * 7 / 11)
    l, t, r, b = f.getbbox(s); tw = r - l; gap = int(h * K * 0.22) if flag else 0
    ox = (w * K - (fw + gap + tw)) // 2; cy = h * K // 2
    if flag:
        for k, c in enumerate([(0, 114, 206), (0, 0, 0), (255, 255, 255)]): d.rectangle([ox, cy - fh // 2 + k * fh // 3, ox + fw, cy - fh // 2 + (k + 1) * fh // 3], fill=c + (255,))
        d.rectangle([ox, cy - fh // 2, ox + fw, cy - fh // 2 + fh], outline=(120, 124, 130, 255), width=max(1, K // 2))
    d.text((ox + fw + gap - l, cy - (t + b) // 2), s, font=f, fill=(12, 18, 62, 255))
    im = im.resize((w, h), Image.LANCZOS).transpose(Image.FLIP_TOP_BOTTOM)
    img.paste(im, (x0, y0), im)

tmp = tempfile.mkdtemp()
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); off = 20 + n
BIN = b[off + 8:off + 8 + struct.unpack('<I', b[off:off + 4])[0]]
def image_of(mat):
    m = next(m for m in J['materials'] if m['name'] == mat); i = J['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    bv = J['bufferViews'][J['images'][i]['bufferView']]; o = bv.get('byteOffset', 0)
    return i, Image.open(io.BytesIO(BIN[o:o + bv['byteLength']])).convert('RGB')
pairs = []
for mat, boxes in [('side_left', SIDE), ('side_right', SIDE), ('front_nose', NOSE), ('steeringwheel', WHEEL)]:
    i, im = image_of(mat); im = clean(im, boxes)
    if mat == 'front_nose': name(im, (806, 6, 972, 44), 'M. Asmer')
    p = f'{tmp}/{i}.png'; im.save(p); pairs += [str(i), p]
# the tyre maker's lettering off the sidewalls (as on the i20)
i, im = image_of('side'); a = np.asarray(im).copy(); lum = a.astype(np.int32).sum(-1) // 3
m = cv2.dilate((lum > 52).astype(np.uint8) * 255, np.ones((7, 7), np.uint8))
im = Image.fromarray(cv2.cvtColor(cv2.inpaint(cv2.cvtColor(a, cv2.COLOR_RGB2BGR), m, 5, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB))
p = f'{tmp}/{i}.png'; im.save(p); pairs += [str(i), p]
shutil.copy(src, dst)
subprocess.check_call([sys.executable, '-I', HERE + '/swap-image.py', dst] + pairs)
if os.environ.get('KEEP'): print('pictures in', tmp)
else: shutil.rmtree(tmp)
