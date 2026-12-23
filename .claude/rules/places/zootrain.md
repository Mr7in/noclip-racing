---
paths:
  - "src/zootrain.js"
---

# The zoo's children's train (23 Dec 2026)
- Martin, with a photo: a black steam-type engine, one turquoise wagon, yellow and white awning. "sõidad autoga kõrvale ja saad sõita".
- Runs on the map's own closed loop of track (169 m, points in the file), halts at `STOP`, stands for a car within 15 m. Beside it (11 m, car at rest) #zprompt offers the seat: Enter, D-pad down, a tap. Gas and brake drive it,
  steering turns the view, the horn is the whistle, the same key (or reset) ends the ride. The car waits on its handbrake; one left on the rails is put 3.4 m aside (`aside`).
- roads.js `toy`: that loop has a narrow gauge (0.57 m) instead of the map's tram gauge. scripts/invariants match the ordinary rails' lines word for word: leave those as they are.
- main.js: `zooTick`, `zooAct`, camera and control lines beside the self-service wash's.
- Second pass (Martin, 23 Dec 2026: "teed autojuhtimisega samamoodi, et oleks üks ühele, aga uimane"): the car's own keys and camera drive it. `driven()` in main.js is whom the camera and the speedometer follow
  (the car, or `zooTrain.body`). The pedals ramp in `washRaw` by themselves: the car's `ctl` is held at nought while riding, a ramp that starts from it never gets anywhere. 7 m/s ahead, 2.8 back.
- `zooTrackClear` (3.2 m each side) keeps trees and street furniture off the track.
