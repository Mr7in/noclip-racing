// golf4 tail lamps (15 Dec 2026): run on public/models/golf4.glb as built: node scripts/models/golf4-lamps.mjs in.glb out.glb
// golf4: the tail lamps' lens and indicator triangles (Golf4_sho white, Golf4_FR / FL orange) become one red lens material
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
function invert(m){ const a=m, o=new Array(16); const [a00,a01,a02,a03,a10,a11,a12,a13,a20,a21,a22,a23,a30,a31,a32,a33]=a;
 const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
 const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
 o[0]=(a11*b11-a12*b10+a13*b09)*d;o[1]=(a02*b10-a01*b11-a03*b09)*d;o[2]=(a31*b05-a32*b04+a33*b03)*d;o[3]=(a22*b04-a21*b05-a23*b03)*d;o[4]=(a12*b08-a10*b11-a13*b07)*d;o[5]=(a00*b11-a02*b08+a03*b07)*d;o[6]=(a32*b02-a30*b05-a33*b01)*d;o[7]=(a20*b05-a22*b02+a23*b01)*d;o[8]=(a10*b10-a11*b08+a13*b06)*d;o[9]=(a01*b08-a00*b10-a03*b06)*d;o[10]=(a30*b04-a31*b02+a33*b00)*d;o[11]=(a21*b02-a20*b04-a23*b00)*d;o[12]=(a11*b07-a10*b09-a12*b06)*d;o[13]=(a00*b09-a01*b07+a02*b06)*d;o[14]=(a31*b01-a30*b03-a32*b00)*d;o[15]=(a20*b03-a21*b01+a22*b00)*d; return o; }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const doc = await io.read(process.argv[2]); const root = doc.getRoot(), buf = root.listBuffers()[0];
const lens = doc.createMaterial('taillamp').setBaseColorFactor([0.42,0.015,0.02,1]).setMetallicFactor(0.1).setRoughnessFactor(0.3).setEmissiveFactor([0.05,0,0]);
const amber = doc.createMaterial('taillamp_ind').setBaseColorFactor([0.30,0.03,0.025,1]).setMetallicFactor(0.1).setRoughnessFactor(0.2);
for (const n of root.listNodes()) { if (n.getName() !== 'body') continue; const W = n.getWorldMatrix(), mesh = n.getMesh();
  const w = v => [0,1,2].map(k => W[k]*v[0]+W[4+k]*v[1]+W[8+k]*v[2]+W[12+k]);
  for (const p of mesh.listPrimitives()) { const nm = p.getMaterial().getName(); if (!/^(Golf4_(sho|FR|FL)|black)$/.test(nm) || p.getMode() !== 4) continue;
    const P = p.getAttribute('POSITION'), I = p.getIndices(), keep = [], move = [], a=[], b=[], c=[];
    for (let t = 0; t < I.getCount(); t += 3) { const ii=[I.getScalar(t),I.getScalar(t+1),I.getScalar(t+2)]; P.getElement(ii[0],a);P.getElement(ii[1],b);P.getElement(ii[2],c);
      const A=w(a),B=w(b),C=w(c), m=[0,1,2].map(k=>(A[k]+B[k]+C[k])/3);
      (( nm === 'black' ? Math.abs(m[0])>0.5 && Math.abs(m[0])<0.8 && m[1]>0.7 && m[1]<0.92 && m[2]<-1.9 : Math.abs(m[0])>0.45 && m[1]>0.6 && m[1]<1.0 && m[2]<-1.85 ) ? move : keep).push(...ii); }
    if (!move.length) continue;
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(buf));
    const q = doc.createPrimitive().setMaterial(nm === 'Golf4_sho' ? lens : amber).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(move)).setBuffer(buf));
    for (const s of p.listSemantics()) q.setAttribute(s, p.getAttribute(s));
    mesh.addPrimitive(q); console.log(nm, 'moved', move.length/3, 'kept', keep.length/3);
  } }
