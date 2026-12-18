// Agent guard: the rules of AGENTS.md that a machine can check. Runs on every pull request (.github/workflows/agent-guard.yml,
// always the copy on main, never the pull request's own) and by hand before opening one:
//   node scripts/agents/guard.mjs            check the current branch against origin/main
//   node scripts/agents/guard.mjs audit SHA  after a push to main: was the merge reviewed? (opens an issue if not)
// Needs full history of both sides (git fetch origin main) and git 2.38+. No dependencies.
import { execFileSync } from 'node:child_process';
import { statSync, existsSync } from 'node:fs';

const git = ( ...a ) => execFileSync( 'git', a, { encoding: 'utf8', maxBuffer: 1 << 28 } ).trim();
const lines = s => s.split( '\n' ).filter( Boolean );
const env = process.env;
const REPO = env.GITHUB_REPOSITORY || 'Mr7in/noclip-racing', TOKEN = env.GITHUB_TOKEN || '';
const api = async ( path, init ) => {

	const r = await fetch( 'https://api.github.com/repos/' + REPO + path, { ...init, headers: { authorization: 'Bearer ' + TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json' } } );
	if ( ! r.ok ) throw new Error( 'GitHub ' + r.status + ' ' + path );
	return r.json();

};

// who may open pull requests, by branch prefix. claude/ is the integrator and is not held to the path rules.
export const AGENTS = [ 'claude', 'codex', 'chatgpt', 'grok', 'gemini', 'cursor' ];
export const BOSS = 'claude';
// only the integrator changes these: the rules themselves, CI, the backend, the build, the patrol's own ledger
export const PROTECTED = [ /^AGENTS\.md$/, /^CLAUDE\.md$/, /^\.claude\//, /^\.github\//, /^scripts\/agents\//, /^scripts\/perf\/gate\.py$/,
	/^worker\//, /^migrations\//, /^wrangler\.jsonc$/, /^package(-lock)?\.json$/, /^vite\.config\.js$/, /^scripts\/city\.json$/,
	/^scripts\/health\/latest\// ];
export const LIMITS = { behind: 40, files: 60, publicFile: 2 << 20, anyFile: 25 << 20, publicNew: 20 };
export const APPROVED = 'boss-ok'; // the label the integrator puts on a pull request it has reviewed

export const agentOf = branch => { const m = /^([a-z]+)\//.exec( branch || '' ); return m && AGENTS.includes( m[ 1 ] ) ? m[ 1 ] : null; };
export const isProtected = f => PROTECTED.some( re => re.test( f ) );
const isCode = f => /\.(js|mjs|css|html|md|py|yml)$/.test( f );

// the pure part, tested by scripts/agents/guard-test.mjs
export function judge( { branch, files, added, sizes, behind, conflicts, others } ) {

	const fail = [], warn = [], agent = agentOf( branch ), boss = agent === BOSS;
	if ( ! agent ) fail.push( `Branch "${branch}" must be named <agent>/<topic>, agent one of: ${AGENTS.join( ', ' )}.` );
	if ( ! boss ) {

		const p = files.filter( isProtected );
		if ( p.length ) fail.push( `Only the integrator (Claude) changes these files. Describe what you need in the pull request instead:\n  ${p.join( '\n  ' )}` );
		if ( files.length > LIMITS.files ) fail.push( `${files.length} files in one pull request (limit ${LIMITS.files}). Split it: one topic per pull request.` );

	}

	if ( conflicts.length ) fail.push( `Does not merge cleanly into main. Rebase onto main and redo your change on top of what is there now. Never settle a conflict by taking your own side of a file:\n  ${conflicts.join( '\n  ' )}` );
	if ( behind > LIMITS.behind ) fail.push( `${behind} commits behind main (limit ${LIMITS.behind}). Rebase onto main and check again.` );
	for ( const f of files ) {

		const s = sizes[ f ] || 0;
		if ( s > LIMITS.anyFile ) fail.push( `${f} is ${( s / 1048576 ).toFixed( 1 )} MiB: Cloudflare takes at most 25 MiB a file.` );
		else if ( ! boss && f.startsWith( 'public/' ) && s > LIMITS.publicFile ) fail.push( `${f} is ${( s / 1048576 ).toFixed( 1 )} MiB (limit 2 MiB for a file players download). Pack or shrink it.` );

	}

	const fresh = added.filter( f => f.startsWith( 'public/' ) );
	if ( ! boss && fresh.length > LIMITS.publicNew ) fail.push( `${fresh.length} new files under public/ (limit ${LIMITS.publicNew}). Pack them: every file is a request on a phone.` );
	for ( const o of others ) {

		const shared = files.filter( f => o.files.includes( f ) ), data = shared.filter( f => ! isCode( f ) );
		if ( data.length ) fail.push( `Pull request #${o.number} (${o.branch}) is open and changes the same data files. Wait until it is merged, then rebase:\n  ${data.join( '\n  ' )}` );
		else if ( shared.length ) warn.push( `Pull request #${o.number} (${o.branch}) also changes: ${shared.join( ', ' )}. Whichever merges second must rebase.` );

	}

	return { fail, warn };

}

async function check() {

	const base = env.GUARD_BASE || 'origin/main';
	const branch = env.HEAD_REF || git( 'rev-parse', '--abbrev-ref', 'HEAD' );
	const mb = git( 'merge-base', base, 'HEAD' );
	const files = lines( git( 'diff', '--name-only', mb, 'HEAD' ) );
	const added = lines( git( 'diff', '--name-only', '--diff-filter=A', mb, 'HEAD' ) );
	const sizes = {};
	for ( const f of files ) if ( existsSync( f ) ) sizes[ f ] = statSync( f ).size;
	const behind = + git( 'rev-list', '--count', 'HEAD..' + base );
	let conflicts = [];
	try { git( 'merge-tree', '--write-tree', '--name-only', '--no-messages', base, 'HEAD' ); } catch ( e ) { conflicts = lines( String( e.stdout || '' ) ).slice( 1 ); if ( ! conflicts.length ) throw e; }
	const others = [];
	if ( TOKEN && env.PR_NUMBER ) {

		const week = Date.now() - 7 * 864e5;
		for ( const p of await api( '/pulls?state=open&per_page=50' ) ) {

			// the older pull request has the right of way; ones nobody has touched for a week do not hold anyone up
			if ( p.number >= + env.PR_NUMBER || Date.parse( p.updated_at ) < week ) continue;
			const f = await api( `/pulls/${p.number}/files?per_page=100` );
			others.push( { number: p.number, branch: p.head.ref, files: f.map( x => x.filename ) } );

		}

	}

	const { fail, warn } = judge( { branch, files, added, sizes, behind, conflicts, others } );
	console.log( `Agent guard: ${branch}, ${files.length} files, ${behind} behind main` );
	for ( const w of warn ) console.log( '\nNOTE  ' + w );
	for ( const f of fail ) console.log( '\nFAIL  ' + f );
	console.log( fail.length ? '\nNot ready. The rules are in AGENTS.md.' : '\nGuard passed. Claude reviews and merges; do not merge it yourself.' );
	process.exit( fail.length ? 1 : 0 );

}

// after a push to main: a merged pull request without the integrator's label gets an issue, so the next Claude session reviews it
async function audit( sha ) {

	const prs = ( await api( `/commits/${sha}/pulls` ) ).filter( p => p.merged_at && p.base.ref === 'main' );
	for ( const p of prs ) {

		if ( p.labels.some( l => l.name === APPROVED ) || agentOf( p.head.ref ) === BOSS ) { console.log( `#${p.number} reviewed` ); continue; }
		const title = `Unreviewed merge: #${p.number} ${p.title}`;
		console.log( title );
		if ( env.DRY ) continue;
		await api( '/issues', { method: 'POST', body: JSON.stringify( { title, labels: [ 'unreviewed-merge' ],
			body: `Pull request #${p.number} (\`${p.head.ref}\`) went into main as ${sha} without the \`${APPROVED}\` label, so nobody checked it against the other agents' work.\n\nClaude: review it now (AGENTS.md, "How the integrator reviews"), fix or revert, then close this issue.` } ) } );

	}

	if ( ! prs.length ) console.log( 'direct push, no pull request' );

}

if ( import.meta.url === 'file://' + process.argv[ 1 ] ) ( process.argv[ 2 ] === 'audit' ? audit( process.argv[ 3 ] ) : check() ).catch( e => { console.error( e ); process.exit( 2 ); } );
