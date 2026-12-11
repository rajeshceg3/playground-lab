# Updating an app

Fleet rule: **edit in the category repo first; repo `main` always equals live.**

Typography rule (fleet-wide): **uppercase is for labels, never for a sentence.** All-caps is only for a word or two that reads as a mark (a badge, a brand, a silkscreen part name, an axis or diagram label, a one- or two-word control). Never for a question, an instruction, a caption, a step title or a lesson title, whether the caps come from `text-transform`, a literal all-caps string, or `.toUpperCase()` on authored text. Fix the mechanism, not the wording. Full text and the measured example: `science-concepts/KIDS-APP-STANDARDS.md` § Typography.

Cue rule (fleet-wide): **the cue's wait comes from the sentence, and the floor belongs to the pattern.** Dwell-only apps use `clamp(1000 + 38.5 * length, 2200, 4600)` ms from the moment the sentence lands; idle-escalation apps use `max(3500, computed)`, with the glow at the floor, the ring 5.5 s later and an immediate ring on a wrong tap. Reduced motion gets a still version, never nothing; no cue over an answered step; never hide the sentence. Read the console as well as the pixels, because a cue that never arrived and one that has not arrived yet are the same screenshot. Before a scan calls something absent it names the forms it searched for, and any instrument states the state it left the app in. Full text and the per-app verification list: `science-concepts/KIDS-APP-STANDARDS.md` § The cue standard.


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
Restoring a Netlify app from its folder needs its `_headers` recreated as a deploy step: `_headers` is an artifact of the host, not of the app, so it does not belong in the folder and a folder that carried it would no longer equal the served bytes.

Deploy note (2026-12-11, Cloudflare Pages): **a 200 is not a file.**
The host answers any path it does not have with the document, so a missing module returns 200 with the app's own HTML in it, and a byte count is the only thing that distinguishes a served file from a served fallback.
What that cost: a repo file copied from a 200 was `index.html`, 3,061 bytes, sitting at the path `vendor/three.module.js` was imported from. Deploying that folder would have shipped a blank page to a child, and every check we own would have called it green - the bytes matched the live site, because live was serving the fallback too.

Three variants of one failure, all met on the same day: a fetch that succeeds is not a file; a frame that is identical is not a fault; a scan that returns clean is not a pass.

