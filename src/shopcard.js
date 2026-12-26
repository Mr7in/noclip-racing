import './shopcard.css';

// The card in a car repair workshop (Martin, 20 Dec 2026: driving in threw the player into the menu's garage and nobody knew
// what to do there). The game stands still behind it: which parts are yours but not on this car yet, with one question
// (install?), and how far the next ones are. Only the page; what it shows and what an answer does is main.js (shopOpen).
const esc = s => String( s ).replace( /[&<>"]/g, c => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ c ] );
const bar = ( a, b ) => `<span class="ui-bar"><i style="width:${ Math.min( 100, Math.round( a / b * 100 ) ) }%"></i></span>`;

export class ShopCard {

	constructor() {

		this.el = document.createElement( 'div' ); this.el.id = 'shopcard'; this.el.hidden = true;
		this.el.setAttribute( 'role', 'dialog' ); this.el.setAttribute( 'aria-modal', 'true' ); this.el.setAttribute( 'aria-labelledby', 'sc-h' );
		document.body.append( this.el );
		this.t0 = 0;

	}

	get open() { return ! this.el.hidden; }
	// the key or the button the driver was holding on the way in is no answer
	get fresh() { return performance.now() - this.t0 < 700; }

	// o: { label, title, note, parts: [ { id, icon, name, fx, sub } ], rows: [ { icon, name, sub, a, b } ], rowsTitle, rowsNote, visits: [ a, b, label ],
	//      (visits, garage: may be left out; ask: a plain question with two answers, no parts: the slippery tracks' studs)
	//      pi( ids ) -> element, go( n ) -> the first button's words, no, garage, onGo( ids ), onNo(), onGarage() }
	show( o ) {

		this.o = o; this.picked = new Set( o.parts.map( p => p.id ) );
		this.el.innerHTML = `<div class="sc-card">
			<div class="sc-head"><span class="ui-label">${ esc( o.label ) }</span><h3 id="sc-h">${ esc( o.title ) }</h3>${ o.note ? `<p>${ esc( o.note ) }</p>` : '' }</div>
			<div class="sc-body">
				${ o.visits ? `<div class="sc-prog"><div class="sc-line"><span>${ esc( o.visits[ 2 ] ) }</span><b>${ o.visits[ 0 ] }/${ o.visits[ 1 ] }</b></div>${ bar( o.visits[ 0 ], o.visits[ 1 ] ) }</div>` : '' }
				${ o.parts.length ? `<div class="sc-parts n${ Math.min( 3, o.parts.length ) }">${ o.parts.map( p => `<button type="button" class="sc-part nav" data-p="${ p.id }" aria-pressed="true">${ p.icon }<b>${ esc( p.name ) }</b><small>${ esc( p.fx ) }</small>${ p.sub ? `<em>${ esc( p.sub ) }</em>` : '' }</button>` ).join( '' ) }</div><div class="sc-pi"></div>` : '' }
				${ o.rows.length ? `<div class="sc-next"><span class="ui-label">${ esc( o.rowsTitle ) }</span><span>${ esc( o.rowsNote ) }</span></div><div class="sc-rows">${ o.rows.map( r => `<div class="sc-row">${ r.icon }<div><div class="sc-line"><b>${ esc( r.name ) }</b><span>${ esc( r.sub ) }</span></div>${ bar( r.a, r.b ) }</div></div>` ).join( '' ) }</div>` : '' }
			</div>
			<div class="sc-acts"><button type="button" class="ui-btn primary nav" data-a="go"></button>${ o.parts.length || o.ask ? `<button type="button" class="ui-btn nav" data-a="no">${ esc( o.no ) }</button>` : '' }${ o.garage ? `<button type="button" class="ui-btn nav" data-a="garage">${ esc( o.garage ) }</button>` : '' }</div>
		</div>`;
		for ( const b of this.el.querySelectorAll( '.sc-part' ) ) b.onclick = () => { const id = b.dataset.p, on = ! this.picked.has( id ); on ? this.picked.add( id ) : this.picked.delete( id ); b.setAttribute( 'aria-pressed', on ); this.sync(); };
		const act = ( a, f ) => { const b = this.el.querySelector( `[data-a=${ a }]` ); if ( b ) b.onclick = () => { if ( ! this.fresh ) f(); }; };
		act( 'go', () => o.onGo( [ ...this.picked ] ) ); act( 'no', () => o.onNo() ); act( 'garage', () => o.onGarage() );
		this.sync();
		this.el.hidden = false; this.t0 = performance.now();
		document.body.classList.add( 'shop-open' );

	}

	sync() {

		this.main.textContent = this.o.go( this.picked.size );
		const p = this.el.querySelector( '.sc-pi' ); if ( p ) p.replaceChildren( ...this.o.pi( [ ...this.picked ] ) );

	}

	get main() { return this.el.querySelector( '[data-a=go]' ); }
	hide() { this.el.hidden = true; this.el.innerHTML = ''; document.body.classList.remove( 'shop-open' ); }

}
