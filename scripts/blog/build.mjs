// The public blog (https://tallinn.racing/blog/): scripts/blog/posts/*.md -> public/blog/*.html, feed.xml, and the blog's rows of sitemap.xml.
//   node scripts/blog/build.mjs
// How to write an article: .claude/rules/blog.md. The pages are static, in git, with no outside script, form or comment; guard.mjs reads
// everything first and nothing is written when it finds a thing that may not be public.
import { readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { check, checkPicture } from './guard.mjs';
if ( ! existsSync( 'scripts/blog/ui/dist/ssr/server.js' ) ) throw new Error( 'build the interactive parts first: cd scripts/blog/ui && npm ci && npm run build' );
const { draw } = await import( './ui/dist/ssr/server.js' ), HIST = JSON.parse( readFileSync( 'scripts/blog/ui/history.json', 'utf8' ) );

const POSTS = 'scripts/blog/posts/', OUT = 'public/blog/', SITE = 'https://tallinn.racing';
const esc = s => String( s ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );
const errs = [];

// width and height out of a WebP's head, so the page does not jump while pictures load
function size( name ) {

	const f = OUT + 'img/' + name + '.webp';
	if ( ! existsSync( f ) ) { errs.push( 'no picture ' + f ); return [ 1280, 720 ]; }
	const b = readFileSync( f ), k = b.toString( 'latin1', 12, 16 );
	errs.push( ...checkPicture( f, b ) );
	if ( k === 'VP8 ' ) return [ b.readUInt16LE( 26 ) & 0x3fff, b.readUInt16LE( 28 ) & 0x3fff ];
	if ( k === 'VP8L' ) { const n = b.readUInt32LE( 21 ); return [ ( n & 0x3fff ) + 1, ( n >> 14 & 0x3fff ) + 1 ]; }
	return [ b.readUIntLE( 24, 3 ) + 1, b.readUIntLE( 27, 3 ) + 1 ];

}

// an interactive part (scripts/blog/ui/parts): its first state stands in the page, the script takes over from there
const part = ( name, props = {} ) => `<div class="ui" data-ui="${name}" data-props="${esc( JSON.stringify( props ) )}">${draw( name, props )}</div>`;

const img = ( n, alt, eager ) => { const [ w, h ] = size( n ); return `<img src="/blog/img/${n}.webp" width="${w}" height="${h}" alt="${esc( alt )}"${eager ? '' : ' loading="lazy"'} decoding="async">`; };
const inline = s => esc( s ).replace( /`([^`]+)`/g, '<code>$1</code>' ).replace( /\*\*([^*]+)\*\*/g, '<b>$1</b>' ).replace( /\[([^\]]+)\]\((https:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>' );

// the few marks an article needs: ## heading, - list, | table |, > note, ![caption](name), ![caption](before|after), {{figure name}}, {{ui Part {json}}}
function html( md ) {

	const out = [];
	for ( const block of md.trim().split( /\n\s*\n/ ) ) {

		const L = block.split( '\n' ); let m;
		if ( ( m = /^## (.+)$/.exec( block ) ) ) out.push( `<h2>${inline( m[ 1 ] )}</h2>` );
		else if ( ( m = /^\{\{figure ([\w-]+)\}\}$/.exec( block ) ) ) out.push( `<figure class="draw">${readFileSync( 'scripts/blog/figures/' + m[ 1 ] + '.svg', 'utf8' )}</figure>` );
		else if ( ( m = /^\{\{ui (\w+)(?: (\{[^]*\}))?\}\}$/.exec( block ) ) ) out.push( `<figure class="part">${part( m[ 1 ], m[ 2 ] ? JSON.parse( m[ 2 ] ) : {} )}</figure>` );
		else if ( ( m = /^!\[([^\]]+)\]\(([\w-]+)\|([\w-]+)\)$/.exec( block ) ) ) {

			const [ w, h ] = size( m[ 2 ] );
			out.push( `<figure class="ba" style="--r:${w}/${h}"><div class="ba-box"><div class="ba-pic ba-a">${img( m[ 2 ], 'Before: ' + m[ 1 ] )}<span>Before</span></div><div class="ba-pic ba-b">${img( m[ 3 ], 'After: ' + m[ 1 ] )}<span>After</span></div></div><figcaption>${inline( m[ 1 ] )}</figcaption></figure>` );

		} else if ( ( m = /^!\[([^\]]+)\]\(([\w-]+)\)$/.exec( block ) ) ) out.push( `<figure>${img( m[ 2 ], m[ 1 ] )}<figcaption>${inline( m[ 1 ] )}</figcaption></figure>` );
		else if ( L.every( l => l.startsWith( '- ' ) ) ) out.push( '<ul>' + L.map( l => `<li>${inline( l.slice( 2 ) )}</li>` ).join( '' ) + '</ul>' );
		else if ( L.every( l => l.startsWith( '|' ) ) ) { const R = L.filter( l => ! /^\|[-| ]+\|$/.test( l ) ).map( l => l.slice( 1, -1 ).split( '|' ).map( c => inline( c.trim() ) ) ); out.push( `<div class="tw"><table><tr>${R[ 0 ].map( c => `<th>${c}</th>` ).join( '' )}</tr>${R.slice( 1 ).map( r => `<tr>${r.map( c => `<td>${c}</td>` ).join( '' )}</tr>` ).join( '' )}</table></div>` ); }
		else if ( L.every( l => l.startsWith( '> ' ) ) ) out.push( `<p class="note">${inline( L.map( l => l.slice( 2 ) ).join( ' ' ) )}</p>` );
		else out.push( `<p>${inline( L.join( ' ' ) )}</p>` );

	}
	if ( out.some( o => /\{\{/.test( o.replace( /data-props="[^"]*"/g, '' ) ) ) ) errs.push( 'a mark {{ }} was not read: ' + md.trim().slice( 0, 60 ) );
	return out.join( '\n' );

}

const posts = readdirSync( POSTS ).filter( f => f.endsWith( '.md' ) ).map( f => {

	const t = readFileSync( POSTS + f, 'utf8' ), m = /^---\n([^]*?)\n---\n([^]*)$/.exec( t );
	if ( ! m ) throw new Error( f + ': no head' );
	const p = Object.fromEntries( m[ 1 ].split( '\n' ).map( l => { const i = l.indexOf( ':' ); return [ l.slice( 0, i ).trim(), l.slice( i + 1 ).trim() ]; } ) );
	for ( const k of [ 'title', 'date', 'summary', 'cover', 'used' ] ) if ( ! p[ k ] ) errs.push( f + ': no ' + k );
	errs.push( ...check( f, t ) );
	return { ...p, slug: f.replace( /\.md$/, '' ), body: m[ 2 ] };

} ).sort( ( a, b ) => b.date.localeCompare( a.date ) || ( b.order || 0 ) - ( a.order || 0 ) );

const day = ( d, y = true ) => new Date( d + 'T12:00:00Z' ).toLocaleDateString( 'en-GB', { day: 'numeric', month: 'long', ...( y ? { year: 'numeric' } : {} ), timeZone: 'UTC' } );
const page = ( { title, desc, path, cover, type, main, ld } ) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc( title )}</title>
<meta name="description" content="${esc( desc )}">
<meta name="theme-color" content="#0d1017">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="Tallinn Racing"><meta property="og:title" content="${esc( title )}"><meta property="og:description" content="${esc( desc )}"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}/blog/img/${cover}.webp"><meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}${path}">
<link rel="alternate" type="application/atom+xml" title="Tallinn Racing blog" href="/blog/feed.xml">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/blog/blog.css"><link rel="stylesheet" href="/blog/ui.css">
<script src="/blog/blog.js" defer></script><script type="module" src="/blog/ui.js"></script>
</head>
<body>
<header class="top"><a class="home" href="/blog/"><img src="/favicon.svg" width="34" height="34" alt=""><span>Tallinn Racing</span> <i>blog</i></a><nav><a href="/blog/history">History</a><a class="play" href="/">Play the game</a></nav></header>
<main>
${main}
</main>
<footer><p>Everything in Tallinn Racing is made with AI: code, map, tests, and this blog. People drive it, judge it and decide.</p><p>Map data: Maa- ja Ruumiamet (Estonian Land and Spatial Development Board) and OpenStreetMap contributors. Street photos consulted: Mapillary, CC BY-SA.</p><nav><a href="/">The game</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/blog/feed.xml">Feed</a></nav></footer>
</body>
</html>
`;

