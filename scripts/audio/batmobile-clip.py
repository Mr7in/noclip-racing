# The Batmobile's own sound (Martin, 13 Dec 2026): a YouTube clip he picked ("Pure Batmobile 1989 sound",
# youtube.com/shorts/_msPuI7e2ho), downloaded on his PC as Downloads/tr-batmobile-sound.wav. It holds the turbine's whine
# sweeping up again and again (2.4 .. 5.9 kHz) over a low rumble, and the bangs of the backfire out of the tail's nozzle.
# This cuts it the way the recorded engines are cut, into public/audio/engine-batmobile.mp3 + audio.json engines.batmobile:
#   loops (kind idle / on / off) at the whine's pitch, each `f` = whine Hz / 60, played by the recorded-engine player
#   (main.js setCar / update: mixed and pitched by revs), with a crossfade of x samples;
#   bangs (`bangs`: s, n), the backfire takes, played on every pop (main.js audio.pop, voiceEvent).
# python3 scripts/audio/batmobile-clip.py <tr-batmobile-sound.wav>      (pip install soundfile scipy; ffmpeg)
import sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample_poly
SR = 32000
x, sr = sf.read( sys.argv[ 1 ] ); x = x.mean( 1 ) if x.ndim > 1 else x
x = resample_poly( x, SR, sr ); sr = SR
x = sosfiltfilt( butter( 2, 28, 'hp', fs = sr, output = 'sos' ), x )
x /= np.max( np.abs( x ) ) * 1.05

# bangs: broadband level jumping 6 dB over the running median, at least 1 s apart
w = int( sr * 0.005 ); e = 20 * np.log10( np.sqrt( np.convolve( x ** 2, np.ones( w ) / w, 'same' ) )[ :: w ] + 1e-7 )
from scipy.ndimage import median_filter
base = median_filter( e, 401 )
bangs = []
for i in range( 1, len( e ) ):
	if e[ i ] - base[ i ] > 6.5 and e[ i - 1 ] - base[ i - 1 ] <= 6.5 and ( not bangs or i * 0.005 - bangs[ -1 ] > 1.0 ) and 0.3 < i * 0.005 < len( x ) / sr - 1: bangs.append( i * 0.005 )
print( 'bangs at', [ round( b, 2 ) for b in bangs ] )

# the whine's pitch every 25 ms (strongest peak 1.8 .. 6.5 kHz)
hop = int( sr * 0.025 ); N = 4096; f = np.fft.rfftfreq( N, 1 / sr ); band = ( f > 1800 ) & ( f < 6500 ); win = np.hanning( N )
pitch = []
for s in range( 0, len( x ) - N, hop ):
	S = np.abs( np.fft.rfft( x[ s : s + N ] * win ) ); pitch.append( f[ band ][ S[ band ].argmax() ] )
pitch = np.array( pitch )
def near_bang( t0, t1 ): return any( t0 - 0.35 < b < t1 + 0.15 for b in bangs )
# loops of 0.5 s where the whine is steady enough (glides under 9 % across the window), one per target pitch
L = 0.5; loops = []
for target in [ 2500, 2750, 3050, 3400, 3800, 4250, 4750, 5300, 5850 ]:
	best = None
	for k in range( len( pitch ) ):
		t0 = k * hop / sr; t1 = t0 + L
		if t1 > len( x ) / sr - 0.3 or near_bang( t0, t1 ): continue
		seg = pitch[ k : k + int( L * sr / hop ) ]
		if len( seg ) < 5: continue
		med = np.median( seg )
		if abs( med - target ) / target > 0.05 or ( seg.max() - seg.min() ) / med > 0.09: continue
		score = abs( med - target ) / target + ( seg.max() - seg.min() ) / med
		if best is None or score < best[ 0 ]: best = ( score, t0, med )
	if best: loops.append( ( best[ 1 ], best[ 2 ] ) ); print( 'loop', target, 'at', round( best[ 1 ], 2 ), 'whine', int( best[ 2 ] ) )
assert len( loops ) >= 4, loops

X = int( sr * 0.06 )  # crossfade
out = [ np.zeros( int( sr * 0.12 ) ) ]; pos = len( out[ 0 ] ); meta = []
for i, ( t0, wh ) in enumerate( sorted( loops, key = lambda a: a[ 1 ] ) ):
	s0 = int( t0 * sr ); n = int( L * sr ) + X
	seg = x[ s0 : s0 + n ]
	fr = round( wh / 60, 3 )
	for kind in ( [ 'idle' ] if i == 0 else [ 'on', 'off' ] ):
		meta.append( { 'kind': kind, 'f': fr, 'x': X, 's': pos, 'n': n, 'key': f'{kind}{i}' } )
	out.append( seg ); pos += n
	out.append( np.zeros( int( sr * 0.05 ) ) ); pos += int( sr * 0.05 )
# the idle loop also stands in the on / off sets (the player always mixes the idle in)
bm = []
for b in bangs:
	s0 = int( ( b - 0.03 ) * sr ); n = int( 0.75 * sr )
	seg = x[ s0 : s0 + n ].copy(); fade = int( 0.15 * sr ); seg[ -fade : ] *= np.linspace( 1, 0, fade ) ** 2
	bm.append( { 's': pos, 'n': n } ); out.append( seg ); pos += n
	out.append( np.zeros( int( sr * 0.05 ) ) ); pos += int( sr * 0.05 )
y = np.concatenate( out )
sf.write( '/tmp/engine-batmobile.wav', y, sr )
subprocess.run( [ 'ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/engine-batmobile.wav', '-ac', '1', '-ar', str( sr ), '-b:a', '96k', 'public/audio/engine-batmobile.mp3' ], check = True )
# an MP3 starts late by its encoder delay: find the offset of the first loop the way pack.py does (the leading silence)
P = 'public/audio/audio.json'
d = json.load( open( P ) )
fs = sorted( m[ 'f' ] for m in meta )
d[ 'engines' ][ 'batmobile' ] = { 'file': 'engine-batmobile.mp3', 'sr': sr, 'fIdle': fs[ 0 ], 'fTop': fs[ -1 ], 'loops': meta, 'bangs': bm, 'clip': True }
json.dump( d, open( P, 'w' ), separators = ( ',', ':' ) )
print( 'loops', len( meta ), 'bangs', len( bm ), 'mp3 written' )
