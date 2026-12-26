# look.py <id> "x,y,z>x,y,z[;fov]" ... : a baked landmark on its own (vite on :5173), one picture a view -> /tmp/look.jpg. Views in game metres, or
# "s,t,h>s,t,h" with FRAME="ux,uz,x,z" (the site's own axes, as town3.Frame).
import asyncio, os, sys, json, math, io
from PIL import Image
from playwright.async_api import async_playwright
ID = sys.argv[1]; FR = os.environ.get('FRAME')
def pt(p):
    a, b, c = map(float, p.split(','))
    if not FR: return [a, b, c]
    ux, uz, x, z = map(float, FR.split(',')); l = math.hypot(ux, uz); ux /= l; uz /= l; return [x + ux * a - uz * b, c, z + uz * a + ux * b]
V = [dict(a=pt(v.split(';')[0].split('>')[0]), b=pt(v.split(';')[0].split('>')[1]), f=float(v.split(';')[1]) if ';' in v else 60) for v in sys.argv[2:]]
JS = """async ([id, V]) => {
 const T = await import('/node_modules/.vite/deps/three.js').catch(() => import('three')), L = await import('/src/landmarks.js'), D = (await (await fetch('/src/landmarks-data.json')).json()).find(d => d.id === id);
 const [b, d] = L.parse(await (await fetch('/public/landmarks/' + id + '.bin?' + Math.random())).arrayBuffer());
 document.body.innerHTML = ''; const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1000, 600); document.body.style.margin = 0; document.body.append(r.domElement); r.shadowMap.enabled = true;
 const s = new T.Scene(); s.background = new T.Color(0x86b4dd); s.fog = new T.Fog(0xbfd3e2, 800, 4000); const g = new T.Group(); g.position.set(D.x, 0, D.z); s.add(g);
 for (const m of [b, d]) if (m.index.length) { const o = new T.Mesh(L.geometry(m, 0), L.material()); o.castShadow = o.receiveShadow = true; g.add(o); }
 const gr = new T.Mesh(new T.PlaneGeometry(300, 300), new T.MeshLambertMaterial({ color: 0x6f716f })); gr.rotation.x = -Math.PI / 2; gr.position.set(D.x, V.y, D.z); gr.receiveShadow = true; s.add(gr);
 const u = new T.DirectionalLight(0xffffff, 2.5); u.position.set(D.x + 20, 90, D.z + 65); u.target.position.set(D.x, 0, D.z); u.castShadow = true; u.shadow.mapSize.set(2048, 2048); Object.assign(u.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 250 }); u.shadow.bias = -.0006; s.add(u, u.target, new T.HemisphereLight(0xbcd4ee, 0x8a8a80, 1.6));
 window.__look = v => { const c = new T.PerspectiveCamera(v.f, 1000 / 600, .1, 2000); c.position.set(...v.a); c.lookAt(...v.b); r.render(s, c); return r.domElement.toDataURL('image/jpeg', .9); };
}"""
async def main():
    import base64
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); g = await b.new_page(viewport=dict(width=1000, height=600))
        g.on('pageerror', lambda e: print('PAGEERROR', e)); await g.goto('http://127.0.0.1:5173/privacy.html')
        await g.evaluate(JS.replace('V.y', os.environ.get('Y', '0')), [ID, V]); I = [Image.open(io.BytesIO(base64.b64decode((await g.evaluate('v => window.__look(v)', v)).split(',')[1]))) for v in V]; await b.close()
    c = 2 if len(I) > 1 else 1; S = Image.new('RGB', (1000 * c, 600 * math.ceil(len(I) / c)))
    for i, m in enumerate(I): S.paste(m, (i % c * 1000, i // c * 600))
    S.save('/tmp/look.jpg', quality=88)
asyncio.run(main())
