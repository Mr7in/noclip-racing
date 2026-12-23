---
paths:
  - "src/trollipark.js"
  - "src/trollipark-course.js"
  - "scripts/trollipark/**"
  - "scripts/landmarks/trollipark.json"
---

# The trolley depot at Paldiski mnt 48 and Trollipargi vigursõit (23 Dec 2026)
- Martin: "ehita välja paldiski mnt 48 trollipark ja lisa sinna tallinna trollid parkima. lisa sinna ka gymkhana rada". The halls are the map's blocks; the trolleys are the baked landmark `trollid`, solid.
- `Trollipark` extends `Bussipark`: src/bussipark.js keeps what is the bus depot's own behind getters and methods (`D`, `C`, `path`, `busList`, `corners`, `inWash`, `buildYard`, `words`); a third yard = another subclass.
- Course frame `f( a, b )` square to the halls. 455 m: slalom between the halls, round the verge, over three trolleys (lip 3.3 m), round a post, back beside the big hall to the stop box.
- After any change to the line: `node scripts/trollipark/places.mjs` (drops a trolley within 6.5 m of the line), `python3 build.py trollid` in scripts/landmarks, `python3 scripts/trollipark/drive.py` (43.6 s, no cone, wheels 4.7 m up over 3.7 m trolleys).
