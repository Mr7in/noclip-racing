# The small harbours and the kinds of boat: read by probe.py and build.py.
# the kinds of boat: nominal length, beam (src/marinas.js draws them at these sizes, scaled to a boat's own length), hull colours to pick from
TYPES = [
	( 'sail', 10.0, 3.7, 5 ), ( 'cruiser', 9.0, 3.1, 3 ), ( 'day', 6.0, 2.2, 5 ), ( 'rib', 5.5, 2.1, 3 ), ( 'fish', 11.0, 6.0, 4 ),  # (sail, cruiser, fish: the Sketchfab models' own beams, scripts/models/build-boats.mjs)
]
TI = { t[ 0 ]: i for i, t in enumerate( TYPES ) }
MARINA_MIX = { 'sail': 0.46, 'cruiser': 0.24, 'day': 0.22, 'rib': 0.08 }
FISH_MIX = { 'fish': 0.45, 'day': 0.3, 'rib': 0.1, 'cruiser': 0.15 }

MARINAS = [
	# Haven Kakumäe: five pontoons with fingers in the basin, the short ones by the slip. Tallinn (Haabersti).
	dict( id = 'kakumae', name = 'Haven Kakumäe', box = ( - 7860, - 1760, - 7420, - 1420 ), mix = MARINA_MIX, occ = 0.78,
		flags = [ ( - 7752, - 1510.5, 'ee' ), ( - 7749.5, - 1508.5, 'tln' ) ] ),
	# Pirita: the Olympic harbour (TOP) and Kalevi Jahtklubi. Tallinn (Pirita).
	dict( id = 'pirita', name = 'Pirita sadam', box = ( 4350, - 3950, 5000, - 3350 ), mix = MARINA_MIX, occ = 0.72,
		flags = [ ( 4903, - 3458, 'ee' ), ( 4906, - 3456, 'tln' ) ] ),
	# Noblessner's marina. Tallinn (Põhja-Tallinn).
	dict( id = 'noblessner', name = 'Noblessner', box = ( - 720, - 2000, - 460, - 1750 ), mix = MARINA_MIX, occ = 0.7,
		flag_at = ( - 525, - 1850 ), codes = [ 'ee', 'tln' ] ),
	# Lennusadam: the museum harbour's pontoons east of the hangars. Tallinn.
	dict( id = 'lennusadam', name = 'Lennusadam', box = ( - 150, - 2000, - 30, - 1800 ), mix = MARINA_MIX, occ = 0.6,
		flags = [ ( - 96, - 1790, 'ee' ), ( - 93, - 1790, 'tln' ) ] ),
	# Vanasadam: Old City Marina in the Admiralty basin. Tallinn.
	dict( id = 'vanasadam', name = 'Old City Marina', box = ( 1000, - 700, 1145, - 560 ), mix = MARINA_MIX, occ = 0.75,
		flags = [ ( 1118, - 566, 'ee' ), ( 1121, - 566, 'tln' ) ] ),
	# Leppneeme: the fishing harbour and the Prangli ferry's quay, no pontoons: boats lie along whatever quay the game has. Viimsi vald.
	dict( id = 'leppneeme', name = 'Leppneeme sadam', box = ( 6990, - 12910, 7140, - 12780 ), find = False, mix = FISH_MIX, occ = 0.8,
		moor = [ ( 7078, - 12832, 46, 9 ) ], flag_at = ( 7030, - 12822 ), codes = [ 'ee', 'viimsi' ] ),
	# Lohusalu: two pontoons in the south basin, fishing boats in the north one. Lääne-Harju vald: its flag's drawing was not found, the state flag alone.
	dict( id = 'lohusalu', name = 'Lohusalu sadam', box = ( - 30480, 3980, - 30350, 4150 ), mix = { 'sail': 0.4, 'cruiser': 0.2, 'day': 0.3, 'rib': 0.1 }, occ = 0.8,
		moor = [ ( - 30405, 4030, 50, 6 ) ], moor_mix = FISH_MIX, flags = [ ( - 30452, 4076, 'ee' ) ] ),
	# Rohuneeme: the boat harbour between two rubble moles on the east shore. Viimsi vald.
	dict( id = 'rohuneeme', name = 'Rohuneeme paadisadam', box = ( 3060, - 14490, 3150, - 14410 ), find = False, mix = { 'day': 0.6, 'rib': 0.4 }, occ = 0.8,
		moor = [ ( 3112, - 14442, 16, 4 ) ], flags = [ ( 3079, - 14431, 'ee' ), ( 3082, - 14431, 'viimsi' ) ] ),
	# the cargo ports (their ships are src/ships.js'): flags alone. Muuga's quays are Maardu's; Paldiski is Lääne-Harju's (state flag alone, as at Lohusalu).
	dict( id = 'muuga', name = 'Muuga sadam', box = ( 12740, - 6110, 12870, - 5990 ), find = False, flag_at = ( 12804, - 6048 ), codes = [ 'ee', 'maardu' ] ),
	dict( id = 'kopli', name = 'Kopli, Bekkeri sadam', box = ( - 4770, - 2630, - 4640, - 2500 ), find = False, flag_at = ( - 4702, - 2566 ), codes = [ 'ee', 'tln' ] ),
	dict( id = 'paldiski', name = 'Paldiski Põhjasadam', box = ( - 39140, 9970, - 39010, 10100 ), find = False, flag_at = ( - 39078, 10034 ), codes = [ 'ee' ] ),
]

