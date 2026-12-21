import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]); const v=[0,0,0];
for (const n of doc.getRoot().listNodes()) { const m=n.getMesh(); if(!m) continue; const w=n.getWorldMatrix(); const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; let t=0; const ms=new Set();
 for (const p of m.listPrimitives()){ ms.add(p.getMaterial()?.getName()); const pos=p.getAttribute('POSITION'); t+=(p.getIndices()?.getCount()||pos.getCount())/3; for(let i=0;i<pos.getCount();i++){pos.getElement(i,v); const q=[0,1,2].map(a=>w[a]*v[0]+w[4+a]*v[1]+w[8+a]*v[2]+w[12+a]); for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],q[a]);hi[a]=Math.max(hi[a],q[a]);}}}
 console.log(n.getName().slice(0,30).padEnd(30), (t|0).toString().padStart(6), [...ms].join('|').slice(0,40).padEnd(40), lo.map(x=>x.toFixed(1)).join(','), ' / ', hi.map(x=>x.toFixed(1)).join(','));
}
