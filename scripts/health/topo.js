// In-page part of lidar-diff.py: the top drawn surface (height + material) and the drivable surface on a 1 m grid, HALF metres round x,z
const R=g.roads, W=g.world, M=R.mats; const names=Object.keys(M); const mi=new Map(names.map((k,i)=>[M[k],i]));
const X0=x-HALF, Z0=z-HALF, N=HALF*2; const top=new Float32Array(N*N).fill(-999), cls=new Int16Array(N*N).fill(-1);
let nm=0, nt=0; g.scene.updateMatrixWorld(true);
g.scene.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh||!o.visible||!o.geometry||!o.geometry.attributes.position) return;
 let vis=true; for(let q=o;q;q=q.parent) if(!q.visible) vis=false; if(!vis) return;
 const geo=o.geometry; if(!geo.boundingBox) geo.computeBoundingBox(); const e=o.matrixWorld.elements; const bb=geo.boundingBox;
 if(Math.abs(e[0]-1)>1e-3||Math.abs(e[5]-1)>1e-3||Math.abs(e[10]-1)>1e-3||Math.abs(e[1])>1e-3||Math.abs(e[2])>1e-3) return; // only unrotated world meshes
 if(bb.max.x+e[12]<X0||bb.min.x+e[12]>X0+N||bb.max.z+e[14]<Z0||bb.min.z+e[14]>Z0+N) return; if(bb.max.x-bb.min.x>3000) return;
 const p=geo.attributes.position, I=geo.index?geo.index.array:null, cnt=I?I.length:p.count; const mat=Array.isArray(o.material)?o.material[0]:o.material; let c=mi.has(mat)?mi.get(mat):(p.count===2601?-2:-3); nm++;
 const ax=p.array, st=p.isInterleavedBufferAttribute?p.data.stride:3, of=p.isInterleavedBufferAttribute?p.offset:0, arr=p.isInterleavedBufferAttribute?p.data.array:ax;
 const V=i=>[arr[i*st+of]+e[12],arr[i*st+of+1]+e[13],arr[i*st+of+2]+e[14]];
 for(let t=0;t+2<cnt;t+=3){ const a=V(I?I[t]:t),b=V(I?I[t+1]:t+1),cc=V(I?I[t+2]:t+2);
  const mx=Math.max(X0,Math.min(a[0],b[0],cc[0])),Mx=Math.min(X0+N-1,Math.max(a[0],b[0],cc[0])),mz=Math.max(Z0,Math.min(a[2],b[2],cc[2])),Mz=Math.min(Z0+N-1,Math.max(a[2],b[2],cc[2])); if(mx>Mx||mz>Mz) continue;
  const d=(b[2]-cc[2])*(a[0]-cc[0])+(cc[0]-b[0])*(a[2]-cc[2]); if(Math.abs(d)<1e-9) continue; nt++;
  for(let xi=Math.ceil(mx-X0);xi<=Math.floor(Mx-X0);xi++) for(let zi=Math.ceil(mz-Z0);zi<=Math.floor(Mz-Z0);zi++){ const px=X0+xi,pz=Z0+zi;
   const u=((b[2]-cc[2])*(px-cc[0])+(cc[0]-b[0])*(pz-cc[2]))/d, v=((cc[2]-a[2])*(px-cc[0])+(a[0]-cc[0])*(pz-cc[2]))/d, w=1-u-v; if(u<-1e-6||v<-1e-6||w<-1e-6) continue;
   const h=a[1]*u+b[1]*v+cc[1]*w, k=zi*N+xi; if(h>top[k]){top[k]=h;cls[k]=c;} } } });
const drv=new Float32Array(N*N), sf=new Uint8Array(N*N);
for(let zi=0;zi<N;zi++) for(let xi=0;xi<N;xi++){ const k=zi*N+xi; drv[k]=W.ground(X0+xi,Z0+zi,1e4); sf[k]=R.surface(X0+xi,Z0+zi)?1:0; }
const r=a=>Array.from(a,v=>Math.round(v*100)/100);
return {names,nm,nt,N,X0,Z0,top:r(top),cls:Array.from(cls),drv:r(drv),sf:Array.from(sf)};
