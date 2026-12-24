// Baked textures of the hand-built places (the place constitution, .claude/rules/place-constitution.md, article 5; 24 Dec 2026).
//
// A place used to paint its big textures on a canvas the moment the car came near: Vabaduse väljak's paving, 1792 x 1984 px, was 0.3 s of one task on
// a phone-class CPU (0.41..0.54 s measured on Martin's laptop and phone in the long benchmark), and went to the card whole on the frame it was first
// drawn. Now such a texture is a file, public/tex/<place>/<name>.webp, made once from the same painter (`python3 scripts/places/bake-tex.py`): it is
// decoded off the main thread and goes up in strips, a frame apart (src/upload.js), before the place shows. `<name>_s.webp` is the half-size copy the
// light levels take (Mini, Madal, Kerge): a place's one texture stays under a megapixel there.
//
//   setPlaceTex( renderer, () => level )          main.js, once
//   await placeTex( 'vabaduse/square' )           -> a texture (colours sRGB, row 0 of the picture at v = 1 as a CanvasTexture has it), or null
//   bakeCheck( 'vabaduse/square', painter )       dev only: says so when the painter's code changed after the file was made
//
//   await placeTex( 'vabaduse/granite', { tile: true, repeat: true } )   a small one that repeats: a plain THREE.Texture, no half-size copy
//
// A big one is an ExternalTexture: three.js only binds it; `freeTexture` (upload.js) when the place unloads. It does not repeat (CLAMP_TO_EDGE).
import * as THREE from 'three';
import MAN from './place-tex.json';
import { uploadGradually } from './upload.js';
import { nextIdle } from './idle.js';

let renderer = null, level = () => 4;
export function setPlaceTex( r, lv ) { renderer = r; level = lv; }
// the light levels: half-size textures, no fine detail (article 6)
export const placeLite = () => level() <= 2;

export async function placeTex( name, { anisotropy = 8, tile = false, repeat = false } = {} ) {

	if ( ! renderer ) return null;
	try {

		const lite = placeLite() && MAN[ name ]?.s; // (a small texture has no half-size copy)
		const res = await fetch( `/tex/${ name }${ lite ? '_s' : '' }.webp` );
		if ( ! res.ok ) throw new Error( res.status );
		const img = await createImageBitmap( await res.blob(), { imageOrientation: 'flipY' } ); // decoded off the main thread
		if ( tile ) {

			// a small one (under ~0.35 MP): an ordinary texture, so it can repeat and has mipmaps; three.js sends it up whole on first use
			const t = new THREE.Texture( img ); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = placeLite() ? 4 : anisotropy;
			if ( repeat ) t.wrapS = t.wrapT = THREE.RepeatWrapping;
			t.needsUpdate = true;
			return t;

		}
		await nextIdle();
		const t = await uploadGradually( renderer, img, { anisotropy: placeLite() ? 4 : anisotropy, next: nextIdle } );
		img.close();
		return t;

	} catch ( e ) { console.warn( 'place texture', name, e ); return null; }

}

// the hash the bake script writes into place-tex.json: the painter's own source
export const painterHash = fn => { const s = String( fn ); let h = 2166136261; for ( let i = 0; i < s.length; i ++ ) h = Math.imul( h ^ s.charCodeAt( i ), 16777619 ); return ( h >>> 0 ).toString( 36 ); };
export function bakeCheck( name, fn ) { const m = MAN[ name ]; if ( ! m || m.hash !== painterHash( fn ) ) console.error( `place-tex: public/tex/${ name }.webp is older than its painter; run python3 scripts/places/bake-tex.py` ); }
