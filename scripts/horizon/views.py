# views.py OUT_DIR [view ...]: the horizon from fixed places and heights, any build (URL, TIER = 0..5, VW, VH, WAIT s), software WebGL.
# The camera is set by hand at the moment the game draws, so a build from before src/horizon.js gives the same views.
import asyncio, os, sys, base64
from playwright.async_api import async_playwright
V = {  # x, z of the car (game metres), camera height over the ground, bearing (deg from north), pitch (deg), fov
	'rand': (-17400, -3700, 3, 55, 2, 50), 'droon': (-17400, -3700, 120, 75, -3, 60), 'droon30': (-17400, -3700, 30, 75, -1, 60),
	'pirita': (4650, -3000, 4, 235, 2, 45), 'pirita-d': (4650, -3000, 120, 225, -3, 60), 'pirita-zoom': (4650, -3000, 60, 228, 0, 8),
	'laagna': (8550, -1040, 3, 270, 2, 55), 'kesklinn-d': (920, 143, 120, 200, -4, 60), 'keila': (-22000, 9000, 3, 100, 2, 55), 'keila-d': (-22000, 9000, 120, 60, -3, 60),
	'pakri': (-39700, 5900, 60, 250, -1, 60), 'mustamae': (-2894, 3590, 3, 30, 3, 55),
}
OUT = sys.argv[1]; ASK = sys.argv[2:] or list(V)
JS = """async ([x, z, h, b, p, fov, wait]) => {
 const g = window.__game, R = g.renderer, cam = g.camera, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.loadBudget = 400; g.teleport(x + 542000, 6589000 - z);
 for (let k = 0; k < 400 && g.spawning; k++) await sleep(250);
 if (!g._ren) { g._ren = R.render; g._sky = g.scene.children.find(o => o.renderOrder === -10 && o.layers.mask === 4);
  R.render = function (sc, c) { if (sc === g.scene && c === cam && g._v) { const [X, Y, Z, dx, dy, dz, f] = g._v; cam.position.set(X, Y, Z); cam.up.set(0, 1, 0); cam.lookAt(X + dx, Y + dy, Z + dz); cam.fov = f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); g._sky.position.copy(cam.position); g._sky.updateMatrixWorld(); if (g.skyTo) g.skyTo(0.5); g._n = (g._n || 0) + 1; }
   return g._ren.call(this, sc, c); }; }
 const y = Math.max(0, g.world.heightRaw(x, z)), B = b * Math.PI / 180, P = p * Math.PI / 180;
 g._v = [x, y + h, z, Math.sin(B) * Math.cos(P), Math.sin(P), -Math.cos(B) * Math.cos(P), fov];
 await sleep(wait * 1000);
 let url = null; for (let k = 0; k < 60 && !url; k++) { const n = g._n; await new Promise(r => requestAnimationFrame(() => { if (g._n !== n) url = R.domElement.toDataURL('image/jpeg', 0.93); r(); })); }
 return { url, eye: y + h, hz: g.horizon ? [g.horizon.on, g.horizon.mix, g.horizon.to, g.horizon.ready] : null, fog: [g.scene.fog.near, g.scene.fog.far] };
}"""
async def main():
	os.makedirs(OUT, exist_ok=True)
	async with async_playwright() as pw:
		br = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
		pg = await br.new_page(viewport={'width': int(os.environ.get('VW', 1120)), 'height': int(os.environ.get('VH', 480))})
		pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
		pg.on('console', lambda m: print('CONSOLE', m.text[:900], flush=True) if (m.type == 'error' and 'Failed to load' not in m.text) or 'orizon' in m.text else None)
		await pg.goto(os.environ.get('URL', 'http://127.0.0.1:4190/') + '?notrack')
		for i in range(300):
			await pg.wait_for_timeout(1000)
			if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
		for i in range(120):
			await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
			if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
		await pg.add_style_tag(content='body > *:not(canvas) { visibility: hidden !important }')
		t = os.environ.get('TIER', '4')
		await pg.evaluate(f"() => {{ const g = window.__game; g.S.gfx = {t}; g.setTier({t}, 'hand'); }}")
		for s in ASK:
			r = await pg.evaluate(JS, [*V[s], float(os.environ.get('WAIT', '25'))]); u = r.pop('url')
			if u: open(f'{OUT}/{s}.jpg', 'wb').write(base64.b64decode(u.split(',')[1]))
			print(s, r, flush=True)
		await br.close()
asyncio.run(main())
