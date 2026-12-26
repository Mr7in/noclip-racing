import cv2,numpy as np,json,math
from osm import *
P=5
big=np.zeros((6200,6600,3),np.uint8)
for i in (0,1):
  for j in (0,1): big[(1-j)*3100:(2-j)*3100,i*3300:(i+1)*3300]=cv2.imread(f't_{i}_{j}.jpg')
X0=535400-542000; Z0=6589000-(6588200+1240)
hsv=cv2.cvtColor(big,cv2.COLOR_BGR2HSV); g=cv2.GaussianBlur(big,(5,5),0).astype(int)
bright=((g.sum(2)/3>150)&(g[...,2]>=g[...,0]-5)).astype(np.uint8)
M=Polygon(W['101983996'][0]).buffer(2)
rows=[]
for i,(p,t) in W.items():
    h=t.get('highway')
    if h not in('footway','path','track','service') or len(p)<2: continue
    L=LineString(p)
    if L.intersection(M).length<L.length*.6 : continue
    ws=[];n=0
    for s in np.arange(2,L.length-1,3):
        a=L.interpolate(s);b=L.interpolate(s+.5);dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz) or 1;nx,nz=-dz/l,dx/l
        v=[]
        for q in np.arange(-6,6.01,.2):
            x=int((a.x+nx*q-X0)*P);y=int((a.y+nz*q-Z0)*P); v.append(bright[y,x] if 0<=x<6600 and 0<=y<6200 else 0)
        n+=1
        # longest run touching the +-1.5 m middle
        best=0;k=0
        while k<len(v):
            if v[k]:
                e=k
                while e+1<len(v) and v[e+1]: e+=1
                if k<=38 and e>=22: best=max(best,(e-k+1)*.2)
                k=e+1
            else: k+=1
        if best>1: ws.append(best)
    rows.append((round(L.length),h,t.get('surface'),i,n,len(ws),round(float(np.percentile(ws,60)),1) if ws else 0,t.get('footway'),t.get('width'),[round(c) for c in p[0]+p[-1]]))
for r in sorted(rows,key=lambda r:-r[0]): print(*r)
print(sum(r[0] for r in rows))
