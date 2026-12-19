# L-EST97 (EPSG:3301) from WGS84, the same formulas as src/lest.js.
import math
a = 6378137; f = 1 / 298.257222101; e = math.sqrt( 2 * f - f * f ); D = math.pi / 180
phi1, phi2, phi0, lam0 = 58 * D, ( 59 + 1 / 3 ) * D, 57.51755393055556 * D, 24 * D
FE, FN = 500000, 6375000
m = lambda p: math.cos( p ) / math.sqrt( 1 - e * e * math.sin( p ) ** 2 )
t = lambda p: math.tan( math.pi / 4 - p / 2 ) / ( ( 1 - e * math.sin( p ) ) / ( 1 + e * math.sin( p ) ) ) ** ( e / 2 )
n = ( math.log( m( phi1 ) ) - math.log( m( phi2 ) ) ) / ( math.log( t( phi1 ) ) - math.log( t( phi2 ) ) )
F = m( phi1 ) / ( n * t( phi1 ) ** n )
rho = lambda p: a * F * t( p ) ** n
rho0 = rho( phi0 )
def to_lest( lat, lon ):
	r = rho( lat * D ); th = n * ( lon * D - lam0 )
	return FE + r * math.sin( th ), FN + rho0 - r * math.cos( th )
