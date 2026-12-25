# The music player at the concert: the stage's song near it, held buttons, the car's own song back after leaving.
# npx vite --port 5173      python3 scripts/concert/player.py [out.png]
import asyncio, json, sys
from playwright.async_api import async_playwright
O, D, N = (3755.5, -924), (-.383, .924), (.924, .383)
at = lambda s, m: [round(O[0] + D[0] * s + N[0] * m, 1), round(O[1] + D[1] * s + N[1] * m, 1)]
READ = """() => { const C = window.__tr.concert, a = window.__game.audio, el = document.getElementById('mp'), n = C.now;
 return { d: Math.round(C.d), k: +C.k.toFixed(2), stage: n.song && n.song.name, stageT: Math.round(n.t), title: el.querySelector('b').textContent, artist: el.querySelector('small').textContent, art: el.querySelector('img').getAttribute('src'),
  time: el.querySelector('.t0').textContent + ' / ' + el.querySelector('.t1').textContent, live: el.classList.contains('live'), own: a.track, ownPaused: a.mel && a.mel.paused, toast: document.getElementById('toast').textContent }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 560}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.mouse.click(500, 280); await pg.keyboard.press('KeyW')
        async def go(name, s, m, wait):
            await pg.evaluate("([x, z]) => { const g = window.__game; g.setTier(0, 'hand'); g.freeze = false; g.vehicle.place(x, z, -1.96); }", at(s, m))
            await pg.wait_for_timeout(wait); print(name, json.dumps(await pg.evaluate(READ), ensure_ascii=False), flush=True)
        await go('600 m', 0, 630, 12000)
        await go('barrier', 3, 52, 15000)
        if len(sys.argv) > 1: await pg.screenshot(path=sys.argv[1])
        await pg.evaluate("() => document.querySelector('#mp [data-a=next]').click()"); await pg.wait_for_timeout(1500)
        print('next pressed', json.dumps(await pg.evaluate(READ), ensure_ascii=False))
        await pg.evaluate("() => window.__game.audio.nextTrack()"); await pg.wait_for_timeout(1500)
        print('own song ended', json.dumps(await pg.evaluate(READ), ensure_ascii=False), 'card:', await pg.evaluate("() => document.getElementById('np-title').textContent"))
        await go('600 m again', 0, 630, 9000)
        await b.close()
asyncio.run(main())
