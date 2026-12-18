"""Check both sides of grade separations using the game's own map health harness."""
import asyncio
import json
from scan import JS, page, async_playwright

SITES = [
    ('pirita', 5200, -3335, [[5215,-3319],[5183,-3349],[5199,-3334]]),
    ('yard', 4476, 1432, [[4476,1432],[4479.3,1460.3],[4269,1414]]),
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
        try:
            for name,x,z,points in SITES:
                rows = await pg.evaluate(JS,[x,z,BODY.replace('POINTS',json.dumps(points))])
                print('APPROACH',name,json.dumps(rows))
                assert all(row[2] is not None and row[4] is not None for row in rows)
                if name == 'pirita':
                    grid = [[px,pz] for px in range(5170,5231,5) for pz in range(-3360,-3309,5)]
                    for row in await pg.evaluate(JS,[x,z,BODY.replace('POINTS',json.dumps(grid))]):
                        print('BANK',*row)
        finally:
            await browser.close()

asyncio.run(main())
