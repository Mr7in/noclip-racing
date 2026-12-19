# Check sheet and garage tiles of the tuning wheels. Needs `npx vite --port 5199` running.
#   python3 scripts/icons/wheels.py sheet out.jpg [id ...]     three views of each wheel (OPT='{"rim":13214011}' paints the rims)
#   python3 scripts/icons/wheels.py tiles                      writes public/wheels.webp, one strip of 160 px tiles in WHEEL_IDS order
import sys, os, io, json, base64, asyncio
from PIL import Image
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 600, 'height': 600})
        pg.on('pageerror', lambda e: print('E', e))
        await pg.goto('http://localhost:5199/scripts/icons/wheels.html' + ('?pack=' + os.environ['PACK'] if os.environ.get('PACK') else ''))
        await pg.wait_for_function('window.ready', timeout=120000)
        if sys.argv[1] == 'sheet':
            ids = json.dumps(sys.argv[3:]) if len(sys.argv) > 3 else 'undefined'
            url = await pg.evaluate(f"sheet({ids}, {os.environ.get('OPT', '{}')})")
            open(sys.argv[2], 'wb').write(base64.b64decode(url.split(',')[1]))
        else:
            url = await pg.evaluate('tiles()')
            im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')
            im.save('public/wheels.webp', quality=86, method=6)
            print('public/wheels.webp', os.path.getsize('public/wheels.webp'))
        await b.close()
asyncio.run(main())
