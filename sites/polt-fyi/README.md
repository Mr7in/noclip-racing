# polt.fyi

Polt's "recruitment" page: an easter egg for the fictional courier firm in Tallinn Racing. Every button leads to
https://tallinn.racing/?polt=1 (Sõida opens on Polt's page). The footer says Polt is made up (Martin, 14 Dec 2026).

- `index.html`: the page (ET by default, EN for an English browser or `?lang=en`, switch in the footer). No form, no tracking.
- `worker.js`: the Worker `polt-fyi` serving it from a gzipped copy of index.html (custom domains polt.fyi and www.polt.fyi,
  zone polt.fyi). Not deployed by Workers Builds: after changing index.html, rebuild the base64 (`gzip -9c index.html | base64 -w0`),
  put it in worker.js and upload the script (Cloudflare API `PUT /accounts/{id}/workers/scripts/polt-fyi`, or `wrangler deploy worker.js --name polt-fyi`).
