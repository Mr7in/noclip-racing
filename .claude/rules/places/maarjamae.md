---
paths:
  - "src/maarjamae.js"
  - "src/maarjamae-data.json"
  - "scripts/maarjamae/**"
---

# Maarjamäe memorial

## The stands, the wedge and the walls from the lidar (Kaardipatrull mxn9ttet, 17 Dec 2026)
- Mark mxn9ttet (player Inimiminapp, 4020,-2145, "hüpe, hangub", sev 3): the memorial on Pirita tee is a sunken plaza (11.2 m)
  between two stepped concrete stands (the north-east one rises to ~16 m with a ~2..3 m back wall, the south-west one to ~15 m),
  a grass wedge with a ~10 m wall at the plaza's north-east corner, the long white wall east from it, and retaining walls down to
  Pirita tee's verge (5..7 m). The 5 m terrain smoothed over ~15 m had all of it as low round grass hills (the player's picture
  showed slanted blocks of the far city there on 14 Dec; later runs saw only paving and grass).
- `python3 scripts/maarjamae/build.py <folder>` (DSM sheets 591545 / 591546 and the 10 cm orthophotos of the same sheets) ->
  src/maarjamae-data.json: a 0.5 m grid (heights bilinear from the 1 m lidar, dm; class 1 ground, 2 concrete from the photo's
  grey). A cell is ours where the lidar is 0.6 m+ off the raw terrain (public/city/h_*.bin) or concrete, grown by 3 m; not the
  plaza (flood within 0.35 m of 11.2, the game had it right), not the trees north and north-east (hand hull), the obelisk's spike
  levelled (its map block stays), nothing under 6.5 m (Pirita tee's verge).
- src/maarjamae.js (built within 650 m, like the ski jump): hooks world.ground (lidar smoothed over 1 m, 2 m on the stands, cells
  1.5 m+ apart not mixed: walls), surface (2 on concrete), closest / raycast (BVH of every face over 0.7 m: the walls are solid).
  The world's ground is masked under every 1 m cell wholly ours; base map pieces there are not drawn (roads.own), no trees or
  street furniture (placeClear). Drawn: ground cells with the world's ground material per chunk, the stands as one smooth sheet
  with a step texture whose v is height / 0.42 (the rows follow the contours), faces where cells part (2 m+ round a corner) in
  light concrete; over the 3 m next to our edge the heights blend into the world's ground and the edge corners sit on the 5 m
  ground mesh (visGround at its nodes), so no seam shows.
- Checked: the mark's camera before / after (both stands with their rows as on the player's picture and the 2023 photo), views
  from the plaza, the wedge, the back of the north-east stand and from above; W.ground over the whole box (no NaN, steps over
  0.9 m only at walls, which are solid), npm test, vite build.
- Known: the outer walls' tops are a 0.5 m saw tooth along the diagonal; the stands' back faces mix grass and concrete cells
  where the photo's class is smeared; the black band across the plaza's north end is a map object that was there before.

## The seaward edge (23 Dec 2026; Martin: "platvorm on kalda poolt katki")
- `EDGE` / `onEdge`: along this line (radius 2.6 m) the terrain's ragged faces are not drawn, the platform's own wall is. The platform's continuation over Pirita tee is the baked landmark marjaplatvorm (scripts/landmarks/town2.py).
