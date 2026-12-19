# Check sheets and garage tiles of the tuning spoilers. Needs `npx vite --port 5199` running.
#   python3 scripts/icons/spoilers.py solo out.jpg [id ...]            each wing alone, three views
#   python3 scripts/icons/spoilers.py cars out.jpg <spoiler> id [id ...]   cars with that wing as the game mounts it
#   python3 scripts/icons/spoilers.py tiles                            public/spoilers.webp, one strip in SPOILER_IDS order
import sys, os, io, json, base64, asyncio
from PIL import Image
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 600, 'height': 600})
        pg.on('pageerror', lambda e: print('E', e))
        await pg.goto('http://localhost:5199/scripts/icons/spoilers.html' + ('?pack=' + os.environ['PACK'] if os.environ.get('PACK') else ''))
        await pg.wait_for_function('window.ready', timeout=120000)
        m = sys.argv[1]
        if m == 'solo':
            url = await pg.evaluate(f"solo({json.dumps(sys.argv[3:]) if len(sys.argv) > 3 else 'undefined'})")
            open(sys.argv[2], 'wb').write(base64.b64decode(url.split(',')[1]))
        elif m == 'cars':
            url = await pg.evaluate(f"cars({json.dumps(sys.argv[4:])}, {json.dumps(sys.argv[3])}, {os.environ.get('OPT', '{}')})")
            open(sys.argv[2], 'wb').write(base64.b64decode(url.split(',')[1]))
        else:
            url = await pg.evaluate('tiles()')
            Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA').save('public/spoilers.webp', quality=86, method=6)
            print('public/spoilers.webp', os.path.getsize('public/spoilers.webp'))
        await b.close()
asyncio.run(main())
