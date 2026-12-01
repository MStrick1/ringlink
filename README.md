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
