// The street points beside a wall that the ground correction of walls.js reaches: [ way, kind, x, z, own height, correction, moved, x, z before ] (off-streets.py reads it)
import fs from 'node:fs';import path from 'node:path';import { prepWalls, sampleW } from "../../src/walls.js";
const WL=new Map(Object.entries(JSON.parse(fs.readFileSync('src/way-levels.json')).ways).map(([k,v])=>[+k,v]));
const on=(P,x,z)=>{let b=[0,9];for(let k=0;k+1<P.length;k++){const a=P[k],c=P[k+1],dx=c[0]-a[0],dz=c[1]-a[1],l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)),e=Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z);if(e<b[1])b=[a[2]+(c[2]-a[2])*t,e];}return b;};
const packs=new Map();const pk=(e,n)=>{const id=`w_${Math.floor(e/1000)}_${Math.floor(n/1000)}`;if(!packs.has(id))packs.set(id,fs.existsSync('public/walls/'+id+'.json')?JSON.parse(fs.readFileSync('public/walls/'+id+'.json')):{});return packs.get(id)[`${e}_${n}`];};
const out=[];
for(const f of fs.readdirSync('public/city').filter(f=>/^pk_o_.*\.txt$/.test(f)))for(const line of fs.readFileSync('public/city/'+f,'utf8').split('\n')){
 const t=line.indexOf('\t');if(t<0)continue;const K=line.slice(0,t).split('_').map(Number),ox=K[0]*250-501500,oz=596000-K[1]*250,wl=pk(ox+542000,6589000-oz);if(!wl)continue;
 const d=JSON.parse(line.slice(t+1)||'{}'),T=prepWalls(null,wl,ox,oz);
 for(const w of d.w||[]){if(w[0]>3||w[4]||!Array.isArray(w[9])||w.length<13)continue;const P=WL.get(w[12]);
  for(let k=0;k<w[9].length;k++){let x=w[7][2*k],z=w[7][2*k+1],y=w[9][k];if(P){const L=on(P,x,z);if(L[1]<1)y=L[0];}
   const m=T.moves&&T.moves.get(Math.round(x*100)*4194304+Math.round(z*100));if(m){x=m[0];z=m[1];}
   const cv=sampleW(T,T.CE,Math.max(-.5,Math.min(250.5,x-ox)),Math.max(-.5,Math.min(250.5,oz-z)),true);
   if(Math.abs(cv)>0.05)out.push([w[12],w[0],x,z,y,+cv.toFixed(2),m?1:0,w[7][2*k],w[7][2*k+1]]);}}}
fs.writeFileSync(process.argv[2],JSON.stringify(out));console.log(out.length);