// the lamps' upper half had no lens (the kit's other trims carried it): the cabin showed through as dark shards. A dark red
// back plate behind each lamp closes it; the rear white strip (material_0, the reversing lamp) becomes clear glass, not paper white
{
  const back = doc.createMaterial('lampback').setBaseColorFactor([0.16,0.008,0.012,1]).setMetallicFactor(0).setRoughnessFactor(0.35).setDoubleSided(true);
  const rev = doc.createMaterial('taillamp_rev').setBaseColorFactor([0.55,0.5,0.5,1]).setMetallicFactor(0.1).setRoughnessFactor(0.3);
  for (const n of root.listNodes()) { if (n.getName() !== 'body') continue;
    const W = n.getWorldMatrix(), inv = invert(W), L = v => [0,1,2].map(k => inv[k]*v[0]+inv[4+k]*v[1]+inv[8+k]*v[2]+inv[12+k]);
    // the shell's surface from behind over each lamp (every triangle of the body, world frame): a grid of hits, the plate
    // follows it 2 cm in; where a ray goes into the cabin (z past -1.75: the hole) the plate takes its neighbours' depth
    const tris = [];
    for (const p of n.getMesh().listPrimitives()) { if (p.getMode() !== 4 || p.getMaterial().getAlphaMode() === 'BLEND') continue; const P = p.getAttribute('POSITION'), I = p.getIndices(), a=[];
      for (let t = 0; t < I.getCount(); t += 3) { const T = [0,1,2].map(j => { P.getElement(I.getScalar(t+j), a); return [0,1,2].map(k => W[k]*a[0]+W[4+k]*a[1]+W[8+k]*a[2]+W[12+k]); });
        if (Math.min(T[0][2],T[1][2],T[2][2]) < -1.0 && Math.max(T[0][1],T[1][1],T[2][1]) > 0.6) { T.m = p.getMaterial().getName(); tris.push(T); } } }
    const hitZ = (x, y) => { let best = null, bm = ''; for (const T of tris) { const [A,B,C] = T; // ray from z = -9 along +z
        const d1 = (B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]); if (Math.abs(d1) < 1e-12) continue;
        const u = ((x-A[0])*(C[1]-A[1])-(C[0]-A[0])*(y-A[1]))/d1, v = ((B[0]-A[0])*(y-A[1])-(x-A[0])*(B[1]-A[1]))/d1;
        if (u < 0 || v < 0 || u+v > 1) continue; const z = A[2]+u*(B[2]-A[2])+v*(C[2]-A[2]); if (best === null || z < best) { best = z; bm = T.m; } } return { z: best, m: bm }; };
    const NX = 28, NY = 20, X0 = 0.47, X1 = 0.80, Y0 = 0.69, Y1 = 0.94, pos = [], idx = [];
    for (const s of [1,-1]) {
      const Z = [], K = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const h = hitZ(s*(X0+(X1-X0)*i/NX), Y0+(Y1-Y0)*j/NY);
        const lamp = /^(taillamp|Golf4_RR)/.test(h.m), hole = h.z !== null && ! lamp && h.m !== 'paint' && h.z > -1.9;
        Z.push(lamp ? h.z : null); K.push(lamp || hole); }
      for (let pass = 0; pass < 20; pass++) for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = j*(NX+1)+i; if (Z[k] !== null) continue; const nb = [[1,0],[-1,0],[0,1],[0,-1]].map(([a,b]) => (i+a>=0&&i+a<=NX&&j+b>=0&&j+b<=NY) ? Z[(j+b)*(NX+1)+i+a] : null).filter(v => v !== null && v !== undefined); if (nb.length) Z[k] = Math.max(...nb); }
      const b = pos.length/3;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pos.push(...L([s*(X0+(X1-X0)*i/NX), Y0+(Y1-Y0)*j/NY, (Z[j*(NX+1)+i] ?? -1.95) + 0.02]));
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const c = j*(NX+1)+i, a = b+c; if ( K[c] && K[c+1] && K[c+NX+1] && K[c+NX+2] ) idx.push(a, a+1, a+NX+1, a+1, a+NX+2, a+NX+1); }
    }
    const prim = doc.createPrimitive().setMaterial(back)
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(Array(pos.length/3).fill(0).flatMap(()=>{ const z=[inv[8],inv[9],inv[10]]; const l=Math.hypot(...z); return z.map(v=>-v/l); }))).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buf));
    n.getMesh().addPrimitive(prim);
    for (const p of n.getMesh().listPrimitives()) if (p.getMaterial().getName() === 'material_0' && p.getMode() === 4) {
      const P = p.getAttribute('POSITION'), v = []; P.getElement(0, v); const z = W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14];
      if (z < -1.5) { p.setMaterial(rev); console.log('rear material_0 -> taillamp_rev'); } }
  } }
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(process.argv[3], doc);
