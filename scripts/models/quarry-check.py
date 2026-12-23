# Pictures of public/models/quarry.glb: python3 scripts/models/quarry-check.py out_prefix   (npx vite --port 5199 running)
import asyncio, sys, json
from playwright.async_api import async_playwright
SHOTS = json.loads(sys.argv[2]) if len(sys.argv) > 2 else [dict(t=0, az=0.5, el=0.3, dist=62), dict(t=0, az=1.57, el=0.05, dist=62)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1500, 'height': 620}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5199/scripts/models/quarry-check.html')
        await pg.wait_for_function('window.ready === true', timeout=60000)
        for i, s in enumerate(SHOTS):
            tris = await pg.evaluate('s => window.shot(s)', s); await pg.screenshot(path=f'{sys.argv[1]}{i}.png'); print(i, s, tris)
        await b.close()
asyncio.run(main())
