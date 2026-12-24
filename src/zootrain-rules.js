// zootrain.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// The zoo's children's train (Martin, 23 Dec 2026: "lisa loomaaeda rongirajale rong, see on lasteatraktsioon. sõidad autoga kõrvale ja saad sõita", with a photo of it):
// a black steam-type engine with red wheel rims and one open turquoise wagon under a yellow and white awning, on the map's own closed loop of narrow track (169 m).
// It goes round by itself and halts at its stop. A car that comes near makes it stand; beside it the player may take the driver's seat (Enter / D-pad down / a tap):
// the pedals and the camera are the car's own, one to one, only the train is heavy; the horn is its whistle. The same key ends the ride; the car has stood where it was left.
export const T = [ - 4457.32, 1338.92, - 4472.74, 1322.62, - 4486.08, 1308.51, - 4488.59, 1306.54, - 4491.53, 1305.12, - 4494.66, 1304.48, - 4498.05, 1304.62, - 4500.67, 1305.21, - 4503.13, 1306.42, - 4505.51, 1308.11, - 4507.09, 1309.83, - 4508.44, 1311.91, - 4509.52, 1314.69, - 4509.94, 1317.92, - 4509.61, 1320.81, - 4508.24, 1324.25, - 4506.16, 1327.12, - 4477.32, 1357.82, - 4474.69, 1359.82, - 4471.35, 1361.43, - 4468.5, 1361.98, - 4465.24, 1361.8, - 4462.37, 1360.93, - 4460.21, 1359.75, - 4458.37, 1358.3, - 4456.49, 1356.06, - 4455.11, 1353.7, - 4454.32, 1351.14, - 4453.92, 1347.77, - 4454.34, 1344.61, - 4455.53, 1341.57 ];
export const N = T.length / 2, S = [ 0 ];
for ( let i = 0; i < N; i ++ ) { const j = ( i + 1 ) % N; S.push( S[ i ] + Math.hypot( T[ 2 * j ] - T[ 2 * i ], T[ 2 * j + 1 ] - T[ 2 * i + 1 ] ) ); }

// no tree or street furniture within 3.2 m of the rails (Martin, 23 Dec 2026: trees stood on the track)
export function zooTrackClear( x, z ) {

	if ( x < - 4515 || x > - 4448 || z < 1299 || z > 1367 ) return false;
	for ( let i = 0; i < N; i ++ ) { const j = ( i + 1 ) % N, ax = T[ 2 * i ], az = T[ 2 * i + 1 ], dx = T[ 2 * j ] - ax, dz = T[ 2 * j + 1 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ); if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < 3.2 ) return true; }
	return false;

}
