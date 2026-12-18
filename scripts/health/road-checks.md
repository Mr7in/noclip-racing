## Road and bridge checks

Run from the root with the packed map (node scripts/fetch-city.mjs) and npm ci.
The game tests run with npm test. The paint checker uses only Node and the repository's paint files.

- node scripts/paint/paint-audit.mjs --check > paint-review.json fails on repeated ordered quads within a chunk. Other polygons overlapping by half the smaller area are review cases. Keep intentional markings and check the photo before changing a pair.
- python3 scripts/sweep/bridge-check.py follows connected pieces in either direction and reads centred terrain in metres. Its span and grade flags need review.
- Start Vite on port 5173. Install numpy, scipy, pillow, playwright and Chrome (CHROME overrides the executable). Run python3 scripts/health/approaches.py to measure the Pirita path, yard, underpasses and ramps. The report columns are x, z, smoothed base, shaped surface, ground contact, ground road, deck and tunnel.
- python3 scripts/health/lanes.py "5200,-3335" "4269,1414" samples lane centres and wheel tracks. The old steps.json remains a historical record. New results go to lanes.json or STEPS_OUT. Each item has x, z, height jump, way ID, offset, hit count, road class and level. Recheck a specific square after geometry changes.
- Map regression compares four LiDAR boxes to the pre-change survey and runs an extra rotating lane sweep on the default branch nightly at 01:35 UTC. Its 21 subsets spread work over three weeks. Incomplete squares need a retry. The workflow retains review artifacts for seven days and writes no map changes.

### Survey provenance

Pirita uses the two north bank path reference points in scripts/health/latest/verdicts.json (5215_-3319). The correction caps the low corridor where it is clear of road cells. The bridge and road heights stay independent.

src/ulemiste-yard.json holds [x,z,height,old minus new] samples for the two continuous service road sections. The source is scripts/levels/junction-rows.py with SET='[38717,38718,38720,34107]' C=4269,1425 R=800,860 DECKWAY='[]' MEDIAN=4 and the 1 m DSM sheets 587545 and 587546. Retain the two long ways between x 3780 and 4545, sorted by x. Apply a smoothstep over x 3790 to 3880 on the west. On the east, taper the northern road’s 1.29 m lift to zero from x 4476 to 4500. Stop the southern correction at the first zero after 4471. Keep the unmodified elevations east of the tile edge. Check for gaps before regenerating. The western and eastern junctions outside this interval need separate validation.

### Results live in D1 (19 Dec 2026)

Run node scripts/health/store.mjs pull before any detector and node scripts/health/store.mjs push after it. The files in scripts/health/latest are a working copy and are no longer committed. node scripts/health/score.mjs prints the headline (jumps per 100 km of rolled lane in the city) and --gate compares against numbers taken before a change. See .claude/rules/map-build.md, "Map health, framework 2".
