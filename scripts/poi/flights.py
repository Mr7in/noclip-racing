# flights.py OUTDIR [index ...]: every viewpoint's flight as the game flies it (main.js updateCamera, game.cine): three frames
# (start, middle, end) in one strip per viewpoint, plus flights.json: how far the buildings let the camera out (k, 1 = free) and the heading.
# Needs public/city and vite on 5173. Used by /map/dev/?kiht=views (src/devviews.js).
import asyncio, base64, io, json, os, sys
from PIL import Image
from playwright.async_api import async_playwright
OUT = sys.argv[1]; V = json.load(open('src/poi-data.json'))['views']
IDX = [int(a) for a in sys.argv[2:]] or range(len(V))
W, H = 640, 360
JS = """async ([w, W, H]) => {
 const g = window.__game, T = window.__T || (window.__T = await import('/node_modules/three/build/three.module.js')), R = g.roads;
 const [name, x, z, y, lx, lz] = w, E = x + 542000, N = 6589000 - z;
 g.freeze = false; g.loadBudget = 400; await g.teleport(E, N);
 const ready = () => { const c = [...R.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < 425 && Math.abs(c.n0 + 125 - N) < 425); return c.length && c.every(c => c.group); };
 for (let k = 0; k < 500 && !ready(); k++) await new Promise(r => setTimeout(r, 200));
 await new Promise(r => setTimeout(r, 5000));
 g.freeze = true;
 const own = g.game.shots && g.game.shots[name], cam = g.camera, out = { k: [], pics: [], cam: [] };
 const gy = g.world.ground(x, z, y + 3), cy0 = Math.abs(gy - y) < 12 ? gy + 0.5 : y; out.gy = gy;
 const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx2 = cv.getContext('2d');
 const O = new T.Vector3(), D = new T.Vector3(), dx = lx - x, dz = lz - z, l = Math.hypot(dx, dz) || 1;
 if (g.car) g.car.visible = true;
 g.renderer.setSize(W, H, false);
 const domes = []; g.scene.traverse(o => { if (o.isMesh && o.geometry && o.material && o.material.side === 1) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 1000) domes.push(o); } }); // the sky goes with the camera (main.js does it every frame)
 out.domes = domes.length;
 for (const e of [0, 0.5, 1]) {
  cam.up.set(0, 1, 0); cam.aspect = W / H;
  if (own) { const m = (a, b) => a + (b - a) * e; cam.position.set(...[0, 1, 2].map(i => m(own.p0[i], own.p1[i]))); cam.lookAt(...[0, 1, 2].map(i => m(own.a0[i], own.a1[i]))); cam.fov = m(own.fov0, own.fov1); out.k.push(1); }
  else {
   const th = Math.atan2(-dx / l, -dz / l) + e * 1.9, wx = Math.sin(th), wz = Math.cos(th), Rr = 52 + e * 62, Hh = 6 + e * 36;
   O.set(x, cy0 + 4, z); D.set(wx * Rr, Hh - 4, wz * Rr); const full = D.length(); D.divideScalar(full);
   const hit = g.world.raycast(O, D, full + 4), k = hit ? Math.max(0.18, Math.min(1, (hit.distance - 3) / full)) : 1;
   const cx = x + wx * Rr * k, cz = z + wz * Rr * k;
   cam.position.set(cx, Math.max(cy0 + 4 + (Hh - 4) * k, g.world.ground(cx, cz, cy0 + 40) + 3.5), cz);
   cam.lookAt(x - wx * Rr * 0.5, cy0 + 8 + e * 8, z - wz * Rr * 0.5); cam.fov = 60; out.k.push(+k.toFixed(2));
  }
  out.cam.push([cam.position.x, cam.position.y, cam.position.z].map(v => +v.toFixed(1)));
  cam.near = 0.3; cam.far = 4000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  for (const o of domes) { o.position.copy(cam.position); o.updateMatrixWorld(); }
  g.renderer.render(g.scene, cam); cx2.drawImage(g.renderer.domElement, 0, 0, W, H);
  out.pics.push(cv.toDataURL('image/jpeg', 0.85));
 }
 return out;
}"""
async def main():
    os.makedirs(OUT, exist_ok=True); jf = f'{OUT}/flights.json'; res = json.load(open(jf)) if os.path.exists(jf) else {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for i in IDX:
            try: r = await asyncio.wait_for(pg.evaluate(JS, [V[i], W, H]), 240)
            except Exception as e: print('FAIL', i, V[i][0], str(e)[:200], flush=True); continue
            s = Image.new('RGB', (W * 3 + 8, H))
            for q, u in enumerate(r.pop('pics')): s.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))), (q * (W + 4), 0))
            s.save(f'{OUT}/{i}.webp', quality=72); res[str(i)] = r; json.dump(res, open(jf, 'w'))
            print(i, V[i][0], r['k'], 'ground', round(r['gy'], 1), 'data y', V[i][3], flush=True)
        await b.close()
asyncio.run(main())
