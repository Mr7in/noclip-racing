# python3 scripts/concert/faces.py out.png   (vite on :5173)
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1300, 'height': 900}); pg.on('pageerror', lambda e: print(e))
        await pg.goto('http://127.0.0.1:5173/scripts/concert/faces.html')
        for i in range(40):
            await pg.wait_for_timeout(1000)
            t = await pg.title()
            if t.startswith('ok'): break
        print(t); await pg.screenshot(path=sys.argv[1]); await b.close()
asyncio.run(main())
