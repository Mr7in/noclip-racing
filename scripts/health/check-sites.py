"""Reject incomplete scans or increased surface error at the four edited areas."""
import json
import os
from pathlib import Path

lanes = json.loads(Path(os.environ['STEPS_OUT']).read_text())
boxes = json.loads((Path(os.environ['HEALTH_OUT']) / 'boxes.json').read_text())
# Frozen pre-change snapshots, scripts/health/latest/boxes.json at 2a4a118.
limits = {'10_-7': (434,43881), '7_2': (1251,104698), '8_2': (1007,87398), '9_2': (99,54686)}
problems = []
for k,(limit,covered) in limits.items():
    b = boxes.get(k, {})
    print('LiDAR',k,'before',limit,'after',b.get('bad'),'paved',b.get('paved'))
    if b.get('paved',0) < covered * 0.9 or b.get('bad',limit+1) > limit:
        print('Surface clusters', b.get('finds',[])[:10])
        problems.append(k)
for k in ('6_-5','5_1'):
    rec = lanes.get(k,{})
    print('Lanes',k,rec.get('levels'),'samples',rec.get('samples'),'seams',rec.get('seams'))
    if not rec.get('samples') or rec.get('missing') or not rec.get('seams'):
        problems.append(k)
    for x,z,delta,way,*_ in rec.get('steps',[]):
        if way in (38717,38718) and 3790 < x < 4500 and abs(delta)>0.15:
            problems.append((x,z,delta,way))
if problems:
    raise SystemExit('Map check failed for ' + str(problems))
