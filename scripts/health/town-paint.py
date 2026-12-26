# Lines on the streets in town, by class: python3 scripts/health/town-paint.py public/paint  (km with both edge lines, a centre or lane line, bare; written by the builder of town.py: no verdict)
import sys,os,json,collections,random,numpy as np
pd=sys.argv[1];sys.argv=['x'];sys.path[:0]=['scripts/paint','scripts/health']
os.environ['PAINT']=pd
import citydata as C, importlib.util
sp=importlib.util.spec_from_file_location('rp','scripts/health/road-paint.py');rp=importlib.util.module_from_spec(sp);sp.loader.exec_module(rp)
from scipy.spatial import cKDTree
from shapely.geometry import Point
from shapely.prepared import prep
T=prep(rp.town());PS,PT=rp.paint_samples();pt=cKDTree(PS)
JB=[];W=[];seen=set()
for cx,cy,d in C.chunks():
  for bx in d.get('jb',[]):
    na=int(bx[0]);fl=np.array(bx[1+na*3:],float).reshape(-1,2)
    if len(fl)>=3: JB.append((fl.mean(0),np.linalg.norm(fl-fl.mean(0),axis=1).max()))
  for w in d.get('w',[]):
    f=w[7]
    if not f or len(f)<4: continue
    k=(f[0],f[1],f[-2],f[-1],len(f))
    if k in seen: continue
    seen.add(k);W.append(w)
jt=cKDTree([j[0] for j in JB]);jr=np.array([j[1] for j in JB]);JR=jr.max()
A=collections.defaultdict(collections.Counter);bad=[]
for w in W:
  X=w[11] if len(w)>11 and w[11] else None;mk=X[0] if X else 0
  if w[0]>2 or w[6] or w[4] or w[1]<4.6: continue
  q=np.array(w[7],float).reshape(-1,2)
  if not T.contains(Point(q[len(q)//2])): continue
  d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
  if d[-1]<10: continue
  s=np.arange(2.5,d[-1],5);c=np.stack([np.interp(s,d,q[:,i]) for i in(0,1)],1);t=np.stack([np.interp(s+1,d,q[:,i])-np.interp(s-1,d,q[:,i]) for i in(0,1)],1);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
  n=np.stack([t[:,1],-t[:,0]],1);hw=w[1]/2;key=(w[0],min(mk,1),'1way' if w[3] else '2way','<5.5' if w[1]<5.5 else '<9' if w[1]<9 else '9+')
  mm=0;st=None
  for i in range(len(s)):
    if any(np.linalg.norm(c[i]-JB[k][0])<jr[k]+6 for k in jt.query_ball_point(c[i],JR+6)): continue
    ix=np.array(pt.query_ball_point(c[i],hw+2),int);v=np.zeros(0)
    if len(ix): r=PS[ix]-c[i];m=(abs(PT[ix]@t[i])>.94)&(abs(r@t[i])<3.1);v=(r@n[i])[m]
    a=A[key];a['km']+=.005;L=(v>hw-1).any();R=(v<-hw+1).any();M=((abs(v)<2) if not w[3] else (abs(v)<hw-1.6)).any()
    a['edge2']+=.005*(L&R);a['edge1']+=.005*(L^R);a['mid']+=.005*bool(M);a['bare']+=.005*(not len(v))
    if not M: mm+=5;st=c[i]
  if mk and mm>=40 and (not w[3] or w[1]>6.5): bad.append((mm,key,round(st[0]),round(st[1]),w[1],w[2]))
for k,a in sorted(A.items()): print(k,{x:round(y,1) for x,y in a.items()}, 'mid%',round(100*a['mid']/a['km']),'e2%',round(100*a['edge2']/a['km']))
json.dump(bad,open('.cache/town-bare.json','w'));print(len(bad),sum(b[0] for b in bad))
