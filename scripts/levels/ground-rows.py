# Rows for a few ways by id on the 1 m bare ground (median of 3 x 3 m, .cache/dtm of scripts/walls/fetch-dtm.py): nodes shared with ways not listed keep their level,
# eased over 20 m. For a lane bare-ways.py prints as blocked or ramp? after a look at the photo. FIX = 'x,z,y;...' sets a vertex by hand.
#   python3 scripts/levels/ground-rows.py ID [ID ...]      prints them (from the repo's root); WRITE=1 adds them to hand-rows.json and src/way-levels.json
import json,glob,sys,math,rasterio
R='';sh=json.load(open(R+'.cache/dtm/sheets.json'));C={}
WL=json.load(open(R+'src/way-levels.json'))
def dtm(x,z):
    e,n=(x+542000)/1000,(6589000-z)/1000
    k=[k for k,q in sh.items() if q[0]<=e<q[0]+5 and q[1]<=n<q[1]+5][0]
    if k not in C: d=rasterio.open(R+'.cache/dtm/%s.tif'%k);C[k]=(d.read(1),~d.transform)
    A,T=C[k];c,r=T*(x+542000,6589000-z);return float(A[int(r),int(c)])
import sys,json,glob,math,os
ids=[int(a) for a in sys.argv[1:]];FIX=[tuple(map(float,s.split(','))) for s in os.environ.get('FIX','').split(';') if s]
W={};other={}
def lev(i,x,z,y):
    P=WL['ways'].get(str(i))
    if not P: return y
    b=(9,y)
    for a,c in zip(P,P[1:]):
        dx,dz=c[0]-a[0],c[1]-a[1];l=dx*dx+dz*dz or 1;t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/l));e=math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)
        if e<b[0]: b=(e,a[2]+(c[2]-a[2])*t)
    return b[1] if b[0]<1 else y
key=lambda x,z:(round(x,1),round(z,1))
for f in glob.glob(R+'public/city/pk_o_*.txt'):
    for line in open(f,encoding='utf8'):
        t=line.partition('\t')[2]
        if not t: continue
        for w in json.loads(t).get('w',[]):
            if len(w)<13 or w[0]>3 or not w[9]: continue
            p=w[7];P=[(p[2*k],p[2*k+1],w[9][k]) for k in range(len(p)//2)]
            if w[12] in ids: W.setdefault(w[12],[]).append(((w[11] or [0,0])[1],P))
            else:
                for x,z,y in P: other.setdefault(key(x,z),lev(w[12],x,z,y))
def med(x,z): 
    q=sorted(dtm(x+a,z+b) for a in(-1,0,1) for b in(-1,0,1));return q[4]
tgt={};ch={}
for i,L in W.items():
    c=[]
    for _,P in sorted(L): c+=[p for p in P if not c or key(*p[:2])!=key(*c[-1][:2])]
    ch[i]=c
    for x,z,y in c: tgt[key(x,z)]=med(x,z)+.03
for x,z,y in FIX: tgt[min(tgt,key=lambda k:math.hypot(k[0]-x,k[1]-z))]=y
out={}
for i,c in ch.items():
    s=[0]
    for a,b in zip(c,c[1:]): s.append(s[-1]+math.hypot(a[0]-b[0],a[1]-b[1]))
    H=[(s[k],other[key(*c[k][:2])]) for k in range(len(c)) if key(*c[k][:2]) in other]
    r=[]
    for k,(x,z,y) in enumerate(c):
        v=tgt[key(x,z)]
        for q,h in H:
            e=max(0,1-abs(s[k]-q)/20)
            hk=min(range(len(s)),key=lambda m:abs(s[m]-q)); v+=(h-tgt[key(*c[hk][:2])])*e
        r.append([round(x,2),round(z,2),round(v,2),round(y-v,2)])
    out[str(i)]=r;print(i,'holds',[(round(a),round(b,2)) for a,b in H]);print('   ',[(a[0],a[1],a[2],a[3]) for a in r])
if os.environ.get('WRITE'):
    p=R+'scripts/levels/hand-rows.json';d=json.load(open(p));d.update(out);json.dump(d,open(p,'w'),separators=(', ',': '))
    WL['ways'].update(out);json.dump(WL,open(R+'src/way-levels.json','w'),separators=(',',':'))
