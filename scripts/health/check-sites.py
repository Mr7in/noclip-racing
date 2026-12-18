"""Reject incomplete scans or increased surface error at the four edited areas."""
import json
import os
from pathlib import Path

lanes = json.loads(Path(os.environ['STEPS_OUT']).read_text())
boxes = json.loads((Path(os.environ['HEALTH_OUT']) / 'boxes.json').read_text())
# Frozen pre-change snapshots, scripts/health/latest/boxes.json at 2a4a118.
limits = {'10_-7': (434,43881), '7_2': (1251,104698), '8_2': (1007,87398), '9_2': (99,54686)}
# Control run 50329125165 on 958e35a found an additional parking cluster
# outside the yard. Keep the older 99 m² road ceiling and test the lot
# independently, so a smaller lot never hides an increase on the road.
def east_clusters(b):
    lot = 0
    for kind,area,x,z,dy,material in b.get('finds', []):
        if kind == 'roof':
            continue
        if kind == 'above' and material == 'parking' and abs(x-4733.3) < 3 and abs(z-1301.2) < 3 and dy <= 0.9:
            lot += area
        elif not (kind == 'below' and material == 'asphalt' and abs(x-4570.8) < 3 and abs(z-1453.7) < 3 and dy >= -1.3):
            raise SystemExit('New east surface cluster ' + str((kind,area,x,z,dy,material)))
    print('East parking reference 46 after',lot)
    if lot > 46:
        raise SystemExit('East parking mismatch grew')
    return lot

problems = []
for k,(limit,covered) in limits.items():
    b = boxes.get(k, {})
    measured = b.get('bad',limit+1)
    if k == '9_2':
        measured -= east_clusters(b)
    print('LiDAR',k,'before',limit,'after',measured,'paved',b.get('paved'))
    ceiling = {'10_-7': 206, '7_2': 859, '8_2': 0, '9_2': 99}[k]
    if 'bad' not in b or b.get('paved',0) < covered * 0.9 or measured > ceiling:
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
