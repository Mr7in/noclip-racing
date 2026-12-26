// The courier's bag (Martin, 9 Dec 2026): every jump, hit, hard stop, kerb and drift does something to the food, the food
// cools on the way, and every delivery is marked in stars (5.0 down to 1.0). The courier's rating is the average of the
// last 20 deliveries. What can happen in the bag is written here: 100 lines, each tied to what kind of knock it is and,
// where it names a food, to that food being in the bag (the order's menu comes from the food place's chain).
//
//   food tags: B burger, F fries, D drink, S sauce, K kebab, N nuggets, M milkshake, C chicken, R dürüm (wrap), P pizza,
//              G grilled meat (shashlik)
//   cat: jump, crash, brake, kerb, drift, cold (the cold lines come at warmth 50 % / 25 % / 0, `s` = stage 1..3)

import { getLang } from './i18n.js';

// ---------- Polt: the courier firm (Martin, 13 Dec 2026) ----------
// The courier mode is a game inside the game under its own made-up brand, in the manner of the food apps: "Polt" (Estonian for
// a bolt). The mark is the word in lower case with a hex bolt head for the o, in the courier's kind colour (src/kinds.js).
export const POLT = { name: 'Polt', col: '#ff7a1a', slogan: [ 'Keerame kohale.', 'Bolted to your door.' ] };
export const poltLogo = ( cls = '' ) => `<span class="polt ${cls}" aria-label="Polt">p<i></i>lt</span>`;

// what each kind of place puts in the bag (Martin, 13 Dec 2026: the order has to match the place: no burger from a kebab
// place, no fries from a pizza place). The first is the place's main thing and is always in the bag.
const MENUS = {
	"McDonald's": [ 'B', 'F', 'D', 'S', 'N', 'M' ],
	'Hesburger': [ 'B', 'F', 'D', 'S' ],
	'KFC': [ 'C', 'F', 'D', 'S' ],
	'Burger King': [ 'B', 'F', 'D', 'S', 'N' ],
	kebab: [ 'K', 'R', 'D', 'S' ],
	pizza: [ 'P', 'D', 'S' ],
	grill: [ 'G', 'F', 'D', 'S' ],
	burger: [ 'B', 'F', 'D', 'S' ],
	'Nõmme turg': [ 'T', 'V', 'Y', 'H', 'L' ],
};
const ITEM = {
	B: [ 'burger', 'burger' ], F: [ 'friikad', 'fries' ], D: [ 'kola', 'cola' ], S: [ 'kaste', 'dip' ], K: [ 'kebab', 'kebab' ],
	N: [ 'nuggetid', 'nuggets' ], M: [ 'kokteil', 'shake' ], C: [ 'kanatiivad', 'wings' ], R: [ 'dürüm', 'wrap' ],
	T: [ 'kartulikott', 'sack of potatoes' ], V: [ 'maasikad', 'strawberries' ], Y: [ 'kurgid', 'cucumbers' ], H: [ 'mesi', 'honey' ], L: [ 'lillekimp', 'flowers' ],
	P: [ 'pitsa', 'pizza' ], G: [ 'šašlõkk', 'shashlik' ],
};
const TYPES = [ [ /kebab|kebap|döner|doner|shaurma|shawarma/i, 'kebab' ], [ /pizza|pitsa/i, 'pizza' ], [ /burger/i, 'burger' ], [ /grill/i, 'grill' ] ];

// the menu of a place: the chain's own, else by what its name says it sells (a "Pizza & Kebab" sends out either), else burgers
export function menuOf( chain, name ) {

	if ( MENUS[ chain ] ) return MENUS[ chain ];
	const hit = TYPES.filter( ( [ re ] ) => re.test( name || '' ) ).map( q => q[ 1 ] );
	return MENUS[ hit.length ? hit[ Math.floor( Math.random() * hit.length ) ] : 'burger' ];

}

// a bag for an order: the main thing of the menu always, plus one to three of the rest
export function makeBag( chain, name ) {

	const m = menuOf( chain, name );
	const bag = [ m[ 0 ] ], rest = m.slice( 1 ).sort( () => Math.random() - 0.5 );
	bag.push( ...rest.slice( 0, Math.min( rest.length, 2 + ( Math.random() < 0.5 ? 1 : 0 ) ) ) );
	return bag;

}

export const bagText = bag => bag.map( k => ITEM[ k ][ getLang() === 'en' ? 1 : 0 ] ).join( ', ' );

