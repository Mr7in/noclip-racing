# Hand corrections for scripts/charge/charge.py. Keys are OpenStreetMap ids (n.. / w..).
# BRAND: OSM's brand is missing or out of date; the source beside each.
BRAND = {
	'w1541258659': 'eTerminal', # Raudalu Konsum: on Terminal's own list (terminalenergia.ee/elekter/laadimisjaamad, 19 Dec 2026)
	'n14175178888': 'Enefit', # Olerex Akadeemia tee 37: the chargers at Olerex are Enefit's (enefit.ee news, 9 Jul 2026)
}
# DROP: not a place a car can charge at in the game (reason beside each)
DROP = {
	'n14161454872', # LIFF 1139,-514: a courtyard shut in by the building, no way in
	'n14141951263', # Enefit -438,245: a paved garden court, no way in
	'n14161382680', # LIFF -804,-257: on a new building the outline data does not have yet
}
# SET: placement by hand: id -> { 'c': [x,z] first stall's middle, 'u': [ux,uz] nose direction, 'n': stalls }
SET = {
	'n1': { 'c': [ - 36005.0, 11045.0 ], 'u': [ 0.87, - 0.5 ], 'n': 2 }, # Alexela Paldiski (Tallinna mnt 20; from Alexela's own list, not in OSM): the yard's east edge
	'w1554502073': { 'c': [ 3034.6, 1215.0 ], 'u': [ 0.49, - 0.87 ], 'n': 4 }, # Enefit: the green bays on the photo, noses to the hedge
	'n14161396191': { 'c': [ - 5342.9, 1930.5 ], 'u': [ 0.985, 0.17 ], 'n': 4 }, # Elektrum, Olerex Õismäe: cars stand west of the island
	'n14142299039': { 'c': [ 6290.3, - 762.2 ], 'u': [ 0.94, - 0.35 ], 'n': 2 }, # Enefit: noses to the lawn
	'n14443637745': { 'c': [ 524.3, 1792.6 ], 'u': [ 0.98, 0.1 ], 'n': 2 }, # EuroPark: the row by the roundabout
	'w1555093731': { 'c': [ 4713.5, 415.2 ], 'u': [ 0.15, - 0.99 ], 'n': 2 }, # Elektrum Laagna tee: off the lawn, on the yard
}
