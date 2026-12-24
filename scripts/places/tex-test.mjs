// The baked place textures (src/place-tex.js, the place constitution's article 5): every texture of the manifest has its file, and its half-size copy
// where the manifest says so; no file in public/tex is left without a row.   node scripts/places/tex-test.mjs
import fs from 'node:fs';
import path from 'node:path';
const root = path.join( path.dirname( new URL( import.meta.url ).pathname ), '..', '..' ), dir = path.join( root, 'public', 'tex' );
const man = JSON.parse( fs.readFileSync( path.join( root, 'src', 'place-tex.json' ), 'utf8' ) ), want = new Set(), bad = [];
for ( const [ name, m ] of Object.entries( man ) ) for ( const suf of m.s ? [ '', '_s' ] : [ '' ] ) {

	const f = name + suf + '.webp'; want.add( f );
	if ( ! fs.existsSync( path.join( dir, f ) ) ) bad.push( 'missing public/tex/' + f );
	else if ( fs.statSync( path.join( dir, f ) ).size > 600 * 1024 ) bad.push( 'over 600 kB: public/tex/' + f );
	if ( ! suf && ! m.s && m.w * m.h > 400000 ) bad.push( name + ': over 0.4 MP without a half-size copy' );

}
for ( const p of fs.readdirSync( dir ) ) for ( const f of fs.readdirSync( path.join( dir, p ) ) ) if ( ! want.has( p + '/' + f ) ) bad.push( 'not in src/place-tex.json: public/tex/' + p + '/' + f );
if ( bad.length ) { console.error( bad.join( '\n' ) ); process.exit( 1 ); }
console.log( 'place textures:', Object.keys( man ).length, 'in the manifest,', want.size, 'files' );
