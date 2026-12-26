# What was settled by hand, by eye on the 10 cm photo of 2023..2026 and the shops' own pages.
# Built elsewhere as models of their own (Kristiine, Rocca al Mare, Mustika, Ülemiste, T1) or as landmarks; a shop in the middle of another house
SKIP = { 'w26866303', 'w26846079', 'w26850674', 'r3246799', 'r11351369', 'w481476534', 'w26873785', 'w28396546', 'w71551770', 'w48965559', 'w200852884', 'w26851172', 'w979977873',
	# shops inside older or taller houses, and houses OSM has but nobody could see on the photo: the map's own block and the shop board stay
	'w26848945', 'w200228316', 'w26857506', 'w26920263', 'w1085741861', 'w203024387', 'w203009352', 'w232375415', 'w1499561404', 'w26848545', 'w196836713', 'w26905618', 'w26919855' }
SKIP |= { 'w451796776' } # Arsenal keskus: a red brick factory of tsarist times; the map's photo walls show it, no box does (malls.js GONE)
SKIP |= { 'w26898970' } # flats on top of the shop (Miiduranna)
SKIP |= { 'w26908368' } # Järve keskus: a landmark of its own (scripts/landmarks/jarve.py); its trolley shelters are `lots` in stores-data.json, kept by build.py
# taken although the city centre keeps its photo walls (houses of their own)
KEEP = { 'w26904171', 'w26905278' }
FRONT = {"w87985310": (-38815.5, 9605.4), "w26883142": (6927.8, -770.4), "w26847316": (-5480.0, 1404.0), "w26878938": (5607.0, 909.8), "w26869330": (4944.0, -2906.0), "w26888591": (-1386.3, 3755.4), "w194636773": (4666.5, -875.8), "w622701748": (-3797.8, 2889.0), "w215351369": (-4158.8, 2770.3), "w96369652": (-6447.3, 991.0), "w317373202": (7607.9, -1848.9), "w26900224": (2310.1, 498.1), "w856493254": (-7378.7, 726.2), "w867509570": (6354.1, -586.7), "w26905278": (155.3, -853.6), "w1446355733": (-17670.0, 14089.0), "w973066726": (15673.1, -5525.4), "w131882572": (5177.7, 5988.8), "w26887650": (5893.2, -362.2), "w26915546": (-2892.0, -1948.0), "w26887669": (-6130.9, 8529.4)}
DOOR = {"w26847316": (-5452.8, 1417.6), "w382899492": (4777.5, -7615.2), "w26888591": (-1405.3, 3771.2), "w194636773": (4652.9, -864.3), "w622701748": (-3795.2, 2899.4), "w215351369": (-4146.4, 2790.1), "w317373202": (7603.0, -1848.9), "w26905278": (160.0, -853.6), "w1446355733": (-17658.5, 14068.3), "w867509570": (6353.1, -589.0)}
# finished after the lidar flight of 2023 (the photo shows them building or new): the height is a guess
NEW = { 'w1446355732', 'w1446355733', 'w1479282890', 'w1376510277', 'w1429090360' }
# what is written on the house where OSM's own name is not it
LABEL = { 'w26847316': 'HYPER', 'w194636773': 'XX', 'r19525767': 'IDAKESKUS', 'w207494392': '', 'w425321939': 'XXX', 'w593477447': 'XXX', 'w219289764': 'VIIMSI MOOL', 'w614227883': 'TERVISEMAJA', 'w859454560': 'KODUKESKUS',
	'w26883142': 'PEREMARKET', 'w26846860': 'EKS KAUBAMAJA' }
# the lattice masts with the chain's name, seen on the photo: x, z, height (height off the pictures, about)
MAST = { 'w751577926': [ 1411, 1774, 30 ], 'w61424651': [ 6721, -618, 27 ], 'w497740328': [ -5606.7, 1389.6, 27 ] }
# a big shop, not a centre, whatever OSM calls the house
SHOP = { 'w194636773', 'w26847316' }


# trolley shelters seen on the 10 cm photo: metres along the front wall from its middle (to the right, seen from the car park) and out from it.
# Those OSM maps (amenity=trolley_bay) need no line here. Where neither shows one, shelters.py puts them into the lot by rule, marked `guess`.
BAYS = {
	'w26908368': [ ( -60, 32 ), ( -26, 37 ), ( 7, 27 ) ], 'w751577926': [ ( 0, 41 ) ], 'w61424651': [ ( 46, 32 ), ( 42, 25 ) ], 'w1156130184': [ ( 2, 61 ), ( 44, 61 ), ( -32, 47 ) ],
	'w26897556': [ ( -3, 45 ) ], 'r1214786': [ ( 12, 35 ) ], 'w26883142': [ ( -20, 48 ), ( 54, 47 ) ], 'w26872337': [ ( -27, 32 ), ( 35, 24 ) ], 'w26879017': [ ( -15, 25 ), ( -10, 40 ) ],
	'w382899492': [ ( -57, 36 ), ( 16, 41 ) ], 'w425321939': [ ( -36, 26 ), ( 44, 26 ) ], 'w26900360': [ ( -24, 15 ), ( 34, 15 ) ], 'w194636773': [ ( -31, 31 ), ( 0, 31 ) ],
	'w190884436': [ ( -2, 28 ) ], 'w80999373': [ ( 0, 37 ) ], 'w323756189': [ ( 4, 25 ), ( -61, 25 ) ], 'w650596561': [ ( 6, 23 ) ], 'w1099678970': [ ( 16, 28 ) ],
	'w215351369': [ ( -17, 21 ) ], 'w317373202': [ ( -14, 41 ) ], 'w1011497666': [ ( -44, 34 ), ( -5, 34 ) ], 'w856493254': [ ( 14, 18 ) ], 'w867509570': [ ( -15, 18 ) ],
	'w1008963386': [ ( -33, 12 ) ], 'w26921233': [ ( -34, 16 ) ], 'w453662027': [ ( 25, 31 ) ] }
# the shop is only the low part of the house: roofs higher than this over the ground (flats) stay the map's own
LOW = { 'w87985310': 12 }
