# Every sponsor, crew, rally and registration mark off James Slater's Stratos livery; colours, HF, LANCIA, the flag and number 10 stay.
#   python3 -I livery/clean-stratos.py raw/tr-stratos.glb raw/tr-stratos-clean.glb
import sys, os, json, struct, shutil, subprocess, tempfile, numpy as np, cv2
src, dst = sys.argv[1:3]
d=open(src,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); v=j['bufferViews'][j['images'][0]['bufferView']]; o=28+n+v.get('byteOffset',0)
a=cv2.imdecode(np.frombuffer(d[o:o+v['byteLength']],np.uint8),1)
W=a[620,110].copy(); G=a[60,250].copy(); R=a[590,650].copy()
def fill(c,*bs):
    for x0,y0,x1,y1 in bs: a[y0:y1,x0:x1]=c
# white ground: airline words, small makers' stickers, crew names, champion strip
fill(W,(98,154,132,246),(368,164,400,256),(86,110,112,146),(388,110,414,146),(702,314,796,342),(134,638,155,698),(356,640,382,698),(222,697,290,718),
     (440,583,492,598),(480,878,528,894),(490,648,570,666),(525,944,606,960),(110,984,200,1008))
cv2.fillPoly(a,[np.array([[205,118],[300,118],[253,206]])],[int(v) for v in W])
# green ground: the strip of trade marks on the sills, the registration
fill(G,(208,66,292,84))
def onto(box,test,col):
    x0,y0,x1,y1=box; s=a[y0:y1,x0:x1].astype(int); m=np.abs(s-np.array(col)).sum(-1)>40; m&=~test(s) if test else True; a[y0:y1,x0:x1][m]=col
onto((428,569,528,582),None,G); onto((466,864,566,876),None,G)
# rally plate on the bonnet, ROME boards on the roof


fill(R,(186,324,208,391),(299,323,319,393))
row=a[603,212:294].copy()
for y in range(552,603):
    a[y,228:280]=a[603,228:280]
    xl=194.5+(y-540)*.341; xr=309-(y-540)*.302
    for x in range(205,228): a[y,x]= G if x<xl-1.2 else (W if x<xl+1.2 else R)
    for x in range(280,300): a[y,x]= G if x>xr+1.2 else (W if x>xr-1.2 else R)
jpg=os.path.join(tempfile.mkdtemp(),'livery.jpg'); cv2.imwrite(jpg,a,[cv2.IMWRITE_JPEG_QUALITY,96]); shutil.copy(src,dst)
subprocess.check_call([sys.executable,'-I',os.path.join(os.path.dirname(os.path.abspath(__file__)),'swap-image.py'),dst,'0',jpg])