const guides = posts.filter( p => p.guide ).sort( ( a, b ) => a.guide - b.guide ), log = posts.filter( p => ! p.guide );
const files = {};
files[ 'index.html' ] = page( { title: 'Tallinn Racing blog: a real city in a browser tab, built by AI', desc: 'How AI agents build a drivable, real-scale Tallinn that runs in a browser tab: architecture, tests, rules, and every larger update with pictures from before and after.', path: '/blog/', cover: posts.find( p => p.slug === 'four-weeks' ) ? posts.find( p => p.slug === 'four-weeks' ).cover : posts[ 0 ].cover, type: 'website', main: `<div class="intro"><h1>A real city in a browser tab, built by AI</h1><p>Tallinn Racing is a driving game on the real streets of Tallinn. AI agents write the code, draw the map and test the result. Four weeks of it are below. Drag the day.</p></div>
<div class="wide">${part( 'History' )}</div>
<section class="guides"><h2>How it works</h2><ul>${guides.map( p => `<li><a href="/blog/${p.slug}"><b>${esc( p.title )}</b><span>${esc( p.summary )}</span></a></li>` ).join( '' )}</ul></section>
<section class="log"><h2>Articles</h2><div class="grid">${log.map( ( p, i ) => `<article><a href="/blog/${p.slug}">${img( p.cover, '' )}<h3>${esc( p.title )}</h3><p>${esc( p.summary )}</p><time datetime="${p.date}">${day( p.date, false )}</time></a></article>` ).join( '\n' )}</div></section>` } );

