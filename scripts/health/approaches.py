"""Check both sides of grade separations using the game's own map health harness."""
import asyncio
import json
from pathlib import Path
from scan import JS, page, async_playwright

SITES = [
    ('pirita', 5200, -3335, [[5215,-3319],[5183,-3349],[5199,-3334]]),
    ('yard', 4476, 1432, [[4476,1432],[4479.3,1460.3],[4269,1414]]),
    ('motorway',9985,62,[[9985,62]]),
    ('ring',-10180,14030,[[-10180,14030]]),
    ('maardu',10482,-1234,[[10482,-1234]]),
    ('haabersti', -5482, 1741, [[-5482.1,1741.2]]),
    ('slip', 2472, 1432, [[2472.5,1432.8]]),
    ('ramp', 378, 1071, [[378.6,1071.9]])
]
BODY = """
const R = g.roads, W = g.world;
const sample = ([px,pz]) => {
 const c = R.at(px,pz);
 if (!c?.group) throw Error('missing chunk at '+[px,pz]);
 const fx=R._fx, fy=R._fy;
 const level = field => c[field] ? R.sample(c[field],fx,fy) : NaN;
 const base=W.smoothAt(px,pz);
 return [px,pz,base,W.heightSmooth(px,pz),W.ground(px,pz,base+0.65),level('roadY'),level('deck'),level('tun')].map(v=> Number.isFinite(v) ? +v.toFixed(2) : null);
};
return POINTS.map(sample);
"""

async def main():
    async with async_playwright() as p:
        browser, pg = await page(p)
        out = Path('.cache/approaches')
        out.mkdir(parents=True,exist_ok=True)
        failures = []
        try:
            for name,x,z,points in SITES:
                rows = await pg.evaluate(JS,[x,z,BODY.replace('POINTS',json.dumps(points))])
                print('APPROACH',name,json.dumps(rows))
                assert all(row[2] is not None and row[4] is not None for row in rows)
                await pg.screenshot(path=str(out / (name+'.jpg')), quality=85)
                if name == 'pirita':
                    if any(abs(row[4]-1.5)>0.20 for row in rows):
                        failures.append('Pirita path elevation')
                    if rows[2][6] is None or rows[2][6]-rows[2][4]<3:
                        failures.append('Pirita deck clearance')
                if name in ('motorway','ring','maardu'):
                    row = rows[0]
                    if row[7] is None or row[5] is None or row[5]-row[7]<3:
                        failures.append(name+' missing lower road')
                if name in ('haabersti','ramp','slip'):
                    if abs(rows[0][4] - {'haabersti':9.67,'ramp':22.13,'slip':43.02}[name])>0.15:
                        failures.append(name+' road changed height')
                if name == 'yard':
                    if abs(rows[0][4]-46.1)>0.3 or abs(rows[2][4]-46.5)>0.3:
                        failures.append('Ülemiste service road profile')
                    if any(row[6] is None or row[6]-row[4]<3 for row in rows[:2]):
                        failures.append('Ülemiste overhead span')
            assert not failures, failures
        finally:
            await browser.close()

asyncio.run(main())
