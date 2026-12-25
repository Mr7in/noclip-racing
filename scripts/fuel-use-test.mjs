// Fuel use (src/fuel-use.js) on the real handling model: calm driving is cheap, flat out empties the tank several times faster
import { Vehicle, CAR_SPECS, ASSIST_PRESETS } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
import { FuelUse, burnK, ECO, EV_K } from '../src/fuel-use.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), bad = [];
const mk = id => { const v = new Vehicle( world ); v.model = 'drive'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...ASSIST_PRESETS.medium, box: 'auto' } ); return v; };
const STYLE = {
	calm: ( c, k ) => { c.throttle = Math.max( 0, Math.min( 0.25, ( 50 - k ) * 0.06 ) ); },
	wild: ( c, k, t ) => { const on = t % 14 < 10; c.throttle = on ? 1 : 0; c.brake = ! on && k > 40 ? 0.9 : 0; },
};
for ( const id of [ 'touring', 'rally', 'golf2', 'cuda', 'f108', 'ioniq5n' ] ) {

	const R = {};
	for ( const s in STYLE ) {

		const v = mk( id ), c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }, F = new FuelUse(); let m = 0, b = 0;
		for ( let t = 0; t < 90; t += DT ) { STYLE[ s ]( c, Math.abs( v.speed ) * 3.6, t ); v.update( DT, c ); const k = Math.abs( v.speed ) * 3.6, d = k / 3.6 * DT; F.tick( DT, { spec: v.spec, rpm: v.rpm, gas: c.throttle, brake: c.brake, inGear: v.gear !== 0, kmh: k } ); m += d; if ( k > 5 ) b += d * burnK( F.burn ); }
		R[ s ] = { l: F.total / m * 1e5 / ( v.spec.ev ? EV_K : 1 ), km: 38 * m / b };

	}
	if ( R.calm.l > ECO * 1.15 || R.calm.km < 40 ) bad.push( `${id}: calm ${R.calm.l.toFixed( 1 )} L/100, ${R.calm.km.toFixed( 0 )} km a tank` );
	if ( R.wild.km > R.calm.km / 2 || R.wild.km < 9 ) bad.push( `${id}: flat out ${R.wild.km.toFixed( 0 )} km a tank against ${R.calm.km.toFixed( 0 )}` );
	console.log( `  ${id}: calm ${R.calm.l.toFixed( 1 )} (${R.calm.km.toFixed( 0 )} km), wild ${R.wild.l.toFixed( 1 )} (${R.wild.km.toFixed( 0 )} km)` );

}
{ // foot off in gear: the injectors are shut; how far a car rolls (achievement 208)

	const v = mk( 'touring' ), c = { throttle: 1, brake: 0, steer: 0, handbrake: false, analog: true }, F = new FuelUse(); let m = 0, t = 0;
	while ( v.speed * 3.6 < 160 && t < 60 ) { v.update( DT, c ); t += DT; } c.throttle = 0; let u = 1;
	for ( t = 0; t < 120 && v.speed > 5; t += DT ) { v.update( DT, c ); m += v.speed * DT; F.tick( DT, { spec: v.spec, rpm: v.rpm, gas: 0, brake: 0, inGear: true, kmh: v.speed * 3.6 } ); if ( t > 2 && t < 2.1 ) u = F.now; }
	if ( u > 0.1 ) bad.push( `foot off still drinks ${u}` );
	console.log( `  rolls ${m.toFixed( 0 )} m from 160 km/h` );

}
if ( bad.length ) { console.error( 'fuel-use:\n  ' + bad.join( '\n  ' ) ); process.exit( 1 ); }
console.log( 'fuel use ok' );
