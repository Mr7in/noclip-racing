# The 1 m surface model sheets (ndsm_abs_1m_geotiff) and a 10 cm photo of every store site:  python3 scripts/stores/fetch.py sites.json CACHE
import sys, json, os, math, subprocess
from concurrent.futures import ThreadPoolExecutor
S = json.load( open( sys.argv[ 1 ] ) ); C = sys.argv[ 2 ]
os.makedirs( C + '/dsm', exist_ok = True ); os.makedirs( C + '/of', exist_ok = True )
sh = set(); jobs = []
for s in S:
	x, z = s[ 'c' ]; r = math.sqrt( s[ 'area' ] ) + 45
	for a in ( -r, r ):
		for b in ( -r, r ): sh.add( '%d%d' % ( ( 6589000 - z + b ) // 1000 % 1000, ( x + 542000 + a ) // 1000 ) )
	R = min( 190, round( math.sqrt( s[ 'area' ] ) * 0.75 + 55 ) ); px = min( 3000, R * 20 )
	jobs.append( ( f'{C}/of/{s["id"]}_{R}.jpg', f'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox={x+542000-R},{6589000-z-R},{x+542000+R},{6589000-z+R}&width={px}&height={px}&format=image/jpeg', 20000 ) )
for k in sorted( sh ): jobs.append( ( f'{C}/dsm/{k}.tif', f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={k}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={k}_dsm_1m.tif&page_id=614', 100000 ) )
def go( j ):
	f, u, m = j
	for t in range( 4 ):
		if os.path.exists( f ) and os.path.getsize( f ) > m: return 1
		subprocess.run( [ 'curl', '-s', '-L', '-m', '150', '-A', 'Mozilla/5.0', '-o', f, u ] )
	if os.path.exists( f ) and os.path.getsize( f ) <= m: os.remove( f )
	print( 'failed', f ); return 0
with ThreadPoolExecutor( 6 ) as ex: print( sum( ex.map( go, jobs ) ), 'of', len( jobs ), len( sh ), 'sheets' )
