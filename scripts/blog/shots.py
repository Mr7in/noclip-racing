# shots.py OUT_DIR name[:x,z,h,bearing,pitch,fov] ...   pictures for the blog's articles (scripts/blog/README in .claude/rules/blog.md).
# The game's own frame with the camera set by hand, no HUD, no names. "name:x,z,yaw" (three numbers) = the chase camera behind the car.
# Before and after: the same views on two builds (URL), a git worktree of the old commit beside this one, `npx vite build`, `npx vite preview`.
# TIER 0..5 (4 = the full level), VW, VH, WAIT seconds a view (software WebGL is slow). CAR = a car id for the chase view.
import asyncio, os, sys, base64
from playwright.async_api import async_playwright
OUT = sys.argv[1]; ASK = sys.argv[2:]
JS = """async ([a, wait]) => {
 const g = window.__game, R = g.renderer, cam = g.camera, sleep = ms => new Promise(r => setTimeout(r, ms));
 const [x, z] = a, free = a.length > 3; g._v = null; g.loadBudget = 400; g.teleport(x + 542000, 6589000 - z);
 for (let k = 0; k < 600 && g.spawning; k++) await sleep(250);
 if (!g._ren) { g._ren = R.render; g._sky = g.scene.children.find(o => o.renderOrder === -10);
  R.render = function (sc, c) { if (sc === g.scene && c === cam) { g._n = (g._n || 0) + 1; if (g._v) { const [X, Y, Z, dx, dy, dz, f] = g._v; cam.position.set(X, Y, Z); cam.up.set(0, 1, 0); cam.lookAt(X + dx, Y + dy, Z + dz); cam.fov = f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (g._sky) { g._sky.position.copy(cam.position); g._sky.updateMatrixWorld(); } if (g.skyTo) g.skyTo(0.5); if (g.car) g.car.visible = false; } }
   return g._ren.call(this, sc, c); }; }
 if (free) { const [, , h, b, p, fov] = a, y = Math.max(0, g.world.height(x, z)), B = b * Math.PI / 180, P = p * Math.PI / 180;
  g._v = [x, y + h, z, Math.sin(B) * Math.cos(P), Math.sin(P), -Math.cos(B) * Math.cos(P), fov]; }
 else { if (g.car) g.car.visible = true; if (a[2] !== undefined) g.vehicle.place(g.vehicle.pos.x, g.vehicle.pos.z, a[2] * Math.PI / 180); }
 await sleep(wait * 1000);
 const quiet = () => { const W = g.world, Q = g.roads; return !(W.jobs && W.jobs.length) && !(Q.queue && Q.queue.length) && [...Q.chunks.values()].every(c => c.group); };
 for (let k = 0; k < 90 && !quiet(); k++) await sleep(1000);
 let url = null; for (let k = 0; k < 60 && !url; k++) { const n = g._n; await new Promise(r => requestAnimationFrame(() => { if (g._n !== n) url = R.domElement.toDataURL('image/png'); r(); })); }
 return url; }"""
async def main():
	os.makedirs(OUT, exist_ok=True)
	async with async_playwright() as pw:
		br = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
		pg = await br.new_page(viewport={'width': int(os.environ.get('VW', 1280)), 'height': int(os.environ.get('VH', 720))}); pg.set_default_timeout(0)
		pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
		if os.environ.get('INIT'): await pg.add_init_script(os.environ['INIT'])
		await pg.goto(os.environ.get('URL', 'http://127.0.0.1:4173/') + '?notrack&lang=en')
		for i in range(400):
			await pg.wait_for_timeout(1000)
			if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
		for i in range(120):
			await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
			if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
		await pg.add_style_tag(content='body > *:not(canvas) { visibility: hidden !important }')
		t = os.environ.get('TIER', '4'); await pg.evaluate(f"() => {{ const g = window.__game; g.S.gfx = {t}; if (g.setTier) g.setTier({t}, 'hand'); }}") # (builds before 6 Dec 2026 have no setTier: INIT sets their stored level)
		if os.environ.get('CAR'): await pg.evaluate("c => window.__game.selectCar(c)", os.environ['CAR']); await pg.wait_for_timeout(8000)
		for s in ASK:
			name, _, rest = s.partition(':'); u = await pg.evaluate(JS, [[float(v) for v in rest.split(',')], float(os.environ.get('WAIT', '25'))])
			if u: open(f'{OUT}/{name}.png', 'wb').write(base64.b64decode(u.split(',')[1]))
			print(name, bool(u), flush=True)
		await br.close()
asyncio.run(main())
