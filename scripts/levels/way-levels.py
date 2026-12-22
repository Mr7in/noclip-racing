# Ground street heights re-read off the 1 m lidar where the map's are wrong (Kaardipatrull mxnlg9fx, 16 Dec 2026).
# The map build gave Laagna tee's south carriageway (way 3972) heights up to 1.4 m over the road for 150 m (x 2810..2950);
# the north one beside it is right. src/roads.js `wayLevels` puts these heights on every piece of the way, in every chunk
# (so no seams), and moves the junction discs, caps and rock cutting floors beside them by the same amount.
# Usage: python3 scripts/levels/way-levels.py DSM_DIR      (DSM_DIR: <sheet>_dsm_1m.tif, sheet as fetch-ortho.sh; fetched if missing)
# FIX: [ id, ax, az, bx, bz ] a run of the way whose heights are off (game x, z of its two ends, e.g. from a scan of way heights
# against the terrain), taken 30 m further at both ends (more while the map and the lidar still differ by 0.3 m+), whose end
# points keep the map's height. Run it, check the printed table against the photo / lidar.
import json, glob, os, sys, subprocess, math, numpy as np
from PIL import Image
FIX = [ [ 3972, 2822, 337, 2946, 249 ],
	# 16 Dec 2026: the scan's runs where the map's street floats 0.65 m+ over the ground for 50 m+ and the 1 m lidar agrees with
	# the terrain (so no deck there), no junction inside the run, not by a deck, viaduct or cutting
	[ 1634, -10894, 416, -10709, 564 ],
	[ 15438, 9505, -4428, 9476, -4407 ],
	# Rohu tn under the railway (Kaardipatrull mxjji28q, 16 Dec 2026): the street (ways 3013, 3014, 278 end to end) goes under
	# the tracks in a cutting at 8.4..9.1 m, the map ran it up over them at 12.9 m. One profile for the three ways; under the
	# deck (src/structures-hand.json) the lidar has the tracks, so the street is drawn straight between the two portals.
	# The service road 18093 comes down the cutting's side to it (its end at the street was 1.3 m high).
	[ [ 3013, 3014, 278 ], -855, 32, -781, 104, { 'deck': [ [ -833.0, 53.5, -809.3, 76.8 ] ], 'median': 1 } ],
	# (by hand: trees over the path along the cutting's top read 0.5..0.9 m high; 1 m lidar 3 x 3 m p20 on the slope, the end
	# at the street's new height)
	[ 18093, -839.2, 32.0, -847.4, 39.8, { 'rows': [ [ -839.2, 32.0, 8.94, 0 ], [ -842.5, 35.3, 8.77, 0.37 ], [ -847.4, 39.8, 8.5, 1.16 ] ] } ],
	# Tabasalu, Klooga mnt (Kaardipatrull mxmd1h4i): the southbound carriageway 39908, widened to meet the northbound one (roads.js
	# WAY_WIDTHS), lay up to 0.23 m under it; the 1 m lidar has both at one height across the flush median. Its heights take the
	# northbound way's beside it (nearest two points), eased in over 12 m from its two ends (by hand, no lidar read)
	# Komandandi tee down Harjumägi to Vabaduse väljak (Kaardipatrull mxmdzir1, 16 Dec 2026): the map ran it 0.4..1.8 m over the road
	# (1 m lidar 5 x 5 m p10 / min under the trees, linear where trees cover it); its dead end at the top of the stairs down to the
	# square (src/vabaduse.js STAIRS2) stood 1.8 m high. By hand from x 47 (map height kept there) to the end.
	[ 884, 47.43, 239.08, 160.26, 291.07, { 'rows': [ [ 47.43, 239.08, 34.66, 0.0 ], [ 54.07, 242.08, 34.1, 0.19 ], [ 60.7, 245.07, 33.5, 0.45 ], [ 67.33, 248.05, 33.08, 0.53 ], [ 73.96, 251.03, 32.55, 0.65 ], [ 80.59, 254.02, 32.02, 0.75 ], [ 87.22, 257.01, 31.48, 0.86 ], [ 93.8, 259.96, 30.95, 0.96 ], [ 100.37, 262.94, 30.35, 1.01 ], [ 106.95, 265.92, 29.8, 0.98 ], [ 113.52, 268.9, 29.03, 1.17 ], [ 120.07, 271.92, 28.42, 1.2 ], [ 126.6, 275.03, 27.95, 1.09 ], [ 132.14, 277.99, 27.5, 1.03 ], [ 137.63, 281.01, 27.05, 0.98 ], [ 143.18, 283.89, 26.35, 1.18 ], [ 148.65, 286.63, 25.45, 1.58 ], [ 150.95, 287.77, 25.15, 1.67 ], [ 155.59, 289.42, 24.65, 1.77 ], [ 160.26, 291.07, 24.25, 1.77 ] ] } ],
	[ 39908, -10208.36, 787.02, -10157.97, 709.96, { 'rows': [ [ -10208.36, 787.02, 7.77, 0.0], [ -10204.13, 780.9, 7.57, -0.01], [ -10199.91, 774.78, 7.32, -0.03], [ -10195.68, 768.66, 7.04, -0.06], [ -10191.46, 762.54, 6.78, -0.13], [ -10187.23, 756.42, 6.41, -0.07], [ -10183.01, 750.31, 6.29, -0.22], [ -10178.78, 744.19, 5.94, -0.11], [ -10174.56, 738.07, 5.9, -0.27], [ -10171.24, 732.45, 5.73, -0.23], [ -10167.92, 726.82, 5.58, -0.17], [ -10164.61, 721.2, 5.45, -0.11], [ -10161.29, 715.58, 5.3, -0.03], [ -10157.97, 709.96, 5.2, 0.0] ] } ] ]
