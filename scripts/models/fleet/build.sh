#!/bin/sh
# The parked trolleys, Elron trains and Lux Express coaches (src/fleet.js) -> public/models/fleet.glb. Raw files (CC BY, see CREDITS.md) in the folder $1: trollino12.glb, rabe523.glb, irizar-i6.glb.
# prep.py keeps what shows from outside, simplify.mjs thins it, kinds.py bakes a texture atlas off the real model and paints the Tallinn livery on it, pack.mjs writes the file.
set -e; cd "$(dirname "$0")"; T=/tmp/f; gcc -O3 -march=native -shared -fPIC -o rast.so rast.c -lm; python3 prep.py $T "$1"
for f in trollino12 rabe523 irizar-i6; do node simplify.mjs $T/$f.f32 0.004 7000 2400 1200; done
python3 kinds.py; python3 -c "
from PIL import Image
for n in ('trolley','lux','elron_cab','elron_mid'):
    Image.open(f'$T/{n}.png').save(f'$T/{n}.webp',quality=86)"
node pack.mjs $T ../../../public/models/fleet.glb
