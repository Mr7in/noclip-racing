# Mapillary's signs, lights and photos round each junction, through the worker (GET /api/mly/job; jobs are rows of D1 `mly_jobs`).
#   python3 scripts/signals/fetch.py [name [features | images]]   .cache/sig/jobs.json: { name: { id, box, x, z } }  ->  .cache/sig/<name>-features.json, -images.json
# A box that fails (Mapillary answers 500 on much data) or comes back full (2000) is cut in four.
import json, sys, time, urllib.request, urllib.parse, urllib.error, collections
from concurrent.futures import ThreadPoolExecutor
B = 'https://tallinn.racing/api/mly/job?'
def get( j, raw = False, tries = 3, **q ):
	for n in range( tries ):
		try:
			r = urllib.request.urlopen( urllib.request.Request( B + urllib.parse.urlencode( dict( id = j[ 'id' ], **q ) ), headers = { 'User-Agent': 'tallinn-racing-signals' } ), timeout = 90 ).read()
			return r if raw else json.loads( r )[ 'data' ]
		except Exception as e:
			if n == tries - 1: raise
			time.sleep( 1 + 2 * n )
def box( j, k, b, depth = 0 ):
	try: r = get( j, tries = 1 if depth < 3 else 2, k = k, sub = ','.join( map( repr, b ) ) )
	except Exception:
		if depth >= 5: print( 'gave up', k, b, flush = True ); return []
		r = None
	if r is not None and ( len( r ) < 2000 or depth >= 5 ): return r
	x0, y0, x1, y1 = b; mx = round( ( x0 + x1 ) / 2, 7 ); my = round( ( y0 + y1 ) / 2, 7 ); o = []
	for s in ( ( x0, y0, mx, my ), ( mx, y0, x1, my ), ( x0, my, mx, y1 ), ( mx, my, x1, y1 ) ): o += box( j, k, s, depth + 1 )
	return o
def job( a ):
	n, j, k = a
	x0, y0, x1, y1 = j[ 'box' ]; m = 6; X = [ x0 + ( x1 - x0 ) * i / m for i in range( m ) ] + [ x1 ]; Y = [ y0 + ( y1 - y0 ) * i / m for i in range( m ) ] + [ y1 ]
	D = {}
	with ThreadPoolExecutor( 6 ) as ex:
		for r in ex.map( lambda b: box( j, k, b, 2 ), [ ( X[ a ], Y[ b ], X[ a + 1 ], Y[ b + 1 ] ) for a in range( m ) for b in range( m ) ] ):
			for f in r: D[ f[ 'id' ] ] = f
	json.dump( list( D.values() ), open( '.cache/sig/%s-%s.json' % ( n, k ), 'w' ) )
	if k == 'features': print( n, len( D ), collections.Counter( f[ 'object_value' ] for f in D.values() if 'sign' in f[ 'object_value' ] or 'traffic-light' in f[ 'object_value' ] or f[ 'object_type' ] == 'trafficsign' or 'arrow' in f[ 'object_value' ] or f[ 'object_value' ].split( '--' )[ 0 ] in ( 'regulatory', 'information', 'warning', 'complementary' ) ).most_common( 40 ), flush = True )
	else: print( n, 'images', len( D ), dict( collections.Counter( time.strftime( '%Y', time.gmtime( f[ 'captured_at' ] / 1000 ) ) + ( 'p' if f.get( 'is_pano' ) else '' ) for f in D.values() ) ), flush = True )
if __name__ == '__main__':
	J = json.load( open( '.cache/sig/jobs.json' ) )
	for n in sys.argv[ 1:2 ] or J:
		for k in ( 'features', 'images' ) if len( sys.argv ) < 3 else sys.argv[ 2: ]: job( ( n, J[ n ], k ) )
