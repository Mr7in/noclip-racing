# python3 scripts/tracks/pirita-tape.py   after dress.py: Kloostrimetsa ring's tape on Pirita sild (Martin, 23 Dec 2026).
# dress.py put both tapes 2.4 m from the lap line, which on the bridge is inside the carriageway (posts in the lanes, two spans right across them).
# Here the tape follows what the bridge has: the paved median (v 2.9) and the kerb of the landward footway (v 11.5); the lap runs on the landward half (24 Dec 2026). u along the bridge from its middle, v across.
import json
F='src/raceway-data.json'; D=json.load(open(F)); R=D['kloostrimetsa4']
U=lambda x,z:((x-5163)*.711-(z+3297)*.703,(x-5163)*.703+(z+3297)*.711); X=lambda u,v:(round(5163+u*.711+v*.703,2),round(-3297-u*.703+v*.711,2))
out=[]; near=lambda p:abs(p[0])<60 and abs(p[1])<24
for t in R['tape']:
    run=[]
    for k in range(0,len(t),2):
        if near(U(t[k],t[k+1])):
            if len(run)>=4: out.append(run)
            run=[]
        else: run+=t[k:k+2]
    if len(run)>=4: out.append(run)
def line(P):
    r=[]
    for (a,b),(c,d) in zip(P,P[1:]):
        n=max(1,round(((c-a)**2+(d-b)**2)**.5/4)); r+=[q for i in range(n) for q in X(a+(c-a)*i/n,b+(d-b)*i/n)]
    return r+list(X(*P[-1]))
R['tape']=out+[line([(58,2.7),(-58,2.7)]),line([(56,11.6),(-56,11.6)])]
json.dump(D,open(F,'w'),separators=(',',':'),ensure_ascii=False)

# Lükati sild (24 Dec 2026): dress.py knows no bridge ways, so it stood a crash barrier, tape and a chevron 0.9..2.4 m from the lap line in the
# lanes. The bridge has its own parapets: everything within 5.5 m of its middle line goes.
A,B=(6476.0,-2735.9),(6521,-2720.1); D=json.load(open(F)); R=D['kloostrimetsa4']; L2=(B[0]-A[0])**2+(B[1]-A[1])**2
def on(x,z):
    t=((x-A[0])*(B[0]-A[0])+(z-A[1])*(B[1]-A[1]))/L2
    return -.03<t<1.03 and ((x-A[0]-(B[0]-A[0])*t)**2+(z-A[1]-(B[1]-A[1])*t)**2)**.5<5.5
for key in ('tape','rails'):
    out=[]
    for t in R[key]:
        run=[]
        for k in range(0,len(t),2):
            if on(t[k],t[k+1]):
                if len(run)>=6: out.append(run)
                run=[]
            else: run+=t[k:k+2]
        if len(run)>=6: out.append(run)
    R[key]=out
for key in ('chev','posts','brake'): R[key]=[e for e in R[key] if not on(e[0],e[1])]
for e in R['posts']: # a marshal's post on Pirita sild stands on the median, between two planters, not at its kerb
    u,v=U(e[0],e[1])
    if abs(u)<60 and 2<v<4: e[0],e[1]=X(u,1.5)
json.dump(D,open(F,'w'),separators=(',',':'),ensure_ascii=False)
