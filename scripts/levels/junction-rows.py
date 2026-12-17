# Rows for way-levels.py (PEETRI_ROWS, RAE_ROWS): a set of ways round a junction or an underpass the map laid off the 1 m lidar,
# re-read off it (map health scan finds 5894,6464 and 7589,8545, 18 Dec 2026). Run from the repo root with the DSM sheets in .cache/dsm
# (scripts/health/lidar-diff.py fetches them). Env: SET (JSON list of way ids), C (x,z of the place), DECKWAY (JSON list: the ways
# that pass under a deck, one chain), OUT (file). Defaults: Peetri. Rae: SET='[33662,33663,36138,36139]' C=7630,8520 DECKWAY='[36138,33663]'.
import json,glob,math,numpy as np
from PIL import Image
import os
CX,CZ=map(float,os.environ.get("C","5950,6420").split(","))
SET=set(json.loads(os.environ["SET"])) if os.environ.get("SET") else {3839,26332,38848,8807,38734,13412,26333,27162,33857,33858,38538,38539,38540,39306,39307,39308,39309,9546}
cache={}
def road(x,z,h=3,p=20):
  E,N=x+542000,6589000-z; n,e=int(N//1000)-6000,int(E//1000); s=f'{n}{e}'
  if s not in cache: cache[s]=np.array(Image.open(f'.cache/dsm/{s}.tif')).astype(float)
  a=cache[s]; i,j=int(E-e*1000),int((n+6000)*1000+1000-N)
  return float(np.percentile(a[max(0,j-h):j+h+1,max(0,i-h):i+h+1],p))
pts={}; nodes={}
for f in glob.glob('public/city/pk_o_*.txt'):
  for line in open(f):
    d=json.loads(line.split('\t',1)[1])
    for w in d.get('w',[]):
      if len(w)<13 or not isinstance(w[9],list): continue
      F=w[7]
      for k in range(len(w[9])):
        key=(round(F[2*k],1),round(F[2*k+1],1))
        if abs(key[0]-CX)<1000 and abs(key[1]-CZ)<1000:
          nodes.setdefault(key,set()).add(w[12])
        if w[12] in SET: pts.setdefault(w[12],{})[key]=w[9][k]
C=(CX,CZ)
def chain(P):
  P=[(x,z,y) for (x,z),y in P.items()]
  cx,cz=sum(p[0] for p in P)/len(P),sum(p[1] for p in P)/len(P)
  cur=max(P,key=lambda p:(p[0]-cx)**2+(p[1]-cz)**2); P.remove(cur); ch=[cur]
  while P:
    q=min(P,key=lambda p:(p[0]-ch[-1][0])**2+(p[1]-ch[-1][1])**2); P.remove(q); ch.append(q)
  return ch
M={}  # node -> map height
for w in SET:
  for k,y in pts[w].items(): M[k]=y
EXT=[k for k in M if nodes.get(k,set())-SET]
Lr={k:road(*k) for k in M}
deck={k for k in M if Lr[k]-M[k]>3}
print('deck nodes',sorted(deck))
# under the deck: straight between the portal nodes of 8807
DW=json.loads(os.environ.get('DECKWAY','[8807]'))
if DW:
  ch8807=chain({k:v for w in DW for k,v in pts[w].items()}); idx=[i for i,(x,z,y) in enumerate(ch8807) if (x,z) in deck]
  a,b=idx[0]-1,idx[-1]+1
  for i in idx:
    t=(i-a)/(b-a); k=ch8807[i][:2]; Lr[k]=Lr[ch8807[a][:2]]+(Lr[ch8807[b][:2]]-Lr[ch8807[a][:2]])*t
if os.environ.get('MEDIAN'):
  # parked wagons, trucks, trees: the median of 2 MEDIAN + 1 points along each way (the lowest where ways share a node)
  L2={}
  for w in SET:
    ch=chain(pts[w])
    for i,(x,z,y) in enumerate(ch):
      h=int(os.environ['MEDIAN']); win=sorted(Lr[c[:2]] for c in ch[max(0,i-h):i+h+1]); m=win[len(win)//2]
      L2[(x,z)]=min(L2.get((x,z),m),m)
  Lr.update(L2)
shared={k for k in M if len(nodes.get(k,set())&SET)>1}
def taper(k):
  d=math.hypot(k[0]-C[0],k[1]-C[1]); R0,R1=map(float,os.environ.get('R','160,220').split(',')); f=1 if d<R0 else max(0,1-(d-R0)/(R1-R0))
  for e in EXT: f=min(f,math.hypot(k[0]-e[0],k[1]-e[1])/30)
  return max(0,min(1,f))
D={k:(Lr[k]-M[k]) for k in M}
out={}
# smooth raw lidar 1-2-1 along each way (shared nodes keep raw), then taper the delta
for w in sorted(SET):
  ch=chain(pts[w]); L=[Lr[(x,z)] for x,z,y in ch]
  S=[L[i] if (ch[i][:2] in shared or i in (0,len(L)-1)) else (L[i-1]+2*L[i]+L[i+1])/4 for i in range(len(L))]
  rows=[]
  for (x,z,y),s in zip(ch,S):
    f=taper((x,z)); ny=y+(s-y)*f
    rows.append([round(x,2),round(z,2),round(ny,2),round(y-ny,2)])
  # keep only the span where it changes (plus one unchanged point each side)
  ch_i=[i for i,r in enumerate(rows) if abs(r[3])>=0.03]
  if not ch_i: continue
  i0,i1=max(0,ch_i[0]-1),min(len(rows)-1,ch_i[-1]+1)
  out[str(w)]=rows[i0:i1+1]
  print(w,len(rows[i0:i1+1]),'max',max(abs(r[3]) for r in rows))
json.dump(out,open(os.environ.get('OUT','peetri_rows.json'),'w'),separators=(',',':'))
# consistency: shared node values per way
vals={}
for w,R in out.items():
  for r in R: vals.setdefault((r[0],r[1]),set()).add(r[2])
print('inconsistent',[ (k,v) for k,v in vals.items() if len(v)>1])
