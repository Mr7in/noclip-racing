# python3 scripts/tracks/pirita-tape.py   after dress.py: Kloostrimetsa ring's tape on Pirita sild (Martin, 23 Dec 2026).
# dress.py put both tapes 2.4 m from the lap line, which on the bridge is inside the carriageway (posts in the lanes, two spans right across them).
# Here the tape follows what the bridge has: the paved median (v -2.9) and the kerb of the south-west footway (v -11.5). u along the bridge from its middle, v across.
import json
F='src/raceway-data.json'; D=json.load(open(F)); R=D['kloostrimetsa3']
U=lambda x,z:((x-5163)*.711-(z+3297)*.703,(x-5163)*.703+(z+3297)*.711); X=lambda u,v:(round(5163+u*.711+v*.703,2),round(-3297-u*.703+v*.711,2))
out=[]; near=lambda p:abs(p[0])<66 and abs(p[1])<24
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
R['tape']=out+[line([(66,-1.0),(58,-2.4),(52,-2.9),(-52,-2.9),(-58,-1.6),(-66,.5)]),line([(66,-17.6),(58,-14.6),(52,-11.5),(-50,-11.5),(-57,-13.2),(-66,-16.8)])]
json.dump(D,open(F,'w'),separators=(',',':'),ensure_ascii=False)
