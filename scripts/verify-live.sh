#!/bin/bash
# verify-live.sh - prove repo folders byte-match the live apps.
# For every file in every app folder, fetch the same path from the app's live
# URL and compare sha256. Any mismatch or fetch failure is reported.
set -u
cd "$(dirname "$0")/.."
fail=0; total=0
check() { # folder base-url
  local d="$1" base="${2%/}"
  find "$d" -type f | while read -r f; do
    rel="${f#$d/}"
    lh=$(curl -sfSL --max-time 30 "$base/$rel" | sha256sum | cut -d' ' -f1) || lh=""
    rh=$(sha256sum "$f" | cut -d' ' -f1)
    if [ -z "$lh" ]; then echo "LIVE-FETCH-FAIL $f"; exit 3; fi
    if [ "$lh" != "$rh" ]; then echo "MISMATCH $f"; exit 4; fi
  done || fail=1
}
check day-night-globe-lab https://day-night-globe-lab.netlify.app
check diesel-engine-playground https://diesel-engine-playground.pages.dev
check float-or-sink https://float-or-sink.vercel.app
check gears-teeth https://gears-teeth.vercel.app
check hanging-satellite https://hanging-satellite.pages.dev
check hot-and-cold-lab https://hot-and-cold-lab.netlify.app
check hot-mountain https://hot-mountain.vercel.app
check jet-engine https://jet-engine-2n4.pages.dev
check leaf-photosynthesis https://leaf-photosynthesis.pages.dev
check levers-and-pulleys-lab https://levers-and-pulleys-lab.netlify.app
check little-pump https://little-pump.vercel.app
check littlediesel https://littlediesel.vercel.app
check magnets-compass https://magnets-compass.pages.dev
check moonphases https://moonphases-226.pages.dev
check push-pull-stop https://push-pull-stop.vercel.app
check rainbow-light https://rainbow-light.pages.dev
check round-path https://round-path.vercel.app
check seasons-playground https://seasons-playground.pages.dev
check sky-clocks https://sky-clocks.pages.dev
check slippery-slopes https://slippery-slopes.vercel.app
check strong-shape https://strong-shape.vercel.app
check tides-playground https://tides-playground.pages.dev
check watercycle https://watercycle-435.pages.dev
n=$(find . -type f -not -path './.git/*' -not -path './scripts/*' -not -name '*.md' | wc -l)
echo "checked folders; $n files in repo (incl. this table's apps)"
[ "$fail" = 0 ] && echo "ALL FILES MATCH LIVE" || echo "FAILURES PRESENT"
