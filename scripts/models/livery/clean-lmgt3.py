# "Race Car 01" (toddeppe, CC BY 4.0): takes the tyre maker's and the race's lettering off (windscreen banner, side walls, the strip over
# each number); the colours, stripes, the number 01 and the safety marks stay.   python3 -I livery/clean-lmgt3.py raw/tr-lmgt3.glb raw/tr-lmgt3-clean.glb
import sys, io, json, struct
from PIL import Image, ImageDraw
src, out = sys.argv[1:3]; d = open(src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
JOBS = { # picture: [box, colour (None = sampled beside the box)]
	'GLASS': [((455, 575, 522, 925), None)],
	'TIRE': [((110, 795, 300, 925), None), ((560, 795, 880, 925), None)],
	'BODY': [((324, 116, 395, 136), (0, 0, 0)), ((643, 410, 664, 482), (0, 0, 0)), ((886, 746, 910, 816), (0, 0, 0))] }
new = {}
for m in j['materials']:
	if m['name'] not in JOBS: continue
	i = j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0)
	im = Image.open(io.BytesIO(b[o:o + v['byteLength']])); im.load(); alpha = im.getchannel('A') if im.mode == 'RGBA' else None; rgb = im.convert('RGB'); dr = ImageDraw.Draw(rgb)
	for box, col in JOBS[m['name']]: dr.rectangle(box, fill=col or rgb.getpixel((box[0] - 6, box[1] - 6)))
	if alpha: rgb.putalpha(alpha)
	f = io.BytesIO(); jpg = j['images'][i]['mimeType'] == 'image/jpeg'; rgb.save(f, 'JPEG' if jpg else 'PNG', **({'quality': 95} if jpg else {})); new[j['images'][i]['bufferView']] = f.getvalue()
blob = bytearray()
for k, v in enumerate(j['bufferViews']):
	o = v.get('byteOffset', 0); part = new.get(k, b[o:o + v['byteLength']]); blob += b'\0' * (-len(blob) % 4); v['byteOffset'] = len(blob); v['byteLength'] = len(part); blob += part
blob += b'\0' * (-len(blob) % 4); j['buffers'] = [{'byteLength': len(blob)}]
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
open(out, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(blob)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(blob)) + b'BIN\0' + bytes(blob))
