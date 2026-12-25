---
title: How the map grew from a circle to a coastline
date: 2026-12-19
order: 9
summary: 380 square kilometres on the first day, 1,296 now. Three expansions, one format change, and why the old part of the map was not touched.
cover: falls
used: Laser scans, building models and single trees for eleven municipalities; Packed tiles, one square kilometre each; A merge that leaves old tiles identical to the byte
---
The first play area was the laziest shape there is: a circle, 11 km around the centre. It cut suburbs in half and included a lot of sea.

{{ui History}}

## 1 December: the city limits fall

The circle became an outline drawn along real borders. Viimsi, Maardu, Jüri, Laagri and Tabasalu came in, the bay went out, and the area grew to 523 km². Trees went from 0.9 to 3.6 million. Each one is a real tree, found in the laser scan.

It broke the packaging. The map was a pile of more than 15,000 small files, and hosting allowed 20,000 in all. The tiles were packed by the square kilometre, which left about 2,600.

It also ended the habit of building the map on every release. The input is gigabytes, so the map is now built once and stored.

## 19 December: west to the sea

Keila, the cliffs at Türisalu, Paldiski, and the rally park at Laitse. The area more than doubled in one day, to 1,229 km².

The obvious way was to build the whole map again with a bigger outline. We did not. Two weeks of hand corrections hung on the old streets, and a fresh build would have moved those streets under them. The west was built separately and laid beside the old map. The old tiles stayed identical, byte for byte. Along the seam between the two, no step was higher than 22 cm.

![The waterfall at Keila-Joa.](falls)

It was not free of mistakes. The west arrived with 930 zebra crossings that do not exist. On April's aerial photos, the shadows of pine trunks across a road look exactly like one. They were gone the next day, and new areas are checked for that before release.

## 20 and 23 December: two corners

Vasalemma, because it has a rallycross track between two quarry lakes, and Suurupi on the coast. 1,296 km² in all.

![Pakri cape, the north-western end of the map.](pakri)

## What comes next

The next step is the rest of the county. It waits for one thing: the frame rate has to hold on the weakest device first.
