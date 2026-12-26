# The slippery tracks driven by an autopilot: python3 scripts/ice/drive.py [car ...]      needs vite on :5173 and public/city
# Every gate in order, the car at rest in the stop box, on studs (the card at the start answered with "Naelad alla"). Prints the time.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
JS = open(os.path.join(os.path.dirname(__file__), 'drive.js')).read().split('\n', 1)[1]
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 480, 'height': 270}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for car in sys.argv[1:] or ['rally']:
            for t in ('vigur-manniku', 'vigur-laitse'):
                r = await pg.evaluate(JS, [t, car, True, 14, 2.2 if car == 'defender' else 3.8]); bad += not r.get('done'); print('ok  ' if r.get('done') else 'FAIL', json.dumps(r, ensure_ascii=False), flush=True)
        await b.close()
    sys.exit(bad > 0)
asyncio.run(main())
