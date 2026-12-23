# Hand corrections to scripts/wash/wash.py, read off the check sheets (10 cm orthophoto with the plan drawn over it, 18 Dec 2026).
# OSM ids that are not a car wash a car can drive to, or a second mark of one
DROP = {
	'n1371480679',  # "Jazz" drawn into the Neste shop at Paldiski mnt; the self-service roof beside it is NB Autopesula (w702075534)
	'n6571223310', 'n4357095689', 'n1313162028', 'n4220417889',  # coin washes inside a shopping centre or a parking house
	'n9921923386', 'n11225401080', 'n905160325', 'n13378275635',  # the place came out on a roof, in a garden, on the street, on a square
	'n12393840509',  # a second mark of SRD Autopesula
}
# OSM id -> fields that replace the planner's
SET = {
	# Smuuli Jazz Selvepesula: the node sits in the tunnel wash's building; the bays are the glass roof east of it
	'n9001999043': { 'c': ( 5245.0, 168.0 ), 'u': ( 0.942, - 0.336 ), 'l': 6.5, 'w': 38.0, 'bays': 7, 'cut': 1, 'thru': 1 },
	# Circle K Tammsaare: the wash is the wing at the building's north-east end, not a lane through the whole L
	'n10015553117': { 'c': ( - 2999.3, 3175.0 ), 'u': ( - 0.9627, 0.2707 ), 'l': 9.2, 'thru': 0 }, # (23 Dec 2026: the door looks east onto the forecourt; the lane from the north-east ran through the block north of the wing. A guess from the photo)
	# Aqua pesula Haabersti: the hall's east end joins the link to the self-service roof, no door there: in and back out (doors.py, 23 Dec 2026)
	'w1076037686': { 'thru': 0 },
	# Olerex Vabaduse pst: the wing's south end meets the shop: in and back out (doors.py, 23 Dec 2026)
	# Circle K Petrooleumi: the lane is the shop's east wing only, 14 m (20 m reached 4 m out into the yard, into what stands there) (doors.py, 23 Dec 2026)
	'n11195436730': { 'c': ( 2068.3, -433.5 ), 'l': 14.0 },
	# Smuuli Jazz Pesutänav: the wash street is the whole long building, both ends open (the 25 m piece ended inside it: a wall across the way in) (doors.py, 23 Dec 2026)
	'n1312697315': { 'c': ( 5229.0, 171.5 ), 'u': ( 0.4202, 0.9074 ), 'l': 44.0, 'thru': 1 },
}
# Washes the map does not have as a car wash: a fuel station tagged car_wash=yes whose wash wing was read off the photo
ADD = [
	# the Circle K at Kristiine keskus (the game's start): the wash is part of the hand-built shop (src/fuel-kristiine.js WASH_C)
	{ 'osm': 'hand-kristiine', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( - 881.75, 1042.26 ), 'u': ( 0.3774, 0.9261 ), 'l': 12.2, 'w': 4.7, 'bays': 1, 'cut': 0, 'thru': 1 },
	{ 'osm': 'hand-ck-ulemiste', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( 2644.5, 1512.0 ), 'u': ( 0.994, 0.11 ), 'l': 13.5, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1 },
	{ 'osm': 'hand-olerex-parnu', 'n': 'Olerex', 'ch': 'Olerex', 't': 0, 'c': ( - 5245.5, 7815.5 ), 'u': ( - 0.29, 0.956 ), 'l': 14.0, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 0 }, # (thru 0, 23 Dec 2026: the wing's south end meets the shop)
	{ 'osm': 'hand-olerex-peterburi', 'n': 'Olerex', 'ch': 'Olerex', 't': 0, 'c': ( 4037.0, 1145.6 ), 'u': ( 0.0, 1.0 ), 'l': 12.8, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1 },
	# Keila's two stations with a wash wing, read off the 2023 photo (20 Dec 2026)
	{ 'osm': 'hand-ck-keila', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( - 17036.5, 14130.0 ), 'u': ( - 0.26, 0.966 ), 'l': 13.6, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1 },
	{ 'osm': 'hand-olerex-keila', 'n': 'Olerex', 'ch': 'Olerex', 't': 0, 'c': ( - 17606.8, 14021.2 ), 'u': ( - 0.36, 0.933 ), 'l': 12.0, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1 },
	# Paldiski: Martin, 20 Dec 2026: "a self-service wash at the Alexela" (none is mapped there): the open yard's south edge, backs to the trees
	{ 'osm': 'hand-alexela-paldiski', 'n': 'Alexela', 'ch': 'Alexela', 't': 1, 'c': ( - 36026.6, 11092.6 ), 'u': ( 0.48, 0.877 ), 'l': 6.5, 'w': 10.0, 'bays': 2, 'cut': 1, 'thru': 0 },
	# 23 Dec 2026 (Martin: "many stations that really have a wash have none"): the chains' own lists (circlek.ee/pesulate-asukohad,
	# map.olerex.ee) against the game. These five are on the lists and their wash wing can be told on the 10 cm photo; which end is
	# the way in cannot (`guess`: both ends are open in the game). Not added, the wing cannot be told from above: Circle K Iru and
	# Lauluväljaku (opened May 2026, after the photo), Olerex Linnu tee, Tammsaare tee 53a, Viimsi, Peetri; Olerex Väo has no station in the game.
	# Circle K Peetri (Raudkivi tee 1): the light-roofed annex at the shop's south-east corner, the yellow box on the yard at its north-east end
	{ 'osm': 'hand-ck-peetri', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( 4000.1, 3631.4 ), 'u': ( 0.8164, -0.5775 ), 'l': 10.8, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1, 'guess': 1 },
	# Circle K Sõle (Paldiski mnt 44): a lane across the shop's north-east end
	{ 'osm': 'hand-ck-sole', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( -1442.1, 449.0 ), 'u': ( 0.5593, 0.829 ), 'l': 13.4, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1, 'guess': 1 },
	# Circle K Laagri (Pärnu mnt 552): the annex at the shop's south end, the yellow box east of it
	{ 'osm': 'hand-ck-laagri', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( -6259.5, 9253.4 ), 'u': ( 0.9982, -0.06 ), 'l': 12.4, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1, 'guess': 1 },
	# Circle K Veskimöldre (Instituudi tee 130): the shop's west wing, vacuum places beside it, the yellow box at its south end
	{ 'osm': 'hand-ck-veskimoldre', 'n': 'Circle K', 'ch': 'Circle K', 't': 0, 'c': ( -7800.2, 8759.2 ), 'u': ( 0.14, 0.9901 ), 'l': 15.0, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1, 'guess': 1 },
	# Olerex Sõpruse pst 261: the annex at the shop's east end, the concrete apron at its south door
	{ 'osm': 'hand-olerex-sopruse', 'n': 'Olerex', 'ch': 'Olerex', 't': 0, 'c': ( -3528.4, 4385.8 ), 'u': ( 0.2589, 0.9659 ), 'l': 10.0, 'w': 5.2, 'bays': 1, 'cut': 2, 'thru': 1, 'guess': 1 },
]
