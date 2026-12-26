# bake-tex.py : the hand-built places' painted textures as files (the place constitution, article 5; src/place-tex.js).
# Each place module that has such textures exports BAKE (dev only): () => { 'place/name': painter }, a painter returning a canvas. This asks the game's
# dev server (:5173, URL) to paint each, and writes public/tex/<place>/<name>.webp, the half-size <name>_s.webp for the light levels, and
# src/place-tex.json (size and the painter's hash: the game's dev console says so when a painter changed after its file was made).
# Add a module's name to MODULES when it gets a BAKE.   python3 scripts/places/bake-tex.py
import asyncio, base64, json, os
from playwright.async_api import async_playwright
URL = os.environ.get('URL', 'http://127.0.0.1:5173/')
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
MODULES = ['vabaduse', 'railway', 'stops', 'linda', 't1-show', 'mural']
JS = """async (mods) => { const { painterHash } = await import('/src/place-tex.js'); const out = {};
 const enc = c => new Promise(r => c.toBlob(b => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }, 'image/webp', 0.9));
 for (const m of mods) { const B = (await import('/src/' + m + '.js')).BAKE(); for (const [name, fn] of Object.entries(B)) { const c = fn(), s = document.createElement('canvas'); s.width = Math.round(c.width / 2); s.height = Math.round(c.height / 2);
   const x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s.width, s.height); out[name] = { w: c.width, h: c.height, hash: painterHash(fn), full: await enc(c), small: await enc(s) }; } }
 return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200}); pg.set_default_timeout(0)
        await pg.goto(URL + '?notrack')
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!window.__game"): break
        R = await pg.evaluate(JS, MODULES); man = {}
        for name, r in sorted(R.items()):
            d = os.path.join(ROOT, 'public', 'tex', os.path.dirname(name)); os.makedirs(d, exist_ok=True)
            half = r['w'] * r['h'] > 400000 # a small texture has no half-size copy (place-tex.js: `s` in the manifest)
            for suf, key in (('', 'full'), ('_s', 'small')) if half else (('', 'full'),):
                f = os.path.join(ROOT, 'public', 'tex', name + suf + '.webp'); open(f, 'wb').write(base64.b64decode(r[key]))
            man[name] = {'w': r['w'], 'h': r['h'], 'hash': r['hash'], **({'s': 1} if half else {})}
            print(name, '%dx%d' % (r['w'], r['h']), round(len(r['full']) * 0.75 / 1024), 'kB' + (', half %d kB' % round(len(r['small']) * 0.75 / 1024) if half else ''))
        json.dump(man, open(os.path.join(ROOT, 'src', 'place-tex.json'), 'w'), indent=1, sort_keys=True); open(os.path.join(ROOT, 'src', 'place-tex.json'), 'a').write('\n')
        await b.close()
asyncio.run(main())
