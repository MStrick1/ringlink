# RingLink

Professional wrestling's degrees-of-separation game. Connect opponents using documented matches. Battle royals and Rumbles never count; teammates alone do not count.

## Local development

Node.js 22 or later. No external dependencies or secrets.
```sh
npm test
npm run build
npm start
```
The frontend is in dist/index.html (open in a browser). The API runs at http://localhost:3000. To connect the frontend to the local API, build with RINGLINK_API_BASE=http://localhost:3000. On the page click **Load server archive**. The bundled starter archive remains available if the server is offline. Browser-only imports do not change the server.

## Deploy Render first

In Render choose New > Blueprint, select this repo, and apply render.yaml. Alternatively create a Node web service from main: build command npm test, start command npm start, health check /health. The blueprint requests the free plan. Copy the actual HTTPS service URL.

## Deploy Netlify

Import the same GitHub repo, branch main. Leave base directory at repository root. netlify.toml sets build command npm run build and publish directory dist. Set environment variable RINGLINK_API_BASE to your actual Render HTTPS URL (no /api suffix), then deploy or redeploy. The frontend runs without it, but will only use its bundled starter archive. Use the Load server archive button to load the backend archive; Render free instances can take time to wake up.

## API

GET /health, /api/stats, /api/archive, /api/wrestlers?q=sting, /api/path?from=Nick%20Wayne&to=Ric%20Flair, /api/edge?from=Jimmy%20Uso&to=Jey%20Uso. Public read-only endpoints, no accounts or writes. Both browser and server use engine.js. Current UI downloads the archive and computes paths/challenges locally; the server also exposes graph endpoints for future larger-scale use.

## Match data

34 starter match records, 52 wrestlers. This is not a complete history; results are relative to the archive. The starter source links are carried over from the prototype and have not been independently re-audited. Each record has id, event, date, promotion, kind, url, sides (array of arrays of canonical wrestler names). Aliases map canonical names to alternate ring names. Never infer sides from flat participants. Ambiguous gauntlets are excluded unless represented as separately documented bouts. Source URLs are not verified by the engine. Misclassified records can introduce incorrect links. Set ARCHIVE_FILE on the backend to a valid local JSON archive if needed.

Future expansion: investigate Ringside Analytics and underlying data reuse terms, preserve explicit opponent sides, add scalable server-backed search, daily challenges and shareable results.

## Historical archive v0.3

The pinned April 26, 2026 Ringside Analytics manifest reports 482,166 match rows, 731,133 participant rows and 12,814 wrestlers. Actual accepted counts are unknown until import. Source: https://huggingface.co/datasets/datamatters24/ringside-analytics . The dataset advertises CC0 but identifies underlying Cagematch use as non-commercial and notes separate source terms. Verify public reuse permissions before enabling a public deployment. No bulk data is committed.

After verifying permissions, set Netlify build environment variable RINGLINK_IMPORT_RINGSIDE=1 and redeploy. The build downloads six pinned CSV tables, filters ambiguous matches, and embeds the compact evidence archive. It fails rather than silently falling back to the starter if the import fails. Render can use the same variable; build command npm test && npm run prepare:archive. Both need Python 3. For local evaluation run python3 scripts/import_ringside.py --download or supply authorized CSVs using --csv-dir /path/to/tables. Build a pre-generated archive with ARCHIVE_FILE=generated/archive.json npm run build, or serve it with ARCHIVE_FILE=generated/archive.json npm start.

The importer uses explicit upstream wrestler identities and teams; only two-person singles with both team numbers missing get inferred sides. Battle royals, entry-order matches, ambiguous gauntlets, missing metadata, unknown formats and uncertain team groupings are excluded. It retains a full documented match whenever it adds a previously unknown opponent pair, preserving connectivity with fewer redundant records. Event source links are used when available, otherwise the dataset link and original row ID. The import report counts accepted matches, rejected records, unique opponent pairs and connected wrestlers. The import replaces the starter, rather than guessing cross-source identity merges. The browser still builds the graph locally; mobile performance and full import have not yet been tested. Limited independent coverage; additional sources needed. Tests: npm run test:import and npm test.
