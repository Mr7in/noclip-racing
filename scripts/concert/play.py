# The concert as a player meets it, headless: the sound by distance, the first arrival (the album into the player's list), a whole song heard, the horn,
# the low tiers (nothing drawn or solid, the sound still plays), the mark on the maps.   npx vite --port 5173      python3 scripts/concert/play.py
import asyncio, json, sys
from playwright.async_api import async_playwright
O, D, N = (3755.5, -924), (-.383, .924), (.924, .383)
at = lambda s, m: [round(O[0] + D[0] * s + N[0] * m, 1), round(O[1] + D[1] * s + N[1] * m, 1)]
GO = """async ([x, z, tier, wait]) => { const g = window.__game, C = window.__tr.concert, sleep = ms => new Promise(r => setTimeout(r, ms)); g.setTier(tier, 'hand'); g.freeze = false; g.vehicle.place(x, z, -1.96); g.loadBudget = 400;
 await sleep(wait); const el = C.el, n = C.now;
 return { tier, d: Math.round(C.d), k: +C.k.toFixed(2), live: C.live, shown: C.group.visible, song: n.song && n.song.name, t: +n.t.toFixed(1), playing: !!el && !el.paused, at: el ? +el.currentTime.toFixed(1) : null, gain: C.gain ? +C.gain.gain.value.toFixed(3) : null, lp: C.lp ? Math.round(C.lp.frequency.value) : null,
  radio: +g.audio.musicTarget().toFixed(3), gig1: localStorage.getItem('tsoit2.gig1'), toast: document.getElementById('toast').textContent, np: document.getElementById('np-artist').textContent + ' / ' + document.getElementById('np-title').textContent }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 640}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.mouse.click(640, 320); await pg.keyboard.press('KeyW')   # a gesture: the sound wakes
        print('songs in the list before:', await pg.evaluate("() => document.querySelectorAll('[data-mp] .rows button[data-f^=lil-pilla]').length"))
        for name, s, m, tier, wait in [('barrier', 3, 52, 4, 30000)] if 'quick' in sys.argv else [('far 900 m', 0, 930, 4, 9000), ('Narva mnt 600 m', 0, 630, 4, 14000), ('300 m', 0, 330, 4, 9000), ('lawn 100 m', 2, 130, 4, 30000), ('barrier', 3, 52, 4, 12000), ('barrier, tier 2', 3, 52, 2, 9000), ('barrier, tier 0', 3, 52, 0, 9000)]:
            print(name, json.dumps(await pg.evaluate(GO, [*at(s, m), tier, wait]), ensure_ascii=False), flush=True)
        print('songs in the list after:', await pg.evaluate("() => { window.__game.audio && 0; const r = document.querySelectorAll('[data-mp] .rows button[data-f^=lil-pilla]'); return [r.length, r[0] && r[0].textContent, r[0] && r[0].querySelector('img').getAttribute('src')]; }"))
        print('horn:', await pg.evaluate("async () => { const g = window.__game, C = window.__tr.concert; g.setTier(4, 'hand'); await new Promise(r => setTimeout(r, 4000)); const a = C.cheer(), b = C.cheer(); await new Promise(r => setTimeout(r, 1200)); return { first: a, again: b, paper: C.paper.count }; }"))
        # a whole song heard: the clock is moved to a song's last seconds after standing by for most of it
        print('heard:', await pg.evaluate("""async () => { const g = window.__game, C = window.__tr.concert, sleep = ms => new Promise(r => setTimeout(r, ms)); g.vehicle.place(3801.7, -904.8, -1.96); await sleep(1500);
 const log = []; let calls = 0; const h = C.on.heard; C.on.heard = s => { calls++; h(s); };
 C.clock(); /* (the clock read this instant: a song may have just changed) */ C.heardFor = C.now.i; C.stay = 9999; const real = Date.now, S = C.show, next = S.songs[(C.now.i + 1) % S.songs.length], shift = (next.at - 1.5) * 1000 - (real() % (S.total * 1000)); Date.now = () => real() + shift;
 for (let k = 0; k < 10; k++) { await sleep(400); log.push([C.now.i, +C.now.t.toFixed(1), C.heardFor, Math.round(C.stay)]); }
 Date.now = real; C.on.heard = h; const c = JSON.parse(localStorage.getItem('tsoit2.ach') || '{}'); return { song: C.now.song.name, calls, gig: c.c && c.c.gig, tier201: g.ach.tier(201), log: calls ? null : log }; }"""))
        await pg.evaluate("() => window.__game.openMap()"); await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/gig-map.png')
        print('map:', await pg.evaluate("() => ({ big: (window.__game.big.gig || []).length, legend: !!document.querySelector('[data-lg=gig]'), text: document.querySelector('[data-lg=gig]') && document.querySelector('[data-lg=gig]').textContent })"))
        await b.close()
asyncio.run(main())
