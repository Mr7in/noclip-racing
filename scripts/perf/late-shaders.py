# late-shaders.py : programs compiled or first used on the frame (over 12 ms) during the benchmark drive, with the mesh, its material and the nearest key
# (dev server on :5173, TIER). Lines with `diff` are compiles; none is right (22 Dec 2026).
import asyncio,sys,json,os
from playwright.async_api import async_playwright
URL='http://127.0.0.1:5173/'
HOOK="""() => { const g=window.__game,R=g.renderer,L=window.__L=[];window.__S.push(['run',+(performance.now()/1000).toFixed(1),R.info.programs.filter(p=>/charge-sheet/.test(p.cacheKey)).length]); const t00=performance.now(); const o=R.renderBufferDirect;
 const path=x=>{const p=[];for(let q=x;q;q=q.parent)p.push(q.name||q.type+(q.userData&&Object.keys(q.userData).length?JSON.stringify(Object.keys(q.userData)).slice(0,60):''));return p.slice(0,5).join(' < ')};
 const near=k=>{const A=k.split(',');let b=null,bd=1e9;for(const p of R.info.programs){if(p.cacheKey===k||(/charge-sheet|parked-paint/.test(k)&&p.cacheKey.split(',').pop()!==k.split(',').pop()))continue;const B=p.cacheKey.split(',');if(B.length!==A.length||B[0]!==A[0])continue;let d=[];for(let i=0;i<A.length;i++)if(A[i]!==B[i])d.push(i+':'+B[i].slice(0,40)+'=>'+A[i].slice(0,40));if(d.length<bd){bd=d.length;b=d}}return b?b.slice(0,8).join(' ; '):'none'};
 const ca=R.compileAsync;window.__C=[];R.compileAsync=function(o,cam,sc){const n=new Set(R.info.programs.map(p=>p.cacheKey));const r=ca.call(this,o,cam,sc);const nw=R.info.programs.filter(p=>!n.has(p.cacheKey));window.__C.push([+((performance.now()-t00)/1000).toFixed(1),o.type+' '+(o.material?(o.material.type||'arr')+o.material.uuid.slice(0,6):''),o.receiveShadow,o.userData.rw,nw.map(p=>p.cacheKey.split(',').slice(-5).join(',').slice(0,90))]);return r;};
 R.renderBufferDirect=function(c,s,geo,m,obj,gr){const had=k0=>1;const n=R.info.programs.length,a=performance.now();o.call(this,c,s,geo,m,obj,gr);const d=performance.now()-a;const k=R.info.programs.length-n;
  if(k||d>12)L.push({t:+((a-t00)/1000).toFixed(1),ms:+d.toFixed(1),neu:k,mat:m.type+'|'+(m.name||'')+'|v'+m.version+(m.transparent?' transp':'')+(m.map?' map':'')+(m.vertexColors?' vc':'')+(m.side?' side'+m.side:''),inst:!!obj.isInstancedMesh,ic:!!obj.instanceColor,rs:obj.receiveShadow,uu:m.uuid.slice(0,6),rw:obj.userData.rw+' rv '+obj.userData.rv+' mask '+obj.layers.mask+' cam '+c.layers.mask+' q '+JSON.stringify(window.__TR||0),cam:c.type,target:!!R.getRenderTarget(),obj:path(obj),geo:Object.keys(geo.attributes).join(','),lights:obj.receiveShadow,key:k?near(R.info.programs[R.info.programs.length-1].cacheKey):'',obc:(m.customProgramCacheKey&&String(m.customProgramCacheKey()).slice(0,80))});}; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':640,'height':360}); await pg.goto(URL+'?notrack')
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("()=>{if(window.__game)window.__game.loadBudget=400;return !!(window.__game&&window.__game.world&&window.__game.world.ready&&!window.__game.spawning)}"):break
        await pg.evaluate("(S)=>{const g=window.__game;g.loadBudget=0;const R=g.renderer,ren=R.render;let n=0;R.render=function(sc,cam){if(sc===g.scene&&(n++%S))return;return ren.call(this,sc,cam)}}",10)
        await pg.evaluate("()=>{const R=window.__game.renderer,ca=R.compileAsync;window.__S=[];R.compileAsync=function(o,c,s){const n=R.info.programs.length;const r=ca.call(this,o,c,s);const m=o.material;if(m&&m.customProgramCacheKey&&String(m.customProgramCacheKey()).startsWith('charge'))window.__S.push([+(performance.now()/1000).toFixed(1),R.info.programs.filter(p=>/charge-sheet/.test(p.cacheKey)).map(p=>p.cacheKey.split(',').slice(-7,-1).join(',')),o.visible,o.castShadow,o.receiveShadow,o.parent&&o.parent.visible,R.info.programs.length-n]);return r}}")
        await pg.evaluate("()=>window.__game.benchStart(%s)"%os.environ.get('TIER','1'))
        for i in range(300):
            await pg.wait_for_timeout(500)
            if await pg.evaluate("()=>window.__game.bench.state")=='run':break
        await pg.evaluate(HOOK)
        for i in range(400):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("()=>window.__game.bench.state")!='run':break
        for x in json.loads(await pg.evaluate("()=>JSON.stringify(window.__L)")): 
            if x['neu']: print(x['t'],x['ms'],x['mat'],x['obj'][:60],'| rs',x['rs'],x['uu'],'rw',x['rw']); print('     diff',x['key'])
        for x in json.loads(await pg.evaluate('()=>JSON.stringify(window.__C)')): None if x[4] or any(abs(x[0]-t)<1.2 for t in (9.7,20,34.2,45)) else None
        print('sheet warms',await pg.evaluate('()=>JSON.stringify(window.__S)'), 'reveal', await pg.evaluate('()=>window.__game.renderer.info.programs.length'))
        await b.close()
asyncio.run(main())
