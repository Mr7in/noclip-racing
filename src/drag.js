import * as THREE from 'three';
import { t } from './i18n.js';
import { launchZone } from './launch.js';
import * as D from './drag-core.js';
import { staggerAdds } from './reveal.js';

// The drag race's look and feel round the run (modes.js dragRun): the light tree and the lines on the strip, drawn only while a
// run is on, and the big rev bar with its green zone. The numbers are in drag-core.js.
const HUD = '<div class="dg-main"><b class="dg-gear"></b><div class="dg-bar"><i class="dg-zone"></i><i class="dg-fill"></i></div></div>' +
	'<div class="dg-low"><span class="dg-tree"><i></i><i></i><i></i><i class="g"></i><i class="r"></i></span><small></small></div>';
const START = { perfect: [ 'IDEAALNE START', 'perfect' ], good: [ 'HEA START', 'good' ], high: [ 'LIIGA KÕRGED PÖÖRDED', 'late' ], low: [ 'LIIGA MADALAD PÖÖRDED', 'early' ] };
const WORD = { perfect: 'IDEAALNE', good: 'HEA', early: 'VARA', late: 'HILJA' };

export class Drag {

	constructor( scene, world, el ) {

		this.scene = scene; this.world = world; this.el = el; this.group = null; this.sag = 0; this.sagT = 0; this.sagD = 1; this.wordT = 0; this.shown = '';
		el.innerHTML = HUD;
		this.bulbs = [ ...el.querySelectorAll( '.dg-tree i' ) ];
		this.gearEl = el.querySelector( '.dg-gear' ); this.zoneEl = el.querySelector( '.dg-zone' ); this.fillEl = el.querySelector( '.dg-fill' ); this.noteEl = el.querySelector( 'small' );

	}