// the knocks: [ cat, food tag or '', Estonian, English ]
const L = [
	// jumps
	[ 'jump', 'D', 'Kokakoola tegi kotis väikese purskkaevu.', 'The cola staged a small fountain in the bag.' ],
	[ 'jump', 'F', 'Friikad lendasid laiali nagu konfetid.', 'The fries went everywhere like confetti.' ],
	[ 'jump', 'B', 'Burgeri ülemine sai maandus hiljem kui auto.', 'The top bun landed after the car did.' ],
	[ 'jump', 'S', 'Küüslaugukaste maalis kotiseinale abstraktse teose.', 'The garlic sauce painted an abstract mural on the bag.' ],
	[ 'jump', '', 'Kott sai rohkem õhuaega kui sina.', 'The bag got more airtime than you did.' ],
	[ 'jump', 'M', 'Piimakokteil on nüüd peamiselt vaht.', 'The milkshake is now mostly foam.' ],
	[ 'jump', 'N', 'Nuggetid pidasid karbis lumesõda.', 'The nuggets had a snowball fight in the box.' ],
	[ 'jump', 'K', 'Kebabi liha otsustas lavašist lahkuda.', 'The kebab meat decided to leave the flatbread.' ],
	[ 'jump', 'F', 'Pool friikatest elab nüüd istme all.', 'Half the fries now live under the seat.' ],
	[ 'jump', 'D', 'Joogitopsi kaas hüppas lahti ja jäigi lahti.', 'The cup lid popped off and stayed off.' ],
	[ 'jump', 'B', 'Juustuviil kleepus karbi lakke.', 'The cheese slice stuck to the box ceiling.' ],
	[ 'jump', '', 'Klient tellis toitu, mitte kosmoseprogrammi.', 'The customer ordered food, not a space programme.' ],
	[ 'jump', 'C', 'Kanatiivad tegid oma viimase lennu.', 'The chicken wings took one last flight.' ],
	[ 'jump', 'R', 'Dürüm avanes nagu lilleõis.', 'The wrap blossomed open like a flower.' ],
	[ 'jump', 'S', 'Ketšupipakk lõhkes nagu õhupall.', 'The ketchup sachet burst like a balloon.' ],
	[ 'jump', '', 'Kotist kostis kahtlane mütsatus.', 'A suspicious thud came from the bag.' ],
	[ 'jump', 'D', 'Jää kolistas topsis nagu marakas.', 'The ice rattled in the cup like a maraca.' ],
	[ 'jump', 'F', 'Friikad on nüüd ühtlaselt üle kogu salongi.', 'The fries are now evenly spread across the cabin.' ],
	[ 'jump', 'B', 'Burgerist sai kaks väiksemat burgerit.', 'The burger became two smaller burgers.' ],
	[ 'jump', '', 'Kott tegi õhus täispöörde. Kohtunikud: 9, 9, 8,5.', 'The bag did a full rotation. Judges: 9, 9, 8.5.' ],
	[ 'jump', 'M', 'Kokteil maandus kõrvalistmele. Tagurpidi.', 'The shake landed on the passenger seat. Upside down.' ],
	[ 'jump', 'K', 'Kebab tegi saltot. Kurk ei teinud.', 'The kebab did a backflip. The cucumber did not.' ],
	[ 'jump', 'P', 'Pitsa kate maandus karbi kaane sisekülge.', 'The pizza topping landed on the inside of the lid.' ],
	[ 'jump', 'P', 'Pitsa tegi karbis pannkoogi kombel saltot.', 'The pizza flipped in its box like a pancake.' ],
	[ 'jump', 'G', 'Šašlõkk lendas vardast lahti.', 'The shashlik flew off its skewer.' ],
	[ 'jump', 'T', 'Kartulid tegid kotis väikese maavärina.', 'The potatoes had a small earthquake in the sack.' ],
	[ 'jump', 'V', 'Maasikatest sai toormoos.', 'The strawberries turned into raw jam.' ],
	// hits
	[ 'crash', 'T', 'Kartulikotist sai kartulipuder.', 'The sack of potatoes is mash now.' ],
	[ 'crash', 'H', 'Mesi leidis tee istme alla. Sinna ta jääb.', 'The honey found its way under the seat. It is staying there.' ],
	[ 'crash', 'L', 'Lillekimbust jäid järele varred.', 'Only the stems are left of the flowers.' ],
	[ 'crash', 'P', 'Pitsast sai calzone.', 'The pizza is a calzone now.' ],
	[ 'crash', 'P', 'Kõik kaheksa lõiku on nüüd üks lõik.', 'All eight slices are one slice now.' ],
	[ 'crash', 'G', 'Liha ja marineeritud sibul on nüüd üks tervik.', 'The meat and the pickled onion have become one.' ],
	[ 'crash', '', 'Kott liibus armatuurlauale nagu kärbes tuuleklaasile.', 'The bag hit the dashboard like a fly on a windscreen.' ],
	[ 'crash', 'B', 'Burger on nüüd ametlikult pannkook.', 'The burger is officially a pancake now.' ],
	[ 'crash', 'D', 'Koka läks üle ääre ja võttis friikad kaasa.', 'The cola went over the edge and took the fries with it.' ],
	[ 'crash', 'R', 'Dürüm läks märjaks. Väga märjaks.', 'The wrap got wet. Very wet.' ],
	[ 'crash', 'F', 'Friikad veeresid käigukangi alla.', 'The fries rolled under the gear lever.' ],
	[ 'crash', 'S', 'Kaste on nüüd kõigel, ka sinu mainel.', 'The sauce is on everything now, your reputation included.' ],
	[ 'crash', '', 'Karp avanes ja sulgus. Sisu jäi välja.', 'The box opened and closed. The contents stayed out.' ],
	[ 'crash', 'B', 'Salatileht kleepus tuuleklaasile.', 'A lettuce leaf is stuck to the windscreen.' ],
	[ 'crash', 'K', 'Kebab on nüüd rohkem salat kui kebab.', 'The kebab is more salad than kebab now.' ],
	[ 'crash', 'N', 'Üks nugget on kadunud. Võib-olla igaveseks.', 'One nugget is missing. Maybe forever.' ],
	[ 'crash', '', 'Toit jäi ellu. Sinu kullerikarjäär napilt.', 'The food survived. Your courier career only just did.' ],
	[ 'crash', 'M', 'Piimakokteil leidis tee ventilatsiooni.', 'The milkshake found its way into the air vents.' ],
	[ 'crash', 'D', 'Joogitops plahvatas nagu nüüdiskunst.', 'The cup exploded like a piece of modern art.' ],
	[ 'crash', '', 'Kott sai rohkem kannatada kui auto.', 'The bag took more damage than the car.' ],
	[ 'crash', 'C', 'Kanakoivad on nüüd hakkliha.', 'The drumsticks are now minced meat.' ],
	[ 'crash', 'F', 'Friikatest sai friikapuder.', 'The fries have become fry mash.' ],
	[ 'crash', 'B', 'Kotlet põgenes saiade vahelt.', 'The patty escaped from between the buns.' ],
	[ 'crash', '', 'Klient saab kõik koostisosad. Lihtsalt eraldi.', 'The customer gets every ingredient. Just separately.' ],
	[ 'crash', 'S', 'Majoneesi on salongis rohkem kui pakis.', 'There is more mayo in the cabin than in the sachet.' ],
	[ 'crash', '', 'Kuulsid seda krõmpsu? See ei olnud friikad.', 'Hear that crunch? That was not the fries.' ],
	[ 'crash', 'R', 'Dürümi sisu on nüüd dürümi välisküljel.', "The wrap's inside is now on its outside." ],
	[ 'crash', 'D', 'Kõrs torkas kaanest läbi ja kola jooksis minema.', 'The straw pierced the lid and the cola ran off.' ],
	[ 'crash', '', 'Toidukott tegi turvapadja tööd.', "The food bag did the airbag's job." ],
	[ 'crash', 'K', 'Küüslauk lõhnab nüüd igal pool. Igavesti.', 'Everything smells of garlic now. Forever.' ],
	// hard braking
	[ 'brake', 'T', 'Üks kartul veeres pedaali alla.', 'One potato rolled under the pedal.' ],
	[ 'brake', '', 'Kott sõitis istmelt põrandale.', 'The bag slid off the seat onto the floor.' ],
	[ 'brake', 'D', 'Kola loksus üle ääre.', 'The cola sloshed over the rim.' ],
	[ 'brake', 'F', 'Friikad kuhjusid karbi esiotsa.', 'The fries piled up at the front of the box.' ],
	[ 'brake', 'B', 'Burger libises karbis ninali.', 'The burger slid onto its nose in the box.' ],
	[ 'brake', 'M', 'Kokteil tegi väikese laine.', 'The shake made a little wave.' ],
	[ 'brake', 'S', 'Kastetops kukkus ja veeres istme alla.', 'The dip pot dropped and rolled under the seat.' ],
	[ 'brake', '', 'Kott tervitas armatuurlauda.', 'The bag said hello to the dashboard.' ],
	[ 'brake', 'K', 'Kebabi kaste imbus paberisse.', 'The kebab sauce soaked into the paper.' ],
	[ 'brake', 'N', 'Nuggetid kogunesid ühte nurka.', 'The nuggets huddled in one corner.' ],
	[ 'brake', '', 'Pidurite kriuksumine pani isegi friikad võpatama.', 'The brakes made even the fries flinch.' ],
	[ 'brake', 'D', 'Jää tuli topsist välja vaatama, mis juhtus.', 'The ice popped out to see what happened.' ],
	[ 'brake', '', 'Kott kaotas tasakaalu ja enesekindluse.', 'The bag lost its balance and its confidence.' ],
	[ 'brake', 'C', 'Kanatükid vajusid hunnikusse.', 'The chicken pieces fell into a heap.' ],
	[ 'brake', 'R', 'Dürüm veeres graatsiliselt ettepoole.', 'The wrap rolled gracefully forward.' ],
	[ 'brake', 'F', 'Paar friikat tegi kotist minekut.', 'A couple of fries bailed out of the bag.' ],
	[ 'brake', '', 'Karp nihkus paigast. Klient märkab seda.', 'The box shifted. The customer will notice.' ],
	[ 'brake', 'P', 'Pitsa libises karbi esiserva kokku.', 'The pizza slid into a heap at the front of the box.' ],
	[ 'brake', 'G', 'Šašlõkk sõitis karbi esiotsa.', 'The shashlik rode to the front of the box.' ],
	// kerbs and bumps
	[ 'kerb', 'P', 'Pepperonid vahetasid lõike.', 'The pepperoni swapped slices.' ],
	[ 'kerb', 'G', 'Sibularõngad hüppasid karbis.', 'The onion rings hopped in the box.' ],
	[ 'kerb', '', 'Kott hüppas äärekivi peal.', 'The bag bounced over the kerb.' ],
	[ 'kerb', 'D', 'Kola koputas kaanele.', 'The cola gave the lid a little knock.' ],
	[ 'kerb', 'F', 'Friikad raputasid soola maha.', 'The fries shook off their salt.' ],
	[ 'kerb', 'B', 'Seesamiseemned pudenesid saia pealt.', 'The sesame seeds came off the bun.' ],
	[ 'kerb', '', 'Äärekivi saatis kotile tervitusi.', 'The kerb sends its regards to the bag.' ],
	[ 'kerb', 'S', 'Kastepakist tuli tilk.', 'A drop escaped the sauce sachet.' ],
	[ 'kerb', 'M', 'Kokteilile tekkis kerge vaht.', 'The shake got a bit frothy.' ],
	[ 'kerb', '', 'Väike kolks. Klient ehk ei märka.', 'A small bump. The customer might not notice.' ],
	[ 'kerb', 'K', 'Sibulad kolisid kebabis ümber.', 'The onions moved house inside the kebab.' ],
	[ 'kerb', 'N', 'Nuggetid vahetasid kohti.', 'The nuggets swapped places.' ],
	[ 'kerb', '', 'Sõidutee oli olemas. Valisid kõnnitee.', 'There was a road. You chose the pavement.' ],
	[ 'kerb', 'D', 'Kõrs tegi topsis ringi.', 'The straw did a lap of the cup.' ],
	[ 'kerb', 'R', 'Dürümi foolium krabises murelikult.', "The wrap's foil rustled nervously." ],
	[ 'kerb', 'C', 'Paneering pudenes.', 'The breading crumbled a little.' ],
	// drifting
	[ 'drift', '', 'Kott kõikus küljelt küljele nagu metronoom.', 'The bag swung side to side like a metronome.' ],
	[ 'drift', 'F', 'Friikad käisid tsentrifuugist läbi.', 'The fries went through the spin cycle.' ],
	[ 'drift', 'D', 'Kola tegi topsis keerise.', 'The cola made a whirlpool in the cup.' ],
	[ 'drift', '', 'Kott driftis ka. Tal oli parem nurk.', 'The bag drifted too. It held a better angle.' ],
	[ 'drift', 'B', 'Burger pööras karbis 90 kraadi.', 'The burger rotated 90 degrees in the box.' ],
	[ 'drift', 'M', 'Kokteil sai korraliku segamise.', 'The shake got a proper stir.' ],
	[ 'drift', 'S', 'Kaste joonistas karbile ringi.', 'The sauce drew a circle in the box.' ],
	[ 'drift', '', 'Kesktõukejõud surus koti vastu ust.', 'Centrifugal force pinned the bag to the door.' ],
	[ 'drift', 'K', 'Kebab tundis g-jõudu.', 'The kebab pulled some serious g.' ],
	[ 'drift', 'N', 'Nuggetid sõitsid karusselliga.', 'The nuggets rode the carousel.' ],
	[ 'drift', '', 'Ilus drift. Toit on teisel arvamusel.', 'Lovely drift. The food disagrees.' ],
	[ 'drift', 'R', 'Dürüm rullus lahti nagu garaažiuks.', 'The wrap unrolled like a garage door.' ],
	[ 'drift', 'C', 'Kanatükid kogunesid kurvi välisküljele.', 'The chicken gathered on the outside of the bend.' ],
	[ 'drift', 'D', 'Kola kallas end külg ees üle kaane.', 'The cola surged sideways over the lid.' ],
	[ 'drift', 'P', 'Juust rändas pitsa ühele poolele.', 'The cheese migrated to one side of the pizza.' ],
	[ 'drift', 'G', 'Šašlõkk veeres karbis ringi.', 'The shashlik rolled around the box.' ],
	// the food cooling
	[ 'cold', 'P', 'Pitsa juust hakkab hanguma.', 'The cheese on the pizza is setting.', 1 ],
	[ 'cold', 'F', 'Friikad hakkavad leigeks minema.', 'The fries are going lukewarm.', 1 ],
	[ 'cold', 'B', 'Juust burgeri peal tardub.', 'The cheese on the burger is setting.', 1 ],
	[ 'cold', '', 'Kotist ei tõuse enam auru.', 'The bag has stopped steaming.', 1 ],
	[ 'cold', 'D', 'Jää koka sees on sulanud.', 'The ice in the cola has melted.', 1 ],
	[ 'cold', 'K', 'Kebab on toasoe.', 'The kebab is at room temperature.', 1 ],
	[ 'cold', '', 'Klient vaatab juba aknast välja.', 'The customer is looking out of the window.', 2 ],
	[ 'cold', 'F', 'Friikad on külmad ja kurvad.', 'The fries are cold and sad.', 2 ],
	[ 'cold', 'N', 'Nuggetid on kummiseks läinud.', 'The nuggets have gone rubbery.', 2 ],
	[ 'cold', '', 'Klient kirjutab juba arvustust.', 'The customer is already writing a review.', 3 ],
	[ 'cold', '', 'Toit on külm. Nüüd aitab ainult kiirus.', 'The food is cold. Only speed can help you now.', 3 ],
];
export const MISHAPS = L;

