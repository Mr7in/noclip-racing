# An elevation of the photo model seen square on from a heading, with the S and y axes the specs use:
#   python3 scripts/landmarks/elev.py x z half heading ybottom ytop out.png [px per metre]
import sys,math,struct,io,numpy as np,cv2
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *
def raw(kx,ky):
    if pack(kx,ky) is None: return []
    b=open(C+f'{kx}_{ky}','rb').read(); nP,V=struct.unpack('<II',b[4:12]); T=np.frombuffer(b,'<u4',nP*4,16).reshape(-1,4)
    pad=lambda n:(n+3)&~3
    uo=16+nP*16; ro=uo+V*8; po=ro+V*8; no=po+pad(V*6); to=no+pad(V*3)
    pos=np.frombuffer(b,'<i2',V*3,po).reshape(-1,3)*Q; X0=M['gridE']+(kx+.5)*M['chunk']-542000; Z0=-(M['gridN']+(ky+.5)*M['chunk']-6589000); pos=pos+[X0,0,Z0]
    uv=np.frombuffer(b,'<f4',V*2,uo).reshape(-1,2); reg=np.frombuffer(b,'<u2',V*4,ro).reshape(-1,4)/65535.; R=[]
    for by,v0,n,ph in T:
        im=np.asarray(Image.open(io.BytesIO(b[to:to+by])).convert('RGB')) if n else None; to+=int(by)
        if n: R.append((pos[v0:v0+n].reshape(-1,3,3),uv[v0:v0+n].reshape(-1,3,2),reg[v0:v0+n].reshape(-1,3,4)[:,0],im))
    return R
def sheet(x,z,half,head,y0,y1,out,sc=16,near=None,top=False,P=None):
    a=math.radians(head); u=np.array([math.cos(a),0,-math.sin(a)]); nn=np.array([math.sin(a),0,math.cos(a)]); c=x*u[0]+z*u[2]
    W=int(2*half*sc); H=int((y1-y0)*sc); I=np.full((H,W,3),(120,140,160),np.uint8); Zb=np.full((H,W),-1e9,np.float32)
    ks=lambda v:int((v+542000-M['gridE'])//M['chunk']); kz=lambda v:int((6589000-v-M['gridN'])//M['chunk'])
    for kx in range(ks(x-half)-1,ks(x+half)+2):
        for ky in range(kz(z+half)-1,kz(z-half)+2):
            for t,uv,rg,im in raw(kx,ky):
                m=t.mean(1); g=(abs(m[:,0]-x)<half*1.2)&(abs(m[:,2]-z)<half*1.2)
                if P is not None: g[g]=[P.contains(Point(q[0],q[2])) for q in m[g]]
                ih,iw=im.shape[:2]
                for q,w,r in zip(t[g],uv[g],rg[g]):
                    s=((q@u)-c+half)*sc; h=(y1-q[:,1])*sc; d=q@nn
                    x0,x1=int(max(0,math.floor(s.min()))),int(min(W-1,math.ceil(s.max()))); yy0,yy1=int(max(0,math.floor(h.min()))),int(min(H-1,math.ceil(h.max())))
                    if x1<x0 or yy1<yy0: continue
                    D=(s[1]-s[0])*(h[2]-h[0])-(s[2]-s[0])*(h[1]-h[0])
                    if abs(D)<1e-6: continue
                    X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(yy0,yy1+1)+.5)
                    b1=((X-s[0])*(h[2]-h[0])-(s[2]-s[0])*(Y-h[0]))/D; b2=((s[1]-s[0])*(Y-h[0])-(X-s[0])*(h[1]-h[0]))/D; b0=1-b1-b2
                    k=(b0>-1e-3)&(b1>-1e-3)&(b2>-1e-3); dd=b0*d[0]+b1*d[1]+b2*d[2]; zz=Zb[yy0:yy1+1,x0:x1+1]; k&=dd>zz
                    if not k.any(): continue
                    U=b0*w[0,0]+b1*w[1,0]+b2*w[2,0]; V=b0*w[0,1]+b1*w[1,1]+b2*w[2,1]; U=r[0]+(U%1)*(r[2]-r[0]); V=r[1]+(V%1)*(r[3]-r[1])
                    px=np.clip((U*iw).astype(int),0,iw-1); py=np.clip((V*ih).astype(int),0,ih-1)
                    I[yy0:yy1+1,x0:x1+1][k]=im[py,px][k]; zz[k]=dd[k]
    I=I[:,:,::-1].copy()
    for S in range(math.ceil((c-half)/5)*5,int(c+half)+1,5):
        X=int((S-c+half)*sc); cv2.line(I,(X,0),(X,H),(0,255,255) if S%10==0 else (0,160,160),1); cv2.putText(I,str(S),(X+2,12),0,.45,(0,0,255),1)
    for y in range(math.ceil(y0/5)*5,int(y1)+1,5):
        Y=int((y1-y)*sc); cv2.line(I,(0,Y),(W,Y),(0,255,255) if y%10==0 else (0,160,160),1); cv2.putText(I,str(y),(2,Y-2),0,.45,(0,0,255),1)
    cv2.imwrite(out,I)
if __name__=='__main__':
    x,z,half,head,y0,y1=map(float,sys.argv[1:7]); sheet(x,z,half,head,y0,y1,sys.argv[7],float(sys.argv[8]) if len(sys.argv)>8 else 16)
