// What may never stand on the public blog. build.mjs runs it over every article and every page it writes and writes nothing when it finds
// something; `npm test` runs it again over public/blog. node scripts/blog/guard.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RULES = [
	[ 'the owner or his company', /noclip|\bmartin\b|\blond\b|mr7in|scorestars/i ],
	[ 'the repository', /github\.com|gitlab|\bpull request #?\d|\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/i ],
	[ 'a server address', /\/api\b|\/map\/dev|workers\.dev|wss?:\/\/|\blocalhost\b|\b\d{1,3}(\.\d{1,3}){3}\b/i ],
	[ 'a switch of the game or a tool', /[?&](robot|bench|notrack|nobake|noglint|nobc|texbytes|carwarm|ghost|paid|lang|c)\b|__game|__tr\b/i ],
	[ 'a file of the source', /\b(src|scripts|worker|migrations|public)\/|\.claude|wrangler|CLAUDE\.md|AGENTS\.md|\b[\w-]+\.(mjs|jsonc|py|sql|glsl)\b/ ],
	[ 'a setting by name', /\b[A-Z][A-Z0-9]+(_[A-Z0-9]+)+\b/ ],
	[ 'a secret by name', /\b(api[ _-]?key|upload key|webhook|bearer|passwords?|session token)\b|\b(sk|pk|re|whsec|ghp|plink|acct)_\w+/i ],
	[ 'the database or the store', /\b(D1|R2|bench_run|robot_shots|map_kv|mly_jobs|purchases table|bucket)\b/ ],
	[ 'how cheating is caught or load is limited', /rate.?limit|anti.?cheat|per IP\b|requests? an hour|limit guard|plausib\w+ check/i ],
	[ 'accounts, payments', /stripe|resend|payment link|oauth/i ],
	[ 'an e-mail address', /[\w.+-]+@[\w-]+\.\w+/ ],
	[ 'a secret car', /batmobile|vandura|a-team|secret car/i ],
	[ 'a link that is not https', /http:\/\/(?!www\.(w3\.org|sitemaps\.org))/i ],
	[ 'the house style (no em dash, no middle dot)', /[—·]/ ],
];

// a page's own frame (schema addresses, our own file names) is not text of an article
const clean = t => t.replace( /(src|href)="\/(blog|fonts|favicon)[^"]*"/g, '' ).replace( /https:\/\/tallinn\.racing\/blog[^\s"<)]*/g, '' );
export function check( name, text ) {

	const t = clean( text ), out = [], LIB = /(^|\/)ui\.(js|css)$/.test( name ); // ui.js holds React's and Radix's own code: only the names, mail and secret rules are asked of it
	const ASK = LIB ? RULES.filter( r => /^(the owner|an e-mail|a secret car|accounts)/.test( r[ 0 ] ) ) : RULES;
	for ( const [ why, re ] of ASK ) { const m = re.exec( t ); if ( m ) out.push( `${name}: ${why}: "${t.slice( Math.max( 0, m.index - 30 ), m.index + m[ 0 ].length + 30 ).replace( /\s+/g, ' ' )}"` ); }
	return out;

}

// pictures: WebP with nothing but the picture in it (no EXIF, no XMP: those can hold a place, a machine or a name)
export function checkPicture( name, buf ) { return buf.toString( 'latin1', 0, 4 ) !== 'RIFF' ? [ name + ': not a WebP file' ] : /EXIF|XMP /.test( buf.toString( 'latin1' ).slice( 0, 64 ) ) || ( buf[ 12 ] === 86 && buf.toString( 'latin1', 12, 16 ) === 'VP8X' && buf[ 20 ] & 0x0c ) ? [ name + ': carries metadata' ] : []; }

export function checkOut( dir ) {

	const out = [];
	for ( const f of readdirSync( dir, { recursive: true } ) ) {

		if ( /\.(html|xml|js|css|svg)$/.test( f ) ) out.push( ...check( f, readFileSync( dir + '/' + f, 'utf8' ) ) );
		else if ( /\.webp$/.test( f ) ) out.push( ...checkPicture( f, readFileSync( dir + '/' + f ) ) );
		else if ( /\.\w+$/.test( f ) ) out.push( f + ': only html, xml, js, css and webp belong here' );

	}
	return out;

}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {

	// the guard itself: it must catch what it is for
	for ( const bad of [ 'made by noclip OÜ', 'POST /api/x', 'see src/main.js', 'the var LIVE_REQ_DAY', 'commit 1fd2ad3c', 'mail racing@x.ee', 'http://a.ee', 'open ?robot' ] ) if ( ! check( 't', bad ).length ) throw new Error( 'blog guard is blind to: ' + bad );
	for ( const good of [ 'Three deaf decades of effaced facades', 'p99 of 16.7 ms on 1920 x 1080', 'https://tallinn.racing/blog/a' ] ) if ( check( 't', good ).length ) throw new Error( 'blog guard is too strict: ' + check( 't', good ) );
	const bad = checkOut( 'public/blog' );
	if ( bad.length ) { console.error( 'BLOG GUARD\n' + bad.join( '\n' ) ); process.exit( 1 ); }
	console.log( 'blog guard ok' );

}