# Viking Motors car park, Tammsaare tee (map health scan find -1549,3987, 17 Dec 2026): the service way into the spiral ramp of the
# roof car park (21068's end, 31953, 23326, then the deck 23327) climbed on the ground from its turn at 4005 (27.1 .. 30.5 m), and the
# street shaping heaped a 3..4 m asphalt mound into the open lot. The 1 m lidar: the lot is flat at 26.2..26.6 up to the spiral's
# mouth at z ~3975. By hand: on the lot's level to 3997, then up to the deck's start at 12..19 % (walls/check.py: no new step over 12 cm).
V_RAMP = { 'rows': [ [ -1563.99, 4006.2, 26.73, 0.0 ], [ -1557.37, 4005.52, 26.6, 0.54 ], [ -1550.75, 4004.84, 26.5, 0.68 ], [ -1550.07, 3996.87, 26.4, 1.42 ], [ -1549.4, 3988.9, 26.5, 1.96 ], [ -1548.72, 3980.93, 27.5, 1.61 ], [ -1548.04, 3974.45, 28.7, 0.93 ], [ -1548.66, 3968.94, 29.7, 0.38 ], [ -1549.27, 3963.43, 30.53, 0.0 ] ] }
# Kristiine keskus, the foot of the car park ramp from Tulika tn (Martin, 22 Dec 2026: "a hole in the drive onto the ramp"): the service
# way to the ramp climbed to 8.55 m over its 20 m (the bridge's old level at its end) and fell back to the ramp's own 7.6 m: a hump with
# a pit behind it. The 1 m lidar has the yard flat at 7.1..7.4 there; by hand on the map's own level between its two ends.
FIX += [ [ 755, -1001.7, 1239.9, -981.0, 1231.7, { 'rows': [ [ -1001.7, 1239.9, 7.72, 0.0 ], [ -993.6, 1238.7, 7.66, 0.47 ], [ -986.8, 1234.9, 7.6, 0.95 ], [ -981.0, 1231.7, 7.56, 0.0 ] ] } ] ]
FIX += [ [ 21068, -1563.99, 4006.2, -1549.27, 3963.43, V_RAMP ], [ 31953, 0, 0, 0, 0, V_RAMP ], [ 23326, 0, 0, 0, 0, V_RAMP ] ]
# Nõmme crest crossroads (Kaardipatrull mxn0bvhe, 17 Dec 2026, the street jump src/street-jumps.json starts here): the map laid the
# junction of 3282 with 17788 / 17856 at 59.4 m, 1.2 m under the crest (5 m terrain and the open 1 m lidar both 60.6 m), and ran the
# north and south arms straight from it, so the crossing sat in a pit with kinks on all four arms. By hand: every point within 62 m of
# the junction on the 5 m terrain model (smoothed 1-2-1 but for the junction itself) (the 1 m lidar is under pines on most of it; where open it agrees within 0.3..0.6 m), the next
# point out keeps the map's height.
FIX += [ [ 3282, -4497.98, 5638.99, -4393.04, 5606.2, { 'rows': [ [-4497.98, 5638.99, 60.97, -0.39], [-4491.02, 5636.8, 60.89, -0.39], [-4483.89, 5634.56, 60.77, -0.36], [-4476.75, 5632.31, 60.67, -0.35], [-4469.62, 5630.07, 60.63, -0.36], [-4462.48, 5627.84, 60.63, -0.65], [-4455.42, 5625.63, 60.58, -1.2], [-4448.76, 5622.89, 60.59, -0.64], [-4442.23, 5620.2, 60.55, -0.49], [-4436.14, 5618.46, 60.45, -0.45], [-4430.02, 5616.72, 60.29, -0.4], [-4422.48, 5614.58, 60.03, -0.37], [-4414.95, 5612.43, 59.69, -0.34], [-4407.41, 5610.29, 59.32, -0.28], [-4399.87, 5608.15, 58.92, -0.12], [-4393.04, 5606.2, 58.44, 0.0] ] } ] ]
FIX += [ [ 17788, -4455.42, 5625.63, -4472.7, 5565.81, { 'rows': [ [-4455.42, 5625.63, 60.58, -1.2], [-4456.98, 5617.43, 59.65, -0.88], [-4459.18, 5610.04, 58.35, -0.2], [-4461.44, 5602.67, 57.1, 0.43], [-4463.65, 5595.29, 56.2, 0.71], [-4465.91, 5587.92, 55.56, 0.73], [-4468.18, 5580.55, 55.12, 0.55], [-4470.44, 5573.18, 54.89, 0.16], [-4472.7, 5565.81, 54.75, 0.0] ] } ] ]
FIX += [ [ 17856, -4455.42, 5625.63, -4448.59, 5652.5, { 'rows': [ [-4455.42, 5625.63, 60.58, -1.2], [-4454.77, 5629.63, 60.35, -1.33], [-4453.94, 5634, 59.89, -1.23], [-4452.16, 5640.17, 59.1, -0.96], [-4450.36, 5646.33, 58.12, -0.49], [-4448.59, 5652.5, 57.13, -0.02] ] } ] ]
FIX += [ [ 981, -4431.69, 5711.21, -4448.59, 5652.5, { 'rows': [ [-4431.69, 5711.21, 52.74, 0.0], [-4433.71, 5704.19, 52.79, 0.09], [-4435.74, 5697.16, 52.99, 0.38], [-4437.77, 5690.13, 53.32, 0.64], [-4439.93, 5682.61, 53.71, 0.88], [-4442.1, 5675.08, 54.23, 0.99], [-4444.26, 5667.55, 55.01, 0.84], [-4446.43, 5660.02, 56.02, 0.46], [-4448.59, 5652.5, 57.13, -0.02] ] } ] ]
# (the service way 24992 off 3282 at its east end: from the new junction height down to its own map height over 29 m)
FIX += [ [ 24992, -4430.02, 5616.72, -4435.91, 5588.59, { 'rows': [ [ -4430.02, 5616.72, 60.33, -0.44 ], [ -4431.89, 5609.68, 60.0, -0.21 ], [ -4433.66, 5602.99, 59.5, -0.27 ], [ -4434.79, 5595.79, 58.8, -0.16 ], [ -4435.91, 5588.59, 58.05, 0.0 ] ] } ] ]
# Tondi viaduct (18 Dec 2026): the street stays at the map build's underpass (the 17 Dec rows had lifted it
# back onto the pre-2024 hump). One roundabout arm, 39975, overlaps 19980 while dropping 0.3 m sooner, a 15 cm
# seam at -353,2802. Held level with 19980 until that way ends, then down to the ramp. The fourth number is 0
# so the roundabout's discs are not shifted.
FIX += [ [ 39975, 0, 0, 0, 0, { 'rows': [ [ -358.07, 2811.09, 20.77, 0 ], [ -356.82, 2808.47, 20.62, 0 ], [ -354.10, 2802.98, 20.40, 0 ], [ -352.13, 2799.55, 20.10, 0 ], [ -349.80, 2798.84, 19.73, 0 ] ] } ] ]
# Peetri, the road under the Tartu mnt bridge and its two junctions (map health scan find 5894,6464, 18 Dec 2026): the map laid
# the T junction west of the bridge, the roundabout east of it and every arm between them 1.5..2.4 m under the 1 m lidar (smooth
# asphalt; the 5 m terrain round them agrees with the lidar, so the street shaping dug the ground down with them) and the road
# under the deck 1.3 m over it. Every point of the 18 ways: the lidar (7 x 7 m p20, 1-2-1 along the way, junction nodes raw so
# all arms meet at one height); under the deck (lidar there is the deck) straight between the portals; the change eased to 0
# within 30 m of a node shared with a way left alone and from 160 to 220 m from the bridge. scripts/levels/junction-rows.py made the rows.
PEETRI_ROWS = {"3839":[[5858,6588.0,44.18,-0.0],[5859.8,6580.9,44.11,-0.03],[5861.5,6573.7,44.08,-0.1],[5863.3,6566.6,44.03,-0.16],[5865.1,6559.5,43.9,-0.16],[5866.8,6552.4,43.71,-0.11],[5868.6,6545.3,43.43,0.0],[5870.5,6537.9,43.44,-0.16],[5872.5,6530.5,43.5,-0.39],[5874.4,6523.1,43.62,-0.68],[5876.3,6515.6,43.79,-1.04],[5878.3,6508.2,43.76,-1.19],[5880.2,6500.8,43.73,-1.35],[5882.1,6493.4,43.7,-1.5],[5883.7,6487.6,43.7,-1.6],[5885.2,6481.7,43.74,-1.73],[5886.7,6475.9,43.79,-1.86],[5888.2,6470,43.83,-1.98],[5890.3,6464.2,43.83,-2.09],[5892.3,6458.7,43.79,-2.17],[5894.3,6453.2,43.71,-2.21]],"8807":[[5967.1,6416.9,42.42,0.86],[5961.4,6421.5,42.47,1.4],[5955.6,6426.0,42.52,1.35],[5949.8,6430.5,42.57,1.34],[5944.0,6435.0,42.62,1.29],[5938.2,6439.6,42.69,0.63],[5932.4,6444.1,42.82,-0.1],[5927.0,6447.3,43.01,-0.79],[5921.7,6450.4,43.17,-1.45],[5918.1,6451.8,43.28,-1.87],[5913.2,6452.8,43.38,-2.37],[5908.3,6453.9,43.5,-2.43],[5901.3,6453.5,43.62,-2.35],[5894.3,6453.2,43.71,-2.21]],"9546":[[6024.0,6358.9,42.63,-1.37],[6028.9,6354.5,42.57,-1.23],[6033.9,6350.1,42.54,-1.12],[6038.8,6345.7,42.5,-1.0],[6043.7,6341.3,42.45,-0.88],[6048.7,6336.9,42.38,-0.76],[6054.2,6332.1,42.33,-0.62],[6059.8,6327.4,42.28,-0.5],[6065.4,6322.7,42.25,-0.41],[6071.7,6318.2,42.12,-0.23],[6078.0,6313.8,42.01,-0.1],[6084.3,6309.3,41.95,-0.03],[6090.6,6304.8,41.9,0.0]],"13412":[[6106.4,6533.4,44.3,0.02],[6101.2,6527.8,44.2,0.03],[6096.0,6522.1,44.11,0.04],[6091.1,6516.2,44.03,0.0],[6086.1,6510.4,43.97,-0.05],[6081.2,6504.6,43.93,-0.13],[6076.3,6498.8,43.88,-0.21],[6071.4,6492.9,43.82,-0.29],[6066.4,6487.1,43.77,-0.39],[6061.5,6481.3,43.73,-0.51],[6056.9,6475.9,43.69,-0.62],[6052.3,6470.5,43.64,-0.74],[6047.7,6465.1,43.59,-0.86],[6044.3,6461.1,43.55,-0.95],[6041.0,6457.1,43.52,-1.06],[6037.6,6453.1,43.48,-1.16],[6034.1,6448.9,43.43,-1.26],[6030.5,6444.7,43.41,-1.39],[6026.6,6437.9,43.35,-1.55],[6022.8,6431.1,43.26,-1.68],[6019.0,6424.3,43.17,-1.81],[6015.1,6418.9,43.01,-1.82],[6010.9,6413.2,42.73,-1.71],[6006.8,6407.6,42.48,-1.71],[6004.5,6404.4,42.49,-1.85]],"26332":[[5773.6,6373.5,45.19,0.01],[5780.0,6377.9,45.09,-0.03],[5786.4,6382.3,45.0,-0.09],[5792.8,6386.7,44.92,-0.17],[5799.2,6391.1,44.83,-0.25],[5805.5,6395.4,44.75,-0.35],[5811.7,6399.6,44.67,-0.44],[5817.9,6403.8,44.62,-0.57],[5824.1,6408.0,44.58,-0.71],[5830.4,6412.2,44.53,-0.84],[5836.6,6416.4,44.48,-0.99],[5842.8,6420.6,44.42,-1.12],[5849.0,6424.8,44.36,-1.27],[5855.2,6429.0,44.32,-1.43],[5860.3,6432.3,44.27,-1.55],[5865.4,6435.6,44.21,-1.66],[5870.6,6438.9,44.16,-1.79],[5875.7,6442.3,44.14,-1.97]],"26333":[[5973.2,6371.2,43.06,-2.0],[5976.4,6373.9,42.99,-2.03],[5979.6,6376.6,42.98,-2.12],[5982.3,6379.4,43.0,-2.24]],"27162":[[6030.6,6374.4,42.46,-0.05],[6035.0,6372.1,42.67,-0.36],[6041.0,6367.8,43.13,-0.97],[6046.9,6363.4,43.17,-1.14],[6052.9,6359.1,42.72,-0.82],[6053.9,6357.2,42.37,-0.51],[6054.5,6355.0,42.28,-0.45],[6054.8,6351.4,42.28,-0.48],[6051.7,6344.1,42.3,-0.59],[6048.7,6336.9,42.38,-0.76]],"33857":[[5910.1,6301.4,43.14,0.0],[5915.1,6307.4,43.11,-0.12],[5920.2,6313.3,43.13,-0.3],[5925.2,6319.3,43.22,-0.55],[5930.3,6325.2,43.36,-0.85],[5935.4,6331.2,43.34,-1.0],[5936.5,6332.5,43.34,-1.04],[5939.4,6336.0,43.32,-1.13],[5942.3,6339.5,43.29,-1.21],[5943,6340.3,43.28,-1.23],[5947.2,6345.4,43.28,-1.38],[5951.4,6350.5,43.25,-1.49],[5955.6,6355.6,43.23,-1.62],[5959.9,6360.6,43.22,-1.76]],"33858":[[5959.9,6360.6,43.22,-1.76],[5964.3,6364.2,43.14,-1.82],[5968.8,6367.7,43.08,-1.89],[5973.2,6371.2,43.06,-2.0]],"38538":[[5982.3,6379.4,43.0,-2.24],[5987.5,6375.9,42.74,-2.01],[5993.8,6373.9,42.64,-1.89],[6000.6,6374.4,42.75,-1.93],[6005.7,6377.6,42.77,-1.86],[6009.4,6382.8,42.55,-1.78],[6011.0,6388.1,41.97,-1.48],[6010.9,6393.9,41.79,-1.74],[6009.0,6399.5,41.95,-1.68],[6004.5,6404.4,42.49,-1.85]],"38539":[[5990.6,6407.2,43.16,-1.93],[5996.1,6407.2,43.17,-2.39],[6000.6,6406.1,43.0,-2.21],[6004.5,6404.4,42.49,-1.85]],"38540":[[5990.6,6407.2,43.16,-1.93],[5985.1,6404.6,42.93,-2.18],[5980.8,6400.7,42.86,-2.21],[5979.2,6397.6,42.93,-2.07],[5978.1,6393.5,43.07,-1.87],[5977.9,6389.3,43.15,-2.3],[5979.1,6384.1,43.13,-2.4],[5982.3,6379.4,43.0,-2.24]],"38734":[[5882.1,6493.4,43.7,-1.5],[5887.2,6494.6,43.54,-1.3],[5894.8,6496.3,43.32,-1.29],[5899.0,6496.5,43.13,-1.22],[5902.5,6495.2,43.38,-1.46],[5906.6,6493.1,43.82,-1.85],[5909.9,6490.2,43.72,-1.7],[5913.4,6489.0,43.61,-1.52],[5916.2,6488.9,43.97,-1.82],[5923.1,6489.9,44.44,-2.13]],"38848":[[5875.7,6442.3,44.14,-1.97],[5882.1,6446.3,43.95,-2.02],[5888.5,6450.4,43.81,-2.12],[5894.3,6453.2,43.71,-2.21]],"39306":[[6024.0,6358.9,42.63,-1.37],[6019.0,6362.3,42.68,-1.5],[6014.0,6365.7,42.7,-1.62],[6008.9,6369.2,42.7,-1.72],[6005.4,6371.7,42.71,-1.8],[6000.6,6374.4,42.75,-1.93]],"39307":[[6024.0,6358.9,42.63,-1.37],[6021.1,6364.0,42.62,-1.44],[6018.2,6369.0,42.61,-1.55],[6015.6,6374.6,42.6,-1.66],[6014.6,6376.8,42.64,-1.75],[6012.8,6382.5,42.51,-1.78],[6011.0,6388.1,41.97,-1.48]],"39308":[[5967.1,6416.9,42.42,0.86],[5973.4,6413.8,42.54,0.18],[5979.7,6410.7,42.68,-0.52],[5983.9,6409.0,42.86,-1.07],[5990.6,6407.2,43.16,-1.93]],"39309":[[5967.1,6416.9,42.42,0.86],[5970.4,6410.8,42.48,0.24],[5973.8,6404.7,42.59,-0.43],[5976.0,6399.1,42.77,-1.1],[5978.1,6393.5,43.07,-1.87]]}
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in PEETRI_ROWS.items() ]
# Rae, the road under the Tallinn ring road east of Jüri tee (map health scan find 7589,8545, 18 Dec 2026): the same as Peetri; the
# bend west of the bridge and the climb east of it 1.2..1.9 m under the lidar, the road under the deck 1.2..1.4 m over it.
# scripts/levels/junction-rows.py with SET='[33662,33663,36138,36139]' C=7630,8520 DECKWAY='[36138,33663]'.
RAE_ROWS = {"33662":[[7601.9,8545.4,47.43,-1.32],[7597.4,8540.9,47.49,-1.65],[7593.0,8536.4,47.6,-1.51],[7588.6,8531.9,47.79,-1.37],[7584.2,8527.4,48.07,-1.26],[7579.8,8521.3,48.42,-1.1],[7575.5,8515.3,48.82,-0.96],[7571.1,8509.2,49.25,-0.8],[7566.8,8503.2,49.7,-0.66],[7562.4,8497.1,50.17,-0.53],[7558.0,8491.0,50.62,-0.4],[7553.7,8485.0,51.08,-0.31],[7549.3,8478.9,51.53,-0.25],[7545.0,8472.9,51.88,-0.14],[7542.3,8468.5,52.15,-0.08],[7539.7,8464.0,52.38,-0.02]],"33663":[[7766.5,8411.1,54.79,0.01],[7760.5,8416.0,54.48,-0.03],[7754.5,8420.9,54.2,-0.12],[7748.5,8425.8,53.89,-0.22],[7742.5,8430.6,53.56,-0.33],[7736.5,8435.5,53.21,-0.44],[7730.6,8440.4,52.85,-0.58],[7724.6,8445.3,52.46,-0.71],[7718.6,8450.2,52.06,-0.85],[7712.6,8455.1,51.65,-1.0],[7706.6,8460.0,51.23,-1.14],[7700.6,8464.9,50.81,-1.3],[7694.6,8469.8,50.38,-1.44],[7688.6,8474.6,49.94,-1.57],[7682.6,8479.5,49.51,-1.7],[7676.6,8484.4,49.08,-1.8],[7670.6,8489.3,48.67,-1.88],[7664.6,8494.2,48.31,-1.18],[7658.7,8499.1,48.06,-0.31],[7652.7,8504.0,47.91,0.46],[7646.7,8508.9,47.83,1.16]],"36138":[[7601.9,8545.4,47.43,-1.32],[7607.5,8540.8,47.46,-0.77],[7613.1,8536.3,47.49,-0.22],[7618.7,8531.7,47.53,0.32],[7624.3,8527.1,47.58,0.85],[7629.9,8522.5,47.64,1.38],[7635.5,8518.0,47.7,1.32],[7641.1,8513.4,47.77,1.22],[7646.7,8508.9,47.83,1.16]],"36139":[[7525.4,8655.8,46.09,0.02],[7528.1,8649.8,46.21,0.04],[7531.5,8643.6,46.35,0.05],[7534.9,8637.4,46.5,0.01],[7538.3,8631.1,46.68,-0.06],[7541.8,8624.9,46.84,-0.15],[7545.2,8618.6,46.94,-0.21],[7548.6,8612.4,47.02,-0.28],[7552.6,8606.2,47.1,-0.39],[7556.6,8600.0,47.18,-0.52],[7560.6,8593.8,47.23,-0.64],[7564.4,8588.5,47.25,-0.73],[7568.2,8583.2,47.3,-0.87],[7572,8577.9,47.34,-1.02],[7575.8,8572.7,47.35,-1.15],[7580.6,8567.6,47.34,-1.27],[7585.5,8562.5,47.34,-1.4],[7590.4,8557.4,47.36,-1.53],[7594.2,8553.4,47.38,-1.63],[7598.0,8549.4,47.4,-1.71],[7601.9,8545.4,47.43,-1.32]]}
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in RAE_ROWS.items() ]
# Väo quarry, the haul road along the ridge between the pits (map health scan find 7440,197, 18 Dec 2026): the map dug it 1..4.4 m
# under the 1 m lidar from x 7270 to the junction at 7773 (the 2023 photo: one road on the ridge, the pits on both sides), with
# 1 m steps where the two ways 27827 / 27829 part and meet. scripts/levels/junction-rows.py with SET='[27827,27828,27829,27833]'
# C=7420,190 R=380,440 DECKWAY='[]' (no deck: the lidar is the road).
VAO_ROWS = {"27827":[[7323.1,164.6,39.98,-3.32],[7330.9,164.4,39.89,-3.09],[7338.7,164.1,39.8,-2.84],[7346.5,163.9,39.69,-2.58],[7354.4,163.6,39.56,-2.29],[7361.4,164.3,39.45,-2.03],[7368.4,165.1,39.34,-1.74],[7375.5,165.8,39.24,-1.53],[7381.5,167.8,39.13,-1.39],[7387.6,169.8,38.94,-1.17],[7393.7,171.9,38.69,-1.05],[7400.0,175.3,38.44,-0.96],[7406.4,178.8,38.2,-1.0],[7412.7,182.3,37.96,-1.09],[7419.1,185.7,37.74,-1.2],[7425.4,189.2,37.56,-1.39],[7431.7,192.7,37.36,-1.6],[7438.1,196.1,37.13,-1.75],[7444.4,199.6,36.89,-1.86]],"27828":[[7323.1,164.6,39.98,-3.32],[7316.7,164.7,40.04,-3.14],[7310.3,164.8,40.11,-2.93],[7303.9,164.8,40.19,-2.69],[7299.9,164.8,40.24,-2.49],[7295.8,164.9,40.3,-2.27],[7287.9,165.7,40.38,-1.84],[7280.0,166.6,40.44,-1.41],[7272.1,167.4,40.48,-1.09],[7264.8,170.5,40.49,-0.95],[7257.6,173.7,40.48,-0.88],[7250.4,176.8,40.48,-0.77],[7243.2,180.0,40.51,-0.69],[7235.9,183.1,40.53,-0.66],[7228.7,186.3,40.52,-0.61],[7221.5,189.4,40.49,-0.5],[7214.3,192.6,40.5,-0.43],[7207.0,195.7,40.52,-0.36],[7199.8,198.8,40.55,-0.31],[7192.6,202.0,40.57,-0.28],[7185.4,205.1,40.6,-0.23],[7178.1,208.3,40.65,-0.2],[7170.9,211.4,40.7,-0.11],[7163.7,214.6,40.75,-0.04],[7156.5,217.7,40.79,-0.02],[7149.3,220.8,40.82,0.01],[7142.0,224,40.87,0.03],[7135.7,225.0,40.92,0.01],[7129.3,225.9,40.96,-0.01],[7122.9,226.9,40.97,-0.01],[7116.9,227.7,40.99,0.0],[7110.6,229.9,41.0,-0.0],[7104.6,232.1,41.01,0.01],[7098.6,234.1,41.0,0.04],[7092.6,236.2,41.0,0.05],[7085.6,238.7,41.01,0.04],[7078.6,241.1,41.02,0.03],[7071.6,243.6,41.03,0.02],[7064.6,246.0,41.01,0.03],[7057.6,248.5,40.97,0.05],[7050.6,250.9,40.94,0.06],[7043.6,253.4,40.91,0.07],[7036.6,255.8,40.91,0.05],[7029.7,258.3,40.92,0.03],[7022.7,260.7,40.93,0.01]],"27829":[[7444.4,199.6,36.89,-1.86],[7437.1,196.9,37.15,-2.0],[7429.8,194.3,37.37,-2.01],[7422.6,191.7,37.58,-2.03],[7415.3,189.0,37.76,-1.99],[7408.0,186.4,37.95,-2.01],[7400.7,183.7,38.22,-2.15],[7393.4,181.1,38.5,-2.43],[7386.1,178.4,38.71,-2.87],[7378.9,175.8,38.9,-3.45],[7371.5,173.9,39.08,-4.1],[7364.1,171.9,39.22,-4.42],[7356.7,170.0,39.35,-4.37],[7349.4,168.1,39.48,-4.21],[7342.8,167.2,39.64,-4.12],[7336.2,166.4,39.77,-3.95],[7329.7,165.5,39.88,-3.67],[7323.1,164.6,39.98,-3.32]],"27833":[[7444.4,199.6,36.89,-1.86],[7451.7,202.6,36.58,-1.92],[7459.0,205.7,36.29,-1.9],[7466.3,208.7,36.0,-1.9],[7473.6,211.8,35.7,-1.86],[7480.9,214.8,35.39,-1.78],[7488.2,217.8,35.1,-1.77],[7495.5,220.9,34.78,-1.7],[7502.8,223.9,34.44,-1.62],[7510.1,226.9,34.12,-1.56],[7517.4,230.0,33.81,-1.49],[7524.7,233.0,33.48,-1.47],[7532.0,236.1,33.16,-1.46],[7539.3,239.1,32.84,-1.46],[7546.6,242.1,32.53,-1.46],[7553.9,245.2,32.2,-1.38],[7561.2,248.2,31.87,-1.33],[7568.5,251.2,31.58,-1.3],[7575.9,254.3,31.31,-1.29],[7583.1,257.3,31.0,-1.23],[7590.4,260.4,30.71,-1.18],[7597.8,263.4,30.43,-1.14],[7605.1,266.4,30.18,-1.11],[7612.4,269.5,29.93,-1.08],[7619.7,272.5,29.67,-1.04],[7627.0,275.5,29.42,-0.99],[7634.3,278.6,29.19,-0.95],[7641.6,281.6,28.97,-0.92],[7648.9,284.7,28.74,-0.85],[7656.2,287.7,28.52,-0.79],[7663.5,290.7,28.31,-0.73],[7670.8,293.8,28.1,-0.69],[7678.1,296.8,27.89,-0.64],[7685.4,299.9,27.7,-0.61],[7692.7,302.9,27.54,-0.62],[7700.0,305.9,27.38,-0.59],[7707.3,309.0,27.2,-0.53],[7714.6,312,27.03,-0.49],[7721.9,315.0,26.88,-0.43],[7729.2,318.1,26.74,-0.39],[7736.5,321.1,26.61,-0.35],[7743.8,324.1,26.5,-0.33],[7751.1,327.2,26.34,-0.24],[7758.4,330.2,26.21,-0.15],[7765.7,333.3,26.12,-0.07],[7773,336.3,26.08,0.0]]}
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in VAO_ROWS.items() ]
# (left out: 35273 (0.13 m step at its junction with 1634: the end eased over one point), 967, 1218, 37035, 27748: the way ends at a junction while still 0.5 m+ off, a step would come there)
# every street the map build smoothed off its hill (map health finds 6871,-7932 and 6414,-2692, 18 Dec 2026): made by hill-ways.py
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in json.load( open( 'scripts/levels/hill-rows.json' ) ).items() ]
# streets with a vehicle or a tree crown read into their height (humps.py)
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in json.load( open( 'scripts/levels/hump-rows.json' ) ).items() ]
# streets under a road the map drew over them on the ground (underpass.py)
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in json.load( open( 'scripts/levels/underpass-rows.json' ) ).items() ]
# two ways drawn over each other at different heights, evened out together (overlaps.py; after the two above: its rows start from theirs)
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in json.load( open( 'scripts/levels/overlap-rows.json' ) ).items() ]
LANE = json.load( open( 'scripts/levels/lane-rows.json' ) ); FIX = [ f for f in FIX if not ( isinstance( f[ 0 ], int ) and str( f[ 0 ] ) in LANE ) ] + [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in LANE.items() ] # lane-ends.py: its rows start from all the others'
# single ways by hand: 17138 (lane down into a walled yard, -222,-1524)
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in json.load( open( 'scripts/levels/hand-rows.json' ) ).items() ]
# bare-ways.py, then even-ways.py: ways on the 1 m bare ground, rows made from all the others'
for f in ( 'bare', 'even' ): N = json.load( open( 'scripts/levels/%s-rows.json' % f ) ); FIX = [ f for f in FIX if not ( isinstance( f[ 0 ], int ) and str( f[ 0 ] ) in N ) ] + [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in N.items() ]
DSM = sys.argv[ 1 ]; os.makedirs( DSM, exist_ok = True )
C = 'public/city/'
def sheet( x, z ):
	E, N = x + 542000, 6589000 - z
	return int( N // 1000 ) - 6000, int( E // 1000 )
cache = {}
def dsm( n, e ):
	s = f'{n}{e}'
	if s not in cache:
		p = f'{DSM}/{s}_dsm_1m.tif'
		if not os.path.exists( p ):
			subprocess.run( [ 'curl', '-s', '-m', '120', '-A', 'Mozilla/5.0', '-o', p, f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614' ], check = True )
		cache[ s ] = np.array( Image.open( p ) ).astype( float )
	return cache[ s ]
def road( x, z ):
	# the road surface: 20th percentile of the 1 m lidar 7 x 7 m round the point (cars and kerbs above it)
	n, e = sheet( x, z ); a = dsm( n, e )
	E, N = x + 542000, 6589000 - z
	i, j = int( E - e * 1000 ), int( ( n + 6000 ) * 1000 + 1000 - N )
	w = a[ max( 0, j - 3 ): j + 4, max( 0, i - 3 ): i + 4 ]
	return float( np.percentile( w, 20 ) )
pts = {}
ids = set()
for f in FIX: ids |= set( f[ 0 ] if isinstance( f[ 0 ], list ) else [ f[ 0 ] ] )
for f in glob.glob( C + 'pk_o_*.txt' ):
	for line in open( f ):
		d = json.loads( line.split( '\t', 1 )[ 1 ] )
		for w in d.get( 'w', [] ):
			if len( w ) < 13 or w[ 12 ] not in ids or not isinstance( w[ 9 ], list ): continue
			F = w[ 7 ]
			for k in range( len( w[ 9 ] ) ): pts.setdefault( w[ 12 ], {} )[ ( round( F[ 2 * k ], 2 ), round( F[ 2 * k + 1 ], 2 ) ) ] = w[ 9 ][ k ]
def chain( P ):
	# the way's points in order, from one end (the point farthest from the middle)
	P = [ ( x, z, y ) for ( x, z ), y in P.items() ]
	cx, cz = sum( p[ 0 ] for p in P ) / len( P ), sum( p[ 1 ] for p in P ) / len( P )
	cur = max( P, key = lambda p: ( p[ 0 ] - cx ) ** 2 + ( p[ 1 ] - cz ) ** 2 ); P.remove( cur ); ch = [ cur ]
	while P:
		q = min( P, key = lambda p: ( p[ 0 ] - ch[ -1 ][ 0 ] ) ** 2 + ( p[ 1 ] - ch[ -1 ][ 1 ] ) ** 2 ); P.remove( q ); ch.append( q )
	return ch
out = json.load( open( 'src/way-levels.json' ) )[ 'ways' ] if os.path.exists( 'src/way-levels.json' ) and os.environ.get( 'KEEP' ) else {}
for f in FIX:
	wid, ax, az, bx, bz = f[ :5 ]; opt = f[ 5 ] if len( f ) > 5 else {}
	if 'rows' in opt: out[ str( wid ) ] = opt[ 'rows' ]; continue
	# (several ways end to end: one chain, the profile stored under each)
	W = wid if isinstance( wid, list ) else [ wid ]
	P = {}
	for w in W: P.update( pts[ w ] )
	ch = chain( P )
	near = lambda x, z: min( range( len( ch ) ), key = lambda k: ( ch[ k ][ 0 ] - x ) ** 2 + ( ch[ k ][ 1 ] - z ) ** 2 )
	i0, i1 = sorted( [ near( ax, az ), near( bx, bz ) ] )
	L = [ road( x, z ) for x, z, y in ch ]
	if opt.get( 'median' ): L = [ sorted( L[ max( 0, k - 2 ): k + 3 ] )[ len( L[ max( 0, k - 2 ): k + 3 ] ) // 2 ] for k in range( len( L ) ) ] # parked cars, trees
	for dax, daz, dbx, dbz in opt.get( 'deck', [] ):
		# under a deck the lidar has the tracks: straight between the street's heights at the portals
		d0, d1 = sorted( [ near( dax, daz ), near( dbx, dbz ) ] )
		for k in range( d0 + 1, d1 ): L[ k ] = L[ d0 ] + ( L[ d1 ] - L[ d0 ] ) * ( k - d0 ) / ( d1 - d0 )
	off = lambda k: abs( ch[ k ][ 2 ] - L[ k ] ) >= 0.3
	s0 = i0
	while s0 > 0 and ( math.hypot( ch[ s0 ][ 0 ] - ch[ i0 ][ 0 ], ch[ s0 ][ 1 ] - ch[ i0 ][ 1 ] ) < 30 or off( s0 ) ) and math.hypot( ch[ s0 ][ 0 ] - ch[ i0 ][ 0 ], ch[ s0 ][ 1 ] - ch[ i0 ][ 1 ] ) < 80: s0 -= 1
	s1 = i1
	while s1 < len( ch ) - 1 and ( math.hypot( ch[ s1 ][ 0 ] - ch[ i1 ][ 0 ], ch[ s1 ][ 1 ] - ch[ i1 ][ 1 ] ) < 30 or off( s1 ) ) and math.hypot( ch[ s1 ][ 0 ] - ch[ i1 ][ 0 ], ch[ s1 ][ 1 ] - ch[ i1 ][ 1 ] ) < 80: s1 += 1
	seg, Ls = ch[ s0: s1 + 1 ], L[ s0: s1 + 1 ]
	S = [ ( Ls[ max( 0, k - 1 ) ] + 2 * Ls[ k ] + Ls[ min( len( Ls ) - 1, k + 1 ) ] ) / 4 for k in range( len( Ls ) ) ]
	if opt.get( 'deck' ):
		for dax, daz, dbx, dbz in opt[ 'deck' ]:
			d0, d1 = sorted( [ near( dax, daz ), near( dbx, dbz ) ] )
			for k in range( max( 0, d0 - s0 ), min( len( S ), d1 - s0 + 1 ) ): S[ k ] = Ls[ k ]
	S[ 0 ], S[ -1 ] = seg[ 0 ][ 2 ], seg[ -1 ][ 2 ]
	rows = []
	for ( x, z, y ), s in zip( seg, S ):
		print( f'{wid} {x:8.1f} {z:8.1f}  map {y:6.2f}  lidar {s:6.2f}  {y - s:+.2f}' )
		rows.append( [ round( x, 2 ), round( z, 2 ), round( s, 2 ), round( y - s, 2 ) ] )
	ends = [ abs( Ls[ 1 ] - seg[ 1 ][ 2 ] ), abs( Ls[ -2 ] - seg[ -2 ][ 2 ] ) ] if len( seg ) > 2 else [ 9, 9 ]
	print( wid, 'points', len( seg ), 'max', max( abs( r[ 3 ] ) for r in rows ), 'next to the ends', [ round( e, 2 ) for e in ends ] )
	for w in W: out[ str( w ) ] = rows
json.dump( { 'ways': out }, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
