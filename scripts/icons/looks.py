# The looks of src/car-look.js. Needs `npx vite --port 5199` running.
#   python3 scripts/icons/looks.py sheet out.jpg "supra,evo" "gold..,.topo.gull" [json options: w h dir col d]
#   python3 scripts/icons/looks.py tiles            writes public/looks.webp (garage, on a car) and public/gifts.webp (calendar, no car)
import sys, os, io, json, base64, asyncio
from PIL import Image
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 900, 'height': 600})
        pg.set_default_timeout(600000)
        pg.on('pageerror', lambda e: print('E', e)); pg.on('console', lambda m: print('C', m.text[:900]) if m.type == 'error' else None)
        await pg.goto('http://localhost:5199/scripts/icons/looks.html')
        await pg.wait_for_function('window.ready', timeout=120000)
        if sys.argv[1] == 'sheet':
            url = await pg.evaluate(f"sheet({json.dumps(sys.argv[3].split(','))}, {json.dumps(sys.argv[4].split(','))}, {sys.argv[5] if len(sys.argv) > 5 else '{}'})")
            open(sys.argv[2], 'wb').write(base64.b64decode(url.split(',')[1]))
        else:
            url = await pg.evaluate('tiles()')
            Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA').save('public/looks.webp', quality=84, method=6)
            print('public/looks.webp', os.path.getsize('public/looks.webp'))
            url = await pg.evaluate('swatches()')
            Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA').save('public/gifts.webp', quality=86, method=6)
            print('public/gifts.webp', os.path.getsize('public/gifts.webp'))
        await b.close()
asyncio.run(main())
