# The garage's pictures of the engine parts. Needs `npx vite --port 5199` running: python3 scripts/icons/engine.py -> public/engine-parts.webp
import os, io, base64, asyncio
from PIL import Image
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 600, 'height': 600})
        pg.on('pageerror', lambda e: print('E', e))
        await pg.goto('http://localhost:5199/scripts/icons/engine.html')
        await pg.wait_for_function('window.ready', timeout=60000)
        url = await pg.evaluate('tiles(200)')
        im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')
        im.save('public/engine-parts.webp', quality=86, method=6); print(im.size, os.path.getsize('public/engine-parts.webp'))
        bg = Image.new('RGBA', im.size, '#1d2027'); bg.alpha_composite(im); bg.convert('RGB').save('/tmp/parts.png')
        await b.close()
asyncio.run(main())
