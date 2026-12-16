# Footways of the Tallinn base map (area types 5, 6) lying over a base map carriageway (type 4) that an OSM car way
# on the ground runs through: a tunnel or footbridge drawn on the street level. roads.js otherLevelOf leaves those parts out.
# Usage: python3 scripts/paint/check-levels.py   (needs shapely; reads public/city/pk_o_*.txt)
import json,glob,sys
from shapely.geometry import Polygon,Point,LineString
from shapely.strtree import STRtree
res=[]
for fn in glob.glob('public/city/pk_o_*.txt'):
  for line in open(fn):
    k,_,js=line.partition('\t')
    try: d=json.loads(js)
    except: continue
    if not isinstance(d,dict) or not d.get('a'): continue
    P4=[];F=[]
    for t,flat in d['a']:
      if len(flat)<6: continue
      p=Polygon(list(zip(flat[::2],flat[1::2]))).buffer(0)
      if t==4: P4.append(p)
      elif t in (5,6): F.append((t,p))
    if not P4 or not F: continue
    pts=[]
    for w in d.get('w',[]):
      if w[0]>3 or w[4]!=0: continue
      f=w[7]
      for i in range(0,len(f)-2,2): pts+= [Point(f[i],f[i+1]),Point((f[i]+f[i+2])/2,(f[i+1]+f[i+3])/2),Point(f[i+2],f[i+3])]
    if not pts: continue
    P4=[q for q in P4 if any(q.contains(p) for p in pts)]
    if not P4: continue
    tr=STRtree(P4)
    for t,p in F:
      o=sum(p.intersection(P4[i]).area for i in tr.query(p))
      if o>=2: res.append((round(o),k,t,round(p.centroid.x),round(p.centroid.y)))
res.sort(reverse=True)
print(len(res),sum(r[0] for r in res))
for r in res[:40]: print(r)