	// lines and the tree, laid when the ground is in (the first frame of the countdown)
	build() {

		const W = this.world, g = new THREE.Group(), Q = new THREE.Matrix4();
		const y = ( s, c ) => { const [ x, z ] = D.at( s, c ); return W.ground( x, z, W.height( x, z ) + 3 ); };
		// paint: quads laid over the asphalt (which is drawn 5..8 cm over the ground the wheels use)
		const P = [], C = [], quad = ( s0, c0, s1, c1, k ) => { const v = [ [ s0, c0 ], [ s1, c0 ], [ s1, c1 ], [ s0, c1 ] ].map( ( [ s, c ] ) => { const [ x, z ] = D.at( s, c ); return [ x, y( s, c ) + 0.1, z ]; } ); for ( const i of [ 0, 2, 1, 0, 3, 2 ] ) { P.push( ...v[ i ] ); C.push( k, k, k ); } };
		const L = 1.5, R = 8.6, F = D.START + D.DIST;
		quad( D.START, L, D.START + 0.3, R, 0.8 ); // the start line
		for ( let i = 0; i < 2; i ++ ) for ( let j = 0; j < 12; j ++ ) { const w = ( R - L ) / 12; quad( F + i * 0.6, L + j * w, F + i * 0.6 + 0.6, L + ( j + 1 ) * w, ( i + j ) % 2 ? 0.03 : 0.8 ); }
		const geo = new THREE.BufferGeometry(); geo.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); geo.setAttribute( 'color', new THREE.Float32BufferAttribute( C, 3 ) ); geo.computeVertexNormals();
		const paint = new THREE.Mesh( geo, new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ) ); paint.receiveShadow = true; g.add( paint );
		// the tree stands between the lanes, 12 m past the line: a post and two columns of five lamps
		const s = D.START + 12, [ x, z ] = D.at( s, D.MID ), y0 = y( s, D.MID );
		const post = new THREE.InstancedMesh( new THREE.BoxGeometry( 1, 1, 1 ), new THREE.MeshLambertMaterial( { color: 0x15171b } ), 2 );
		const turn = new THREE.Quaternion().setFromAxisAngle( new THREE.Vector3( 0, 1, 0 ), D.YAW );
		post.setMatrixAt( 0, Q.compose( new THREE.Vector3( x, y0 + 0.5, z ), turn, new THREE.Vector3( 0.12, 1.1, 0.12 ) ) );
		post.setMatrixAt( 1, Q.compose( new THREE.Vector3( x, y0 + 1.85, z ), turn, new THREE.Vector3( 0.62, 1.7, 0.16 ) ) ); g.add( post );
		const lamps = this.lamps = new THREE.InstancedMesh( new THREE.CircleGeometry( 0.12, 14 ), new THREE.MeshBasicMaterial( { fog: false } ), 10 );
		const back = turn.clone().multiply( new THREE.Quaternion().setFromAxisAngle( new THREE.Vector3( 0, 1, 0 ), Math.PI ) ), dark = new THREE.Color( 0.03, 0.03, 0.03 );
		for ( let k = 0; k < 10; k ++ ) { const c = D.MID + ( k < 5 ? 0.16 : - 0.16 ), [ px, pz ] = D.at( s - 0.1, c ); lamps.setMatrixAt( k, Q.compose( new THREE.Vector3( px, y0 + 2.5 - ( k % 5 ) * 0.32, pz ), back, new THREE.Vector3( 1, 1, 1 ) ) ); lamps.setColorAt( k, dark ); }
		g.add( lamps );
		g.traverse( m => { if ( m.isInstancedMesh ) m.frustumCulled = false; } );
		return g;

	}

	show() {

		if ( ! this.group ) { this.group = staggerAdds( this.build() ); this.scene.add( this.group ); }
		this.group.visible = true; this.shown = ''; this.setLights( 0, false, false );
		this.el.className = 'on'; this.sagT = 0; this.wordT = 0; this.note( '' );

	}

	hide() {

		// the ground under it may be laid again before the next run: built anew each time
		if ( this.group ) { this.scene.remove( this.group ); this.group.traverse( m => { if ( m.geometry ) { m.geometry.dispose(); m.material.dispose(); } if ( m.isInstancedMesh ) m.dispose(); } ); this.group = null; }
		this.el.className = ''; this.sagT = 0;

	}

	setLights( amber, green, red ) {

		const key = amber + '|' + green + '|' + red;
		if ( this.shown === key || ! this.group ) return;
		this.shown = key;
		const on = [ amber > 0 && ! green, amber > 1 && ! green, amber > 2 && ! green, green, red ], col = [ [ 1, 0.55, 0.02 ], [ 1, 0.55, 0.02 ], [ 1, 0.55, 0.02 ], [ 0.05, 1, 0.2 ], [ 1, 0.05, 0.03 ] ], c = new THREE.Color();
		for ( let k = 0; k < 10; k ++ ) { const j = k % 5, own = k < 5; this.lamps.setColorAt( k, on[ j ] && ( own || j !== 4 ) ? c.setRGB( ...col[ j ] ) : c.setRGB( ...col[ j ].map( v => v * 0.06 + 0.01 ) ) ); }
		this.lamps.instanceColor.needsUpdate = true;
		this.bulbs.forEach( ( b, j ) => b.classList.toggle( 'on', on[ j ] ) );

	}

	note( s, cls = '' ) { if ( this.noteEl.textContent !== s ) this.noteEl.textContent = s; this.noteEl.className = cls; }

	// a gear change came: its word and its effect on the engine; returns the seconds it takes (vehicle.js shift)
	shifted( spec, g ) {

		const S = D.SAG[ g ];
		if ( S ) { this.sag = S[ 0 ]; this.sagD = this.sagT = S[ 1 ]; } else this.sagT = 0;
		this.note( t( WORD[ g ] ), g ); this.wordT = 0.9;
		return D.shiftTime( spec, g );

	}

	// the revs at the start, graded by src/launch.js (its own bar stays hidden in a drag race)
	launched( kind ) { const w = START[ kind ]; if ( w ) { this.note( t( w[ 0 ] ), w[ 1 ] ); this.wordT = 1.1; } }

	// every frame of a run: the bar; returns the share of the torque that is gone (main.js readInput, drive.js launchBog)
	step( dt, v, racing, start = false ) {

		const S = v.spec, lim = S.limit, lo = lim * ( start ? 0.1 : 0.35 ), pc = r => Math.max( 0, Math.min( 100, ( r - lo ) / ( lim - lo ) * 100 ) ), last = v.gear >= S.gears.length;
		const [ a, b ] = start ? launchZone( S ) : D.zone( S, v.gear ), rpm = v.rpm || 0, on = start || racing && ! last;
		this.el.classList.toggle( 'start', start );
		this.gearEl.textContent = v.gear > 0 ? v.gear : v.gear < 0 ? 'R' : 'N';
		this.zoneEl.style.left = pc( a ).toFixed( 1 ) + '%'; this.zoneEl.style.width = ( pc( b ) - pc( a ) ).toFixed( 1 ) + '%'; this.zoneEl.style.opacity = on ? 1 : 0;
		this.fillEl.style.width = pc( rpm ).toFixed( 1 ) + '%';
		this.el.classList.toggle( 'in', on && rpm >= a && rpm <= b ); this.el.classList.toggle( 'hi', on && rpm > b );
		if ( this.wordT > 0 && ( this.wordT -= dt ) <= 0 ) this.note( '' );
		let cut = 0;
		if ( this.sagT > 0 ) { this.sagT = Math.max( 0, this.sagT - dt ); cut = this.sag * this.sagT / this.sagD; }
		if ( racing && ! last && v.shiftT <= 0 && rpm > b ) cut = Math.max( cut, D.LIMIT_CUT );
		return cut;

	}

}
