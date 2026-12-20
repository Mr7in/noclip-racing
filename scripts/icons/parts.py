# Check sheets and garage tiles of the parts a car shows. Needs `npx vite --port 5199` running.
#   OPT='{"aero":{"discs":1},"wheel":1}' python3 scripts/icons/parts.py cars out.jpg id [id ...]   (options: parts.html)
#   python3 scripts/icons/parts.py tiles                  public/aero-parts.webp, one strip in tuning.js AERO's order
import sys, os, io, json, base64, asyncio
from PIL import Image
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 600, 'height': 600})
        pg.on('pageerror', lambda e: print('E', e))
        await pg.goto('http://localhost:5199/scripts/icons/parts.html')
        await pg.wait_for_function('window.ready', timeout=120000)
        m = sys.argv[1]
        if m == 'cars':
            url = await pg.evaluate(f"cars({json.dumps(sys.argv[3:])}, {os.environ.get('OPT', '{}')})")
            open(sys.argv[2], 'wb').write(base64.b64decode(url.split(',')[1]))
        else:
            url = await pg.evaluate('tiles()')
            Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA').save('public/aero-parts.webp', quality=86, method=6)
            print('public/aero-parts.webp', os.path.getsize('public/aero-parts.webp'))
        await b.close()
asyncio.run(main())
