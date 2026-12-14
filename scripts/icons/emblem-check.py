# Sheets of the emblem sticker on each car: python3 scripts/icons/emblem-check.py outdir [id ...] (needs npx vite --port 5199)
import sys, os, base64, asyncio
from playwright.async_api import async_playwright
IDS = 'rally touring coupe sierra porsche evo zx celica r34 gryaris f40 golf2 golf4 m3e36 evo190 rs2 m5e39 supra delta quattro pikes fiesta fabia i20 cuda f108 batmobile'.split()
async def main():
    out = sys.argv[1]; ids = sys.argv[2:] or IDS
    os.makedirs(out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 500})
        pg.on('pageerror', lambda e: print('E', e))
        await pg.goto('http://localhost:5199/scripts/icons/emblem-check.html')
        await pg.wait_for_function('window.ready', timeout=120000)
        for i in ids:
            url = await pg.evaluate(f"shot('{i}')")
            open(f'{out}/{i}.jpg', 'wb').write(base64.b64decode(url.split(',')[1]))
            print(i, flush=True)
        await b.close()
asyncio.run(main())
