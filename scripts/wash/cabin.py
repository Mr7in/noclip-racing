# Is the cabin clean on a dirty car? npx vite --port 5199, then: python3 scripts/wash/cabin.py id,id OUTDIR [mark]
# One sheet a car: ahead, down and across, back from the driver's seat; front, back and side from outside. mark: dirt in magenta.
import sys, base64, asyncio, io
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    ids, out, mark = sys.argv[1].split(','), sys.argv[2], len(sys.argv) > 3
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 640, 'height': 400})
        pg.on('pageerror', lambda e: print('E', e)); pg.on('console', lambda m: print('C', m.text[:600]) if m.type == 'error' else None)
        await pg.goto('http://localhost:5199/scripts/wash/cabin.html'); await pg.wait_for_function('window.ready', timeout=180000)
        for i in ids:
            r = await pg.evaluate('([i,m])=>shots(i,m)', [i, mark]); S = Image.new('RGB', (1920, 800))
            for k, u in enumerate(r['out']): S.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))), ((k % 3) * 640, (k // 3) * 400))
            S.save(f'{out}/{i}.jpg', quality=82); print(i, r['ok'], round(r['ms']), 'ms', flush=True)
        await b.close()
asyncio.run(main())
