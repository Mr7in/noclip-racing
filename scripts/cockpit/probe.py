# Close-ups of the instrument binnacles and picked points on them. Needs `npx vite --port 5199`.
#   python3 scripts/cockpit/probe.py shot id,id /tmp/out_ '{"fov":34}'        pictures with a 100 px grid
#   python3 scripts/cockpit/probe.py pick id '[[x,y],...]' '{"fov":34}'       points in the body frame
import sys,json,base64,asyncio,io
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw
async def main():
  mode=sys.argv[1]
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg=await b.new_page(viewport={'width':800,'height':450}); pg.on('pageerror',lambda e:print('E',e))
    await pg.goto('http://localhost:5199/scripts/cockpit/probe.html'); await pg.wait_for_function('window.ready',timeout=180000)
    if mode=='shot':
      ids=sys.argv[2].split(','); pre=sys.argv[3]; opt=json.loads(sys.argv[4]) if len(sys.argv)>4 else {}
      per=json.loads(sys.argv[5]) if len(sys.argv)>5 else {}
      for i in ids:
        o=dict(opt); o.update(per.get(i,{}))
        u=await pg.evaluate(f"shot('{i}',{json.dumps(o)})")
        if not u: print('no steer',i); continue
        im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')
        if not o.get('nogrid'):
          d=ImageDraw.Draw(im)
          for x in range(100,800,100): d.line([(x,0),(x,450)],fill=(255,255,0),width=1); d.text((x+2,2),str(x),fill=(255,255,0))
          for y in range(50,450,50): d.line([(0,y),(800,y)],fill=(255,255,0),width=1); d.text((2,y+2),str(y),fill=(255,255,0))
          d.text((720,430),i,fill=(0,255,0))
        im.save(f'{pre}{i}.jpg',quality=88)
        print(i,json.dumps(await pg.evaluate(f"info('{i}')")),flush=True)
    elif mode=='rect':
      # rect '{"id":{"r":[x0,y0,x1,y1],"mode":"N",...}}' '{"fov":34}': panels for src/cockpit-dash.json
      spec=json.loads(sys.argv[2]); opt=sys.argv[3] if len(sys.argv)>3 else '{}'; out={}
      for i,o in spec.items():
        await pg.evaluate(f"shot('{i}',{opt})")
        r=await pg.evaluate(f"rect({json.dumps(o['r'])},{json.dumps(o)})")
        if 'err' in r: print('!!',i,r,file=sys.stderr); continue
        out[i]=r
      print(json.dumps(out))
    else:
      i=sys.argv[2]; pts=sys.argv[3]; opt=sys.argv[4] if len(sys.argv)>4 else '{}'
      await pg.evaluate(f"shot('{i}',{opt})")
      for r in await pg.evaluate(f"pick({pts})"): print(json.dumps(r))
    await b.close()
asyncio.run(main())