// a line for this knock and this bag, never the same one twice in a delivery
export function mishap( cat, bag, used, stage = 0 ) {

	const ok = L.filter( ( q, i ) => q[ 0 ] === cat && ( ! q[ 1 ] || bag.includes( q[ 1 ] ) ) && ( ! stage || q[ 4 ] === stage ) && ! used.has( i ) );
	if ( ! ok.length ) return null;
	const q = ok[ Math.floor( Math.random() * ok.length ) ];
	used.add( L.indexOf( q ) );
	return getLang() === 'en' ? q[ 3 ] : q[ 2 ];

}

// stars lost per knock: [ smallest, largest ] (the size of the knock picks between them). Eased on 13 Dec 2026 (Martin: "I always
// get a very poor score, bring the difficulty down a little"): about two thirds of the 9 Dec losses, and the knocks have to be
// bigger to count at all (TOL: a kerb or a brush used to cost stars on nearly every street)
export const LOSS = { jump: [ 0.15, 0.8 ], crash: [ 0.12, 0.8 ], brake: [ 0.06, 0.16 ], kerb: [ 0.03, 0.08 ], drift: [ 0.06, 0.12 ] };
// what counts as a knock: seconds in the air, vehicle.impact, m/s2 lost under braking, the body's vertical kick (m/s), the slide
// (rad) and how long it is held (s)
export const TOL = { air: 0.5, imp: 0.3, dec: 11, kick: 1.7, slide: 0.5, slideT: 1 };
// the most the bag's knocks and the cold can take each (the rest of the way to 1.0 star)
export const MAX_LOSS = { knock: 3, cold: 3 };
// warmth 1 -> 0 over the time limit; hot while warmth is over HOT (the first half of the time), then the cold costs up to COLD
// stars at the limit, and late one more star every LATE_S seconds. The limit: LIMIT[ 0 ] x straight distance / LIMIT[ 1 ] m/s
// + LIMIT[ 2 ] s. 1.7 km away: limit 176 s (138 s before); there in half of it = 5.0 stars before knocks, at the limit 3.9
export const COLD = 1.1, HOT = 0.5, LATE_S = 25, LIMIT = [ 1.45, 16, 22 ];
export const RATED = 20, BOARD_MIN = 10; // the rating: the last 20 deliveries; on the board after 10

