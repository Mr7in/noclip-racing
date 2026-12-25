---
paths:
  - "src/vr.js"
---

# VR: the trial behind ?vr (26 Dec 2026)

Martin has a Quest 3 and asked for VR. First a hidden trial: https://tallinn.racing/?vr, one car (the Volvo, `touring`), free roam, the driver's seat, no HUD.
**The gate:** he drives 5 minutes over Link and 5 in the headset alone. Smooth and no nausea over Link: a real mode. The headset alone cannot hold 72: VR stays for
computers. Nothing in the menu links to it. Project doc: `claude/vr-proov.md`.

## How it works
- WebXR through three.js' WebGLRenderer. `VR_ASK` / `QUEST` in main.js (by the pacer) set it up before the renderer is made; src/vr.js is loaded only with the flag.
- The flag puts every level on the **light path** (`lite`: straight to the target, the materials' own ACES): the look pass is a screen's, and the programs are then
  the ones the headset's target asks for (three.js keys them by colour space and tone curve), so entering VR links next to nothing. MSAA from the context.
- Levels: Kerge in the headset alone, Kõrge from a computer; `?vr=0..4` by hand, `?vrscale=0.4..1.5` the target's size (0.8 on a Quest, 1 on a computer). No governor.
- The session's clock calls `vr.tick` -> `loop` with `VR_NOW`; the window's own loop does nothing meanwhile (on a Quest it stands still, over Link it may run on).
- `renderer.xr.enabled` is true **only inside `vr.draw`**: with it on, three.js swaps the headset's cameras into every render, the reflection cube's and the tree cards' too.
- **Layer 2 is the right eye in three.js** and the sky lives on it: with the flag the sky is on layer 0 as well. Never give a thing layer 1 or 2 alone.
- The seat (`rig`) rides on the shell; the head is the player's alone: no turning into the corner, no fov change, no shake. RB / C, a trigger or the headset's own
  recentring looks straight ahead again. A frame in which the game drew nothing (pause, map) is drawn from the same seat; a trip loading is black; the menu ends the session.
- No pad: the headset's controllers stand in as one (triggers = pedals, left stick = steering, A = the pad's A ...).
- Nothing is stored: car, camera and level are the player's own again without the flag.

## Numbers
Event `vr` every 20 s and at the end: a = `run|end quest|pc`, b = `t<level> hz<rate> js<median>/<p95> g<GPU> p99 max c<draw calls>`, n = FPS, v = % of frames later than 1.5 slots,
blob10 = the target's size and scale. The same line stands on the page after leaving VR.

## Checked, and not
- Checked with Meta's emulator (npm `iwer`, `forceInstall`, stereo) on a software renderer: both eyes, sky in both, turning, recentring, driving, pause, leaving.
- **Not checked: a real headset, any frame rate, the layers path (XRProjectionLayer) that the Quest's browser takes, its controllers, how the stomach takes it.**
