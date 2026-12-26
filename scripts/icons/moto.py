# Pictures of a motorcycle in its poses: npx vite --port 5173, then python3 scripts/icons/moto.py OUT.jpg [id]
import asyncio, sys, cv2, numpy as np
from playwright.async_api import async_playwright
P = [dict(yaw=-1.57), dict(yaw=-0.7), dict(yaw=2.6, soft=1), dict(yaw=-1.57, soft=1, thr=1), dict(yaw=0.15, lean=0.6, steer=0.1, el=0.05), dict(yaw=2.9, lean=-0.6, steer=-0.12), dict(yaw=-1.57, pitch=0.55, wl=1, thr=1, front=-0.1), dict(yaw=-1.2, air=1, front=-0.11, rear=-0.11, y=0.9, soft=1), dict(yaw=-0.6, steer=0.5, front=0.12, rear=0.12, brk=1), dict(yaw=-1.57, wt=1, thr=.7), dict(yaw=-1.57, wt=-1, thr=.7), dict(yaw=-1.57, wt=1, air=1, front=-.11, rear=-.11, y=.8), dict(yaw=-1.3, walk=1, step=.02), dict(yaw=-1.3, walk=1, step=.5), dict(yaw=-0.4, walk=1, step=.75)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        g = await b.new_page(viewport={'width': 640, 'height': 480}); g.on('pageerror', lambda e: print('PAGEERROR', e)); g.on('console', lambda m: m.type in ('error', 'warning') and print(m.text[:200]))
        await g.goto('http://127.0.0.1:5173/scripts/icons/moto.html'); await g.wait_for_function('window.ready === true', timeout=60000); im = []
        for s in P:
            await g.evaluate('([i, s]) => window.pose(i, s)', [sys.argv[2] if len(sys.argv) > 2 else 'ktm300', s]); im.append(cv2.imdecode(np.frombuffer(await g.screenshot(type='jpeg', quality=90), np.uint8), 1))
        cv2.imwrite(sys.argv[1], np.vstack([np.hstack(im[i:i + 3]) for i in range(0, len(im), 3)])); await b.close()
asyncio.run(main())