export const starText = v => v.toFixed( 1 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' ★';
export const eurText = v => v.toFixed( 2 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' €';
export const KIND_NAME = [ [ 'eramaja', 'house' ], [ 'kortermaja', 'block of flats' ], [ 'ärihoone', 'office' ] ];

// ---------- Polt's own game: pay, shifts, levels, the day's challenge ----------
// Pay for a delivery: a base and the distance, a tip by the stars, all times the shift's streak (every delivery in a row at
// STREAK_MIN stars or more adds 10 %, up to +50 %). A shift is the deliveries taken one after another: it ends SHIFT_IDLE
// seconds after a delivery with no new order picked up, or with a cancelled order.
export const STREAK_MIN = 4.5, SHIFT_IDLE = 240;
export function pay( d, stars, streak ) {

	const tip = stars >= 4.8 ? 3 : stars >= 4 ? 1.5 : stars >= 3 ? 0.5 : 0;
	return Math.round( ( 2.5 + 0.9 * d / 1000 + tip ) * ( 1 + Math.min( 5, streak ) * 0.1 ) * 100 ) / 100;

}

// the courier's levels: deliveries done (and, for the top two, the rating); each pays XP once
export const LEVELS = [
	{ n: 0, name: [ 'Proovipäev', 'Trial day' ] },
	{ n: 3, name: [ 'Kuller', 'Courier' ], xp: 150 },
	{ n: 10, name: [ 'Kiirkuller', 'Express courier' ], xp: 300 },
	{ n: 25, rate: 4, name: [ 'Polt Pro', 'Polt Pro' ], xp: 600 },
	{ n: 50, rate: 4.5, name: [ 'Polt Legend', 'Polt Legend' ], xp: 1200 },
];
export function levelOf( n, rate ) {

	let k = 0;
	for ( let i = 1; i < LEVELS.length; i ++ ) { if ( n >= LEVELS[ i ].n && ( ! LEVELS[ i ].rate || rate >= LEVELS[ i ].rate ) ) k = i; else break; }
	return k;

}

export const levelName = k => LEVELS[ k ].name[ getLang() === 'en' ? 1 : 0 ];

// the day's challenge (one a day for everybody, by the date): `on( e )` is what a delivery adds to it
//   e: { stars, eur, hot (delivered while still hot), knocks, shiftN (deliveries in this shift so far) }
export const DAY_XP = 200;
export const DAYS = [
	{ id: 'n3', goal: 3, text: [ 'Vii täna 3 tellimust kohale', 'Deliver 3 orders today' ], on: () => 1 },
	{ id: 's45', goal: 2, text: [ 'Vii 2 tellimust kohale vähemalt 4,5 tärniga', 'Deliver 2 orders at 4.5 stars or better' ], on: e => e.stars >= 4.5 ? 1 : 0 },
	{ id: 'eur', goal: 20, eur: true, text: [ 'Teeni täna 20 €', 'Earn 20 € today' ], on: e => e.eur },
	{ id: 'hot', goal: 2, text: [ 'Vii 2 tellimust kohale veel kuumalt', 'Deliver 2 orders while still hot' ], on: e => e.hot ? 1 : 0 },
	{ id: 'clean', goal: 1, text: [ 'Vii üks tellimus kohale ilma ühegi kolksuta', 'Deliver one order without a single knock' ], on: e => e.knocks === 0 ? 1 : 0 },
	{ id: 'row', goal: 3, max: true, text: [ 'Tee ühes vahetuses 3 tellimust järjest', 'Do 3 deliveries in a row in one shift' ], on: e => e.shiftN },
];
export function dayOf( date ) {

	let h = 2166136261; for ( const ch of date ) { h ^= ch.charCodeAt( 0 ); h = Math.imul( h, 16777619 ); }
	return DAYS[ ( h >>> 0 ) % DAYS.length ];

}
