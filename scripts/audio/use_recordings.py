"""Build a car's engine loops from recordings picked by hand (Wikimedia Commons and others that the container cannot
download): put each file in .cache/audio as <key with ':' -> '-'><extension of its url> first, then

  python3 scripts/audio/use_recordings.py <car id> <records.json>

records.json: a list of { key, title, creator, license, url, page, via } (the same fields sources.json keeps). The car's
"cyl", "conf" and "top" come from cars.json; its "like" is dropped. Then pack.py rebuilds public/audio."""
import json, os, sys, subprocess
import find_sounds as F
from lib import jload
cid, recs = sys.argv[1], json.load(open(sys.argv[2]))
F.CARS_CFG = jload(os.path.join(F.HERE, 'cars.json'))
eng_doc = jload(os.path.join(F.MASTERS, 'engines.json')); sources = jload(os.path.join(F.HERE, 'sources.json'), {})
cfg = F.CARS_CFG[cid]; cfg.pop('like', None)
F.search = lambda q: [dict(r, dur=30, tags='', q=q[0]) for r in recs]
F.relevance = lambda r, q, bike=False: 1
F.do_car(cid, dict(F.car_specs())[cid], cfg, eng_doc['engines'], sources)
if 'like' in eng_doc['engines'][cid]: sys.exit('nothing usable in these recordings')
cfg['source'] = ', '.join(sorted({r['via'] for r in recs})) + ': ' + '; '.join(r['title'] for r in recs if r['key'] in eng_doc['engines'][cid]['sources'])
json.dump(F.CARS_CFG, open(os.path.join(F.HERE, 'cars.json'), 'w'), indent=1, ensure_ascii=False)
json.dump(eng_doc, open(os.path.join(F.MASTERS, 'engines.json'), 'w'), indent=1)
json.dump(sources, open(os.path.join(F.HERE, 'sources.json'), 'w'), indent=1, ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(F.HERE, 'pack.py')], check=True)
