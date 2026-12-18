// Tallinn Racing. Run from repository root with Node 20+.
// node scripts/paint/paint-audit.mjs > paint-review.json
// node scripts/paint/paint-audit.mjs --sample --preview=paint-preview > sample.json
// Preview creates a NEW directory of changed files only. It never writes into public/paint.
// All indices are zero-based. Partial overlaps are review candidates only.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function area(p) {
  let a = 0;
  for (let i=0; i<p.length; i++) {
    const [x,y]=p[i], [u,v]=p[(i+1)%p.length];
    a += x*v-y*u;
  }
  return a/2;
}
function intersect(subject, clip) {
  let p = subject;
  for (let i=0; i<clip.length && p.length; i++) {
    const [a,b]=clip[i], [c,d]=clip[(i+1)%clip.length];
    const side=([x,y])=>(c-a)*(y-b)-(d-b)*(x-a);
    const out=[];
    let r=p.at(-1), u=side(r);
    for(const s of p) {
      const v=side(s);
      if ((u<0)!=(v<0)) out.push(r.map((x,j)=>x+(s[j]-x)*u/(u-v)));
      if (v>=0) out.push(s);
      r=s;
      u=v;
    }
    p=out;
  }
  return Math.abs(area(p));
}
function inspect(packs) {
  const exact=[], review=[], grid=new Map(), changed={};
  let shapes=0, eligible=0, chunks=0;
  for (const [file,pack] of Object.entries(packs)) {
    for (const [chunk,c] of Object.entries(pack)) {
      chunks++;
      const seen=new Map(), keep=[];
      for (const [idx,q] of c.q.entries()) {
        shapes++;
        const key=JSON.stringify(q), id=chunk+'/q'+idx;
        const x=q.filter((_,k)=>!(k%2)).reduce((a,b)=>a+b,0)*2/q.length;
        const z=q.filter((_,k)=>k%2).reduce((a,b)=>a+b,0)*2/q.length;
        const pos=[+(x/100).toFixed(2),+(z/100).toFixed(2)];
        if(seen.has(key)) {
          exact.push({file,pos,keep:seen.get(key),drop:id});
          changed[file]=pack;
          continue;
        }
        seen.set(key,id);
        keep.push(q);
        if(q.length!==8) continue;
        const p=Array.from({length:4},(_,j)=>q.slice(2*j,2*j+2));
        if(area(p)<0) p.reverse();
        const A=area(p);
        if(!A || !p.every(([a,b],j)=>{
          const [c,d]=p[(j+1)%4], [e,f]=p[(j+2)%4];
          return (c-a)*(f-b)>(d-b)*(e-a);
        })) continue;
        eligible++;
        const gx=Math.floor(x/1000), gz=Math.floor(z/1000);
        for(let i=gx-1;i<=gx+1;i++) for(let j=gz-1;j<=gz+1;j++) {
          for(const o of grid.get(i+'_'+j)||[]) {
            if(Math.hypot(x-o.x,z-o.z)>200) continue;
            const ratio=intersect(p,o.p)/Math.min(A,o.A);
            if(ratio>=0.5) review.push({pos,id,other:o.id,coveragePct:+(100*ratio).toFixed(1)});
          }
        }
        const g=gx+'_'+gz;
        if(!grid.has(g)) grid.set(g,[]);
        grid.get(g).push({x,z,p,id,A});
      }
      c.q=keep;
    }
  }
  return {report:{files:Object.keys(packs).length,chunks,shapes,eligible,exactCount:exact.length,
    reviewCount:review.length,exact,review},changed};
}
const root='public/paint';
const read=name=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'));
const names=read('index').packs.filter(name=>{
  if(!process.argv.includes('--sample')) return true;
  const [,e,n]=name.split('_').map(Number);
  return e>=536 && e<=546 && n>=6586 && n<=6589;
});
if(!names.length || !names.every(name=>/^q_\d+_\d+$/.test(name))) throw Error('Invalid pack list');
const {report,changed}=inspect(Object.fromEntries(names.map(name=>[name,read(name)])));
const out=process.argv.slice(2).find(a=>a.startsWith('--preview='));
if(out) {
  const dir=out.slice(10);
  mkdirSync(dir);
  for(const [name,pack] of Object.entries(changed)){
    const old=read(name);
    for(const [chunk,c] of Object.entries(old)){
      const keys=new Set(c.q.map(q=>JSON.stringify(q)));
      c.q=[...keys].map(s=>JSON.parse(s));
      if(JSON.stringify(c)!==JSON.stringify(pack[chunk])) throw Error('Unexpected change in '+chunk);
    }
    writeFileSync(join(dir,name+'.json'),JSON.stringify(pack)+'\n',{flag:'wx'});
  }
}
console.log(JSON.stringify(report,null,2));
if (process.argv.includes('--check') && report.exactCount) {
  console.error(report.exactCount, 'duplicate paint polygons');
  process.exitCode = 1;
}
