# Writes src/cockpit-dash.json (where each car's instrument cluster lies) from scripts/cockpit/dash-rects.json: per car the
# pixel rectangle of the binnacle in probe.py's close-up (fov 34) and how the plane is found (see probe.html `rect`).
#   npx vite --port 5199;  python3 scripts/cockpit/build-dash.py [id,id]
import json,subprocess,sys
spec=json.load(open('scripts/cockpit/dash-rects.json'))
only=sys.argv[1].split(',') if len(sys.argv)>1 else list(spec)
r=subprocess.run(['python3','scripts/cockpit/probe.py','rect',json.dumps({k:spec[k] for k in only}),'{"fov":34}'],capture_output=True,text=True)
print(r.stderr[-600:])
d=json.loads(r.stdout.strip().splitlines()[-1])
out=json.load(open('src/cockpit-dash.json'))
for k,v in d.items():
    o={'c':v['c'],'x':v['x'],'u':v['u'],'w':v['w'],'h':v['h']}
    if spec[k].get('pod'): o['pod']=1
    out[k]=o; print(k,'w',v['w'],'h',v['h'],'off',v['off'],'blocked',v['blocked'],v['prof'])
open('src/cockpit-dash.json','w').write('{\n'+',\n'.join(f'"{k}": '+json.dumps(v) for k,v in out.items())+'\n}\n')
