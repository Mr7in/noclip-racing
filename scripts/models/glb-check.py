# Pictures of a glb: python3 scripts/models/glb-check.py /scripts/models/raw/x.glb out_prefix '[{"az":0.6,"el":0.3,"dist":10}]'   (vite on :5173)
import asyncio, sys, json
from playwright.async_api import async_playwright
SHOTS = json.loads(sys.argv[3]) if len(sys.argv) > 3 else [dict(az=0.6, el=0.3, dist=10), dict(az=3.6, el=0.2, dist=10)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 620}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/scripts/models/glb-check.html?src=' + sys.argv[1])
        await pg.wait_for_function('window.ready === true', timeout=60000)
        for i, s in enumerate(SHOTS):
            r = await pg.evaluate('s => window.shot(s)', s); await pg.screenshot(path=f'{sys.argv[2]}{i}.jpg', type='jpeg', quality=85); print(i, s, r)
        await b.close()
asyncio.run(main())
