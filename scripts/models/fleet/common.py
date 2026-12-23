import trimesh,numpy as np,ctypes,io,os
from PIL import Image
L=ctypes.CDLL(os.path.dirname(os.path.abspath(__file__))+'/rast.so')
def load(f):
    """-> P (n,3,3) world, C (n,3,3) sRGB 0..1, M mat index, names, alpha, node index, nodes"""
    s=trimesh.load(f,process=False);P=[];C=[];M=[];G=[];names=[];al=[];nodes=[]
    for nn in s.graph.nodes_geometry:
        T,g=s.graph[nn];m=s.geometry[g]
        if not hasattr(m,'faces') or len(m.faces)==0: continue
        v=trimesh.transform_points(m.vertices,T);F=np.asarray(m.faces);
        if np.linalg.det(T[:3,:3])<0:F=F[:,::-1]
        mt=getattr(m.visual,'material',None);name=getattr(mt,'name','-') or '-'
        bf=getattr(mt,'baseColorFactor',None);bf=np.array([255,255,255,255]) if bf is None else np.asarray(bf);bf=bf/255. if bf.max()>1 else bf*1.
        lin=bf[:3];sr=np.where(lin<=.0031308,lin*12.92,1.055*np.maximum(lin,1e-9)**(1/2.4)-.055)
        tx=getattr(mt,'baseColorTexture',None);uv=getattr(m.visual,'uv',None)
        c=np.broadcast_to(sr,(len(v),3)).copy()
        if tx is not None and uv is not None: 
            a=np.asarray(tx.convert('RGB'))/255.;h,w=a.shape[:2];c=a[np.clip(((1-uv[:,1])%1*h).astype(int),0,h-1),np.clip((uv[:,0]%1*w).astype(int),0,w-1)]*sr
        if name not in names:names.append(name);al.append(bf[3])
        P.append(v[F]);C.append(c[F]);M.append(np.full(len(F),names.index(name)));G.append(np.full(len(F),len(nodes)));nodes.append(nn)
    return np.concatenate(P).astype('f4'),np.concatenate(C).astype('f4'),np.concatenate(M).astype('i4'),names,al,np.concatenate(G).astype('i4'),nodes
def view(P,C,ID,right,up,k,lo=None,size=None,bg=.8):
    r=np.array(right,float);r/=np.linalg.norm(r);u=np.array(up,float);u/=np.linalg.norm(u);d=np.cross(r,u) # towards the eye
    X=P@r;Y=P@u;Z=P@d
    if lo is None: lo=(X.min(),Y.max());size=(int(np.ceil((X.max()-X.min())*k))+1,int(np.ceil((Y.max()-Y.min())*k))+1)
    W,H=size;Q=np.stack([(X-lo[0])*k,(lo[1]-Y)*k,Z],-1).astype('f4').copy(order='C')
    z=np.full(W*H,-1e30,'f4');rgb=np.full((W*H,3),bg,'f4');idb=np.full(W*H,-1,'i4');tri=np.full(W*H,-1,'i4');C=np.ascontiguousarray(C,'f4');ID=np.ascontiguousarray(ID,'i4')
    f=ctypes.c_void_p;L.rast(len(P),Q.ctypes.data_as(f),C.ctypes.data_as(f),ID.ctypes.data_as(f),W,H,z.ctypes.data_as(f),rgb.ctypes.data_as(f),idb.ctypes.data_as(f),tri.ctypes.data_as(f))
    return rgb.reshape(H,W,3),z.reshape(H,W),idb.reshape(H,W),tri.reshape(H,W)
def shade(P,C):
    n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    s=.55+.45*np.abs(n@np.array([.4,.75,.5]));return C*s[:,None,None]
def save(rgb,f): Image.fromarray((np.clip(rgb,0,1)*255).astype('u1')).save(f)
