import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {widthFn} from '../../src/road-profile.js';
export const project=(x,z,a,b)=>{
  const dx=b[0]-a[0], dz=b[1]-a[1], l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
  return {t,d:Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)};
};
export function triangle(v,i){
  const p=i.map(k=>[v[2*k],v[2*k+1]]);
  if(p.some(a=>!a.every(Number.isFinite))) return null;
  const area=Math.abs((p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[2][0]-p[0][0])*(p[1][1]-p[0][1]))/2;
  return {p,area,x:p.reduce((s,a)=>s+a[0],0)/3,z:p.reduce((s,a)=>s+a[1],0)/3};
}
const read=p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const round=v=>Math.round(v*100)/100;
const args=process.argv.slice(2);
if (args.includes('--scan')) {
 const out=args.find(x=>x.startsWith('--out='))?.slice(6)||'.cache/sweep/quality';
 const bridgePath=args.find(x=>x.startsWith('--bridges='))?.slice(10)||'.cache/sweep/bridges.json';
 const paintPath=args.find(x=>x.startsWith('--paint='))?.slice(8)||'paint-review.json';
 const bridge=read(bridgePath), paint=read(paintPath);
 const dc=read('public/deckext.json').chunks||{}, wf=read('public/walkfix.json');
 const chunks=new Map(), buckets=new Map(), all=[];
 for(const file of readdirSync('public/city').filter(x=>/^pk_o_.*\.txt$/.test(x)).sort()){
   for(const line of readFileSync(join('public/city',file),'utf8').split(/\r?\n/)){
     if(!line)continue;
     const tab=line.indexOf('\t'), key=line.slice(0,tab), d=JSON.parse(line.slice(tab+1));
     if(dc[key]) for(const [k,v] of Object.entries(dc[key])) if(k!=='chk'&&k!=='cx')d[k]=v;
     chunks.set(key,d);
     for(const w of d.w||[]){
       if(w[0]>3||w[10])continue;
       const f=w[7], ys=w[9], width=widthFn(w);let s=w[11]?.[1]||0;
       for(let i=0;i+3<f.length;i+=2){
         const a=f.slice(i,i+2),b=f.slice(i+2,i+4),L=Math.hypot(b[0]-a[0],b[1]-a[1]);
         if(L<0.01)continue;
         const seg={a,b,way:w[12],kind:w[0],level:w[4],h0:ys?.[i/2],h1:ys?.[i/2+1],hw:Math.min(width?width(s):w[1],width?width(s+L):w[1])/2};
         s+=L;all.push(seg);
         const pad=Math.max(2,seg.hw);
         for(let gx=Math.floor((Math.min(a[0],b[0])-pad)/25);gx<=Math.floor((Math.max(a[0],b[0])+pad)/25);gx++)
         for(let gz=Math.floor((Math.min(a[1],b[1])-pad)/25);gz<=Math.floor((Math.max(a[1],b[1])+pad)/25);gz++){
           const key=gx+','+gz;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(seg);
         }
       }
     }
   }
 }
 if(!chunks.size)throw Error('Missing packed city');
 const near=(x,z)=>buckets.get(Math.floor(x/25)+','+Math.floor(z/25))||[];
 const findings=[], counts={chunks:chunks.size,segments:all.length,triangles:0,junctions:0,walkfixApplied:0,walkfixStale:0,degenerateTriangles:0};
 const push=(category,type,x,z,details)=>findings.push({category,type,x:round(x),z:round(z),E:round(x+542000),N:round(6589000-z),status:'review',...details});
 for(const b of bridge){
   const here=near(b.x,b.z).map(s=>({...project(b.x,b.z,s.a,s.b),s}));
   const own=here.filter(a=>a.s.way===b.way&&a.s.level===1).sort((a,b)=>a.d-b.d)[0];
   let evidence='Inspect rendered deck and LiDAR';
   if(b.type==='end-free'){
     const y=own&&Number.isFinite(own.s.h0)&&Number.isFinite(own.s.h1)?own.s.h0+own.t*(own.s.h1-own.s.h0):null;
     const joins=here.filter(a=>a.s.way!==b.way&&a.d<=1.5&&Number.isFinite(a.s.h0)&&Number.isFinite(a.s.h1)&&y!==null)
       .map(a=>({...a,dy:Math.abs(y-(a.s.h0+a.t*(a.s.h1-a.s.h0)))})).sort((a,b)=>a.dy-b.dy);
     if(joins[0]?.dy<=0.35)evidence='Nearby road segment agrees within '+round(joins[0].dy)+' m; possible false positive, verify connection';
     else if(joins.length)evidence='Nearby segment height differs '+round(joins[0].dy)+' m; check grade separation';
     else evidence='No profiled continuation within 1.5 m; inspect road end';
   }
   if(b.way===36160 && readFileSync('src/harbour.js','utf8').includes('DROP_WAYS.add( 36160 )')) evidence='Known runtime override: Muuga passenger gangway removed (harbour.js). Packed-map flag remains; re-drive to confirm.';
   push('bridge',b.type,b.x,b.z,{way:b.way,value:b.worst,unit:b.type==='span'?'m':b.type==='end-free'?'':b.type==='end-air'?'m':'%',severity:b.kind===1?'high':'medium',evidence});
 }
 for(const [key,d] of chunks){
   const patch=wf[key],valid=patch?.chk?.every((n,i)=>n===[d.w?.length||0,d.a?.length||0,d.sw?.i?.length||0,d.swa?.i?.length||0][i]);
   if(patch)counts[valid?'walkfixApplied':'walkfixStale']++;
   for(const nm of ['sw','swa']){
     const mesh=d[nm]; if(!mesh)continue;
     const drop=new Set(valid?patch[nm]||[]:[]);
     const edgeSeen=new Map();
     for(let i=0;i<mesh.i.length;i+=3){
       if(drop.has(i/3))continue;
       counts.triangles++;
       const ids=mesh.i.slice(i,i+3),t=triangle(mesh.v,ids);
       if(!t){throw Error('Invalid sidewalk index in '+key+' '+nm+':'+i/3);} if(t.area<0.00001){counts.degenerateTriangles++;continue;}
       const hit=near(t.x,t.z).filter(s=>s.level===0&&s.kind<=2&&s.hw>=1.8).map(s=>({...project(t.x,t.z,s.a,s.b),s})).filter(a=>a.t>0.02&&a.t<0.98&&a.d<a.s.hw-1.0).sort((a,b)=>a.d-b.d)[0];
       if(hit&&t.area>=1)push('sidewalk','carriageway-overlap',t.x,t.z,{chunk:key,element:nm+':'+i/3,way:hit.s.way,value:round(hit.s.hw-hit.d),unit:'m',severity:'medium',evidence:'Packed pavement centroid inside nominal lane footprint; verify photo and runtime height'});
       for(let j=0;j<3;j++){
         const a=ids[j],b=ids[(j+1)%3], k=a<b?a+','+b:b+','+a;
         edgeSeen.set(k,(edgeSeen.get(k)||0)+1);
       }
     }
     for(const [edge,n] of edgeSeen){
       if(n!==1)continue;
       const [a,b]=edge.split(',').map(Number),x=(mesh.v[2*a]+mesh.v[2*b])/2,z=(mesh.v[2*a+1]+mesh.v[2*b+1])/2;
       const l=Math.hypot(mesh.v[2*a]-mesh.v[2*b],mesh.v[2*a+1]-mesh.v[2*b+1]);if(l<1)continue;
       const hit=near(x,z).find(s=>s.level===0&&s.kind<=2&&s.hw>=2&&(()=>{let p=project(x,z,s.a,s.b);return p.t>0.05&&p.t<0.95&&p.d<s.hw-1.2})());
       if(hit)push('kerb','boundary-in-lane',x,z,{chunk:key,element:nm+':'+edge,way:hit.way,value:round(l),unit:'m',severity:'medium',evidence:'Pavement boundary near lane core; check whether raised in rendered game'});
     }
   }
   const J=d.j||[];
   for(let i=0;i+4<J.length;i+=5){
     counts.junctions++;
     const [x,z,r,y,level]=J.slice(i,i+5);
     const matches=near(x,z).filter(s=>s.level===level&&Number.isFinite(s.h0)&&Number.isFinite(s.h1)).map(s=>({...project(x,z,s.a,s.b),s})).filter(a=>a.d<=0.75);
     const ways=new Set(matches.map(a=>a.s.way));if(ways.size<2)continue;
     const delta=Math.max(...matches.map(a=>Math.abs(y-(a.s.h0+a.t*(a.s.h1-a.s.h0)))));
     if(delta>0.35)push('intersection','height-disagreement',x,z,{chunk:key,way:[...ways].join(','),value:round(delta),unit:'m',severity:delta>0.8?'high':'medium',evidence:'Packed junction disc differs from nearby same-level profiles. Check runtime override and LiDAR'});
   }
 }
 const wanted=new Set(paint.review.flatMap(p=>[p.id,p.other])), polygons=new Map();
 for(const pack of read('public/paint/index.json').packs){
   for(const [key,c] of Object.entries(read('public/paint/'+pack+'.json'))){
     for(const [i,q] of c.q.entries()){
       const id=key+'/q'+i;
       if(wanted.has(id))polygons.set(id,q.map(v=>v/100));
     }
   }
 }
 for(const p of paint.review)push('paint','polygon-overlap',...p.pos,{element:p.id+' / '+p.other,polygons:[polygons.get(p.id),polygons.get(p.other)],value:p.coveragePct,unit:'%',severity:'low',evidence:'Orthophoto review required; no deletion based on overlap alone'});
 const city=read('scripts/city.json');
 const report={at:new Date().toISOString(),city:city.version,counts,findings};
 mkdirSync(out,{recursive:true});writeFileSync(join(out,'findings.json'),JSON.stringify(report));
 console.log(counts,Object.fromEntries([...new Set(findings.map(f=>f.category))].map(k=>[k,findings.filter(f=>f.category===k).length])));
}
