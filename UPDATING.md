# Updating an app

Fleet rule: **edit in the category repo first; repo `main` always equals live.**

Typography rule (fleet-wide): **uppercase is for labels, never for a sentence.** All-caps is only for a word or two that reads as a mark (a badge, a brand, a silkscreen part name, an axis or diagram label, a one- or two-word control). Never for a question, an instruction, a caption, a step title or a lesson title, whether the caps come from `text-transform`, a literal all-caps string, or `.toUpperCase()` on authored text. Fix the mechanism, not the wording. Full text and the measured example: `science-concepts/KIDS-APP-STANDARDS.md` § Typography.

Cue rule (fleet-wide): **the cue's wait scales with the sentence, and the copy recedes to .70 while the ring is up.** Never a flat dwell; never below .70, which is where body text still clears AA in both themes; never hide the sentence. A cue that marks an answer belongs on the question phase; a cue that marks a tap target keeps its place and gets the wait plus the fade. Old pattern to grep: `CUE_DWELL`, `+ CUE_DWELL`, `performance.now() + (RM2 ? 900 : 1500)`. Full text: `science-concepts/KIDS-APP-STANDARDS.md` § Cue timing and the question sentence.


1. Edit files in the app's folder here. Commit and push.
2. Deploy the folder to the app's existing host project (binding table below). Never create a new project or change the URL.
3. Run `scripts/verify-live.sh`. Every file must match live. If live was edited directly (drift), re-sync the folder from live first, then apply your change.

## Deploy binding table

| App | Host | Project | Deploy method |
|---|---|---|---|
| hanging-satellite | Cloudflare Pages | hanging-satellite | direct upload (`wrangler pages deploy <folder>`) |
| jet-engine | Cloudflare Pages | jet-engine (domain jet-engine-2n4) | direct upload |
| diesel-engine-playground | Cloudflare Pages | diesel-engine-playground | direct upload |
| tides-playground | Cloudflare Pages | tides-playground | direct upload |
| sky-clocks | Cloudflare Pages | sky-clocks | direct upload |
| leaf-photosynthesis | Cloudflare Pages | leaf-photosynthesis | direct upload |
| seasons-playground | Cloudflare Pages | seasons-playground | direct upload |
| moonphases | Cloudflare Pages | moonphases (domain moonphases-226) | direct upload |
| watercycle | Cloudflare Pages | watercycle (domain watercycle-435) | direct upload |
| who-eats-whom | Cloudflare Pages | who-eats-whom | direct upload |
| magnets-compass | Cloudflare Pages | magnets-compass | direct upload |
| rainbow-light | Cloudflare Pages | rainbow-light | direct upload |
| gears-teeth | Vercel | gears-teeth | see note |
| float-or-sink | Vercel | float-or-sink | see note |
| push-pull-stop | Vercel | push-pull-stop | see note |
| round-path | Vercel | round-path | see note |
| slippery-slopes | Vercel | slippery-slopes | see note |
| strong-shape | Vercel | strong-shape | see note |
| hot-mountain | Vercel | hot-mountain | see note |
| little-pump | Vercel | little-pump | see note |
| littlediesel | Vercel | littlediesel | see note |
| day-night-globe-lab | Netlify | day-night-globe-lab | dashboard/API upload of folder |
| hot-and-cold-lab | Netlify | hot-and-cold-lab | dashboard/API upload of folder |
| levers-and-pulleys-lab | Netlify | levers-and-pulleys-lab | dashboard/API upload of folder |

Note (Vercel): all nine Vercel playgrounds are git-connected to their legacy per-app repos (verified on each project's settings/git page, 2026-11-28; littlediesel connects to repo "LittleDiesel"). To update: sync the folder's files into that bound repo and push; Vercel rebuilds.

Folders mirror the deployed web file set only. Repo-only files in legacy repos (tests, docs, QA evidence, LIVE-BASE.json) are intentionally not mirrored; they are not served.


Deploy note (2026-12-11, Netlify): **a zip whose only entry is index.html collapses to "/" and serves as text/plain.**
The deploy lists one file at path "/", the root returns 200 with `content-type: text/plain`, and `/index.html` is 404, so a browser prints the program instead of rendering the page. The bytes are correct and the `<title>` string is present, so a byte check and a title check both pass on a page that does not exist.
Two working shapes: include any second file in the zip (a `_headers` file is the cheapest), or ship `_headers` with `/* Content-Type: text/html; charset=utf-8`. Both make Netlify store the document as `/index.html` and serve it as `text/html`.
A deploy is not verified until a browser has painted it at the size a child holds. A 200 on the root, matching bytes and a title string in the file are none of them a page.
