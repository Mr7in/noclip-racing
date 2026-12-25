// before and after: the slider over two pictures. Without this script both stand on the page one under the other.
for ( const f of document.querySelectorAll( '.ba' ) ) {

	const box = f.querySelector( '.ba-box' ), i = document.createElement( 'input' ), k = document.createElement( 'div' );
	i.type = 'range'; i.min = 0; i.max = 100; i.step = .5; i.value = 50; i.setAttribute( 'aria-label', 'Compare before and after' );
	i.addEventListener( 'input', () => f.style.setProperty( '--x', i.value + '%' ) );
	k.className = 'knob'; k.innerHTML = '<svg width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="#14171c" stroke-width="2.5"><path d="M8 2 2 8l6 6M16 2l6 6-6 6"/></svg>';
	box.append( i, k ); f.classList.add( 'on' );

}