// every entry of the timeline, day by day: the same data as the explorer, readable without it
const KIND = { map: 'Map', play: 'Things to do', drive: 'Driving', cars: 'Cars', look: 'Look', sound: 'Sound', engine: 'Engine', online: 'Online', test: 'Tests' };
errs.push( ...check( 'history.json', HIST.events.map( e => e[ 2 ] ).join( '\n' ) ) );
files[ 'history.html' ] = page( { title: 'The whole history | Tallinn Racing blog', desc: 'Every larger step of Tallinn Racing, day by day since 27 November 2026.', path: '/blog/history', cover: 'pakri', type: 'article', main: `<div class="intro"><h1>The whole history</h1><p>Every larger step since the first day, taken from the project's own log.</p></div>
<div class="wide">${part( 'History' )}</div>
<section class="days">${HIST.days.filter( d => HIST.events.some( e => e[ 0 ] === d[ 0 ] ) ).map( d => `<div><h2>${day( d[ 0 ], false )}</h2><ul>${HIST.events.filter( e => e[ 0 ] === d[ 0 ] ).map( e => `<li><b>${KIND[ e[ 1 ] ]}</b> ${esc( e[ 2 ] )}</li>` ).join( '' )}</ul>${log.filter( p => p.date === d[ 0 ] ).map( p => `<p><a href="/blog/${p.slug}">${esc( p.title )}</a></p>` ).join( '' )}</div>` ).join( '\n' )}</section>` } );

for ( const p of posts ) {

	const L = p.guide ? guides : log, i = L.indexOf( p ), next = L[ i + 1 ] || L[ 0 ];
	files[ p.slug + '.html' ] = page( { title: p.title + ' | Tallinn Racing blog', desc: p.summary, path: '/blog/' + p.slug, cover: p.cover, type: 'article', main: `<article class="post"><h1>${esc( p.title )}</h1><p class="lead">${esc( p.summary )}</p><p class="when"><time datetime="${p.date}">${day( p.date )}</time></p>
${html( p.body )}
<aside><h2>What was used</h2><ul>${p.used.split( ';' ).map( u => `<li>${inline( u.trim() )}</li>` ).join( '' )}</ul></aside></article>
${next && next !== p ? `<nav class="next"><a href="/blog/${next.slug}"><span>Read next</span><b>${esc( next.title )}</b></a><a href="/blog/">All articles</a></nav>` : ''}` } );

}

files[ 'feed.xml' ] = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>Tallinn Racing blog</title><id>${SITE}/blog/</id><link href="${SITE}/blog/"/><link rel="self" href="${SITE}/blog/feed.xml"/><updated>${posts[ 0 ].date}T12:00:00Z</updated><author><name>Tallinn Racing</name></author>
${posts.map( p => `<entry><title>${esc( p.title )}</title><id>${SITE}/blog/${p.slug}</id><link href="${SITE}/blog/${p.slug}"/><updated>${p.date}T12:00:00Z</updated><summary>${esc( p.summary )}</summary></entry>` ).join( '\n' )}
</feed>
`;
for ( const f in files ) errs.push( ...check( f, files[ f ] ) );
if ( errs.length ) { console.error( 'NOT WRITTEN:\n' + [ ...new Set( errs ) ].join( '\n' ) ); process.exit( 1 ); }

for ( const f of readdirSync( OUT ) ) if ( f.endsWith( '.html' ) && ! files[ f ] ) rmSync( OUT + f );
for ( const f in files ) writeFileSync( OUT + f, files[ f ] );
const sm = readFileSync( 'public/sitemap.xml', 'utf8' ).replace( /  <url><loc>https:\/\/tallinn\.racing\/blog[^]*?<\/url>\n/g, '' );
writeFileSync( 'public/sitemap.xml', sm.replace( '</urlset>', [ '', 'history', ...posts.map( p => p.slug ) ].map( s => `  <url><loc>${SITE}/blog/${s}</loc></url>\n` ).join( '' ) + '</urlset>' ) );
console.log( posts.length + ' articles written' );
