# What each surface leaves on a car, its wheels and its windscreen. npx vite --port 5199, then: python3 scripts/wash/layers.py id,id OUTDIR
# One sheet a car, three across: asphalt, gravel, grass (front and rear); a wheel at two angles and at speed; the wipers from outside and from the seat.
import sys, base64, asyncio, io
from playwright.async_api import async_playwright
from PIL import Image
G = [[2.5, 0]]; D = [[5, 3]]; M = [[1.5, 0], [2, 3]]
CELLS = [([[40, 1]], 'f'), (D, 'f'), (G, 'f'), ([[40, 1]], 'r'), (D, 'r'), (G, 'r', {'dry': 1}),
         (M, 'w', {'roll': 0}), (M, 'w', {'roll': 1.2}), (M, 'w', {'om': 80}),
         (D, 'g', {'a': .8, 'b': .2, 'out': .8, 'k': .55, 'dir': 1, 'wash': .5}), (G, 'c', {'a': .8, 'b': .2, 'out': .8, 'k': .5, 'dir': 1}), (D, 'c', {'a': .02, 'out': .8})]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 640, 'height': 360})
        pg.on('pageerror', lambda e: print('E', e)); pg.on('console', lambda m: print('C', m.text[:900]) if m.type == 'error' else None)
        await pg.goto('http://localhost:5199/scripts/wash/layers.html'); await pg.wait_for_function('window.ready', timeout=180000)
        for i in sys.argv[1].split(','):
            print(i, await pg.evaluate('i=>load(i)', i), flush=True); S = Image.new('RGB', (1920, 1440))
            for k, c in enumerate(CELLS):
                u = await pg.evaluate('a=>shot(...a)', list(c)); S.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))), ((k % 3) * 640, (k // 3) * 360))
            S.save(f'{sys.argv[2]}/{i}.jpg', quality=85)
        await b.close()
asyncio.run(main())
