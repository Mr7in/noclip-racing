// Every car of CAR_SPECS has its garage card (src/car-info.js): year, engine and story in both languages, sane figures.
import { CAR_SPECS } from '../src/vehicle.js';
import { CAR_INFO, carFigures } from '../src/car-info.js';
const bad = [], no = ( id, w ) => bad.push( `${ id }: ${ w }` );
for ( const sp of CAR_SPECS ) {

	const I = CAR_INFO[ sp.id ];
	if ( ! I ) { no( sp.id, 'no card' ); continue; }
	if ( ! I.year || ( I.engine || [] ).length !== 2 ) no( sp.id, 'year or engine missing' );
	for ( const [ i, s ] of [ 0, 1 ].map( k => [ k, ( I.story || [] )[ k ] || '' ] ) ) if ( s.length < 100 || s.length > 290 || /[—–·]/.test( s ) ) no( sp.id, `story ${ i } is ${ s.length } characters or has a dash / middle dot` );
	if ( I.size && ! sp.moto && ! ( I.size[ 0 ] > 3500 && I.size[ 0 ] < 8500 && I.size[ 1 ] > 1600 && I.size[ 1 ] < 2600 ) ) no( sp.id, 'size' );
	if ( I.kw && Math.abs( I.kw / ( sp.hp * 0.7355 ) - 1 ) > 0.03 ) no( sp.id, `kw ${ I.kw } does not match ${ sp.hp } hp` );
	if ( carFigures( sp, false ).some( f => /NaN|undefined/.test( f.join() ) ) ) no( sp.id, 'a figure is empty' );

}
for ( const id in CAR_INFO ) if ( ! CAR_SPECS.some( c => c.id === id ) ) no( id, 'a card without a car' );
if ( bad.length ) { console.error( 'car cards:\n  ' + bad.join( '\n  ' ) ); process.exit( 1 ); }
console.log( `car cards ok: ${ CAR_SPECS.length } cars` );
