# mask.py : writes src/airport-mask.json, the airport's paving mask (runway, taxiways, aprons; 1 m cells) as run lengths. Run it after a change of
# src/airport-data.json: the game's dev server says so in the console (airport.js buildMask). It is Chrome's fill of the shapes that is kept (airport.js
# canvasMask), the one every device now gets. Dev server on :5173 (URL).
import asyncio, json, os
from playwright.async_api import async_playwright
URL = os.environ.get('URL', 'http://127.0.0.1:5173/')
JS = """() => { const M = window.__tr.airport.canvasMask(), R = []; let v = 0, n = 0, ones = 0; for (let i = 0; i < M.length; i++) { if (M[i] === v) n++; else { R.push(n); v = M[i]; n = 1; } ones += M[i]; } R.push(n); return { len: M.length, ones, runs: R }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200}); pg.set_default_timeout(0)
        await pg.goto(URL + '?notrack')
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__tr && window.__tr.airport)"): break
        o = await pg.evaluate(JS); print(o['len'], 'cells,', o['ones'], 'paved,', len(o['runs']), 'runs')
        json.dump({'_': "the airport's paving mask as Chrome fills it (src/airport-rules.js; scripts/airport/mask.py makes it): run lengths over the 4300 x 1100 cells row by row, unpaved first", 'len': o['len'], 'ones': o['ones'], 'runs': o['runs']}, open(os.path.join(os.path.dirname(__file__), '../../src/airport-mask.json'), 'w'), separators=(',', ':'))
        await b.close()
asyncio.run(main())
