# RingLink

Professional wrestling's degrees-of-separation game. Connect opponents using documented matches. Battle royals and Rumbles never count; teammates alone do not count.

## Local development

Node.js 22 or later. No external dependencies or secrets.
```sh
npm test
npm run build
npm start
```
Serve the frontend over HTTP (for example python3 -m http.server 8080 --directory dist), then open http://localhost:8080. The API runs at http://localhost:3000. To connect the frontend to the local API, build with RINGLINK_API_BASE=http://localhost:3000. On the page click **Load server archive**. The bundled starter archive remains available if the server is offline. Browser-only imports do not change the server.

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

After verifying permissions, set Netlify build environment variable RINGLINK_IMPORT_RINGSIDE=1 and redeploy. The build downloads six pinned CSV tables, filters ambiguous matches, and emits a versioned evidence archive separate from the homepage. It fails rather than silently falling back to the starter if the import fails. Render can use the same variable; build command npm test && npm run prepare:archive. Both need Python 3. For local evaluation run python3 scripts/import_ringside.py --download or supply authorized CSVs using --csv-dir /path/to/tables. Build a pre-generated archive with ARCHIVE_FILE=generated/archive.json npm run build, or serve it with ARCHIVE_FILE=generated/archive.json npm start.

The importer uses explicit upstream wrestler identities and teams; only two-person singles with both team numbers missing get inferred sides. Battle royals, entry-order matches, ambiguous gauntlets, missing metadata, unknown formats and uncertain team groupings are excluded. It retains a full documented match whenever it adds a previously unknown opponent pair, preserving connectivity with fewer redundant records. Event source links are used when available, otherwise the dataset link and original row ID. The import report counts accepted matches, rejected records, unique opponent pairs and connected wrestlers. The import replaces the starter, rather than guessing cross-source identity merges. The browser still builds the graph locally; mobile performance and full import have not yet been tested. Limited independent coverage; additional sources needed. Tests: npm run test:import and npm test.

## Netlify bandwidth optimization (v0.4)

Keep RINGLINK_IMPORT_RINGSIDE=1 on Netlify, assuming permission to use the archive. No new variables, functions, subscriptions or Render service needed. Leave RINGLINK_API_BASE unset for static-only use. Merge and deploy normally. The build emits a content-addressed gzip archive (.bin) and compact JSON fallback in dist/archive/. Only one is downloaded per browser. The build log prints exact compressed bytes, original JSON and gzip sizes, homepage size and archive hash. Numeric dictionary IDs are lossless; all match records, sides, aliases and metadata survive round-trip validation. Cache-Control is one year immutable; Cache Storage persists the compressed archive across visits where supported. The page only loads a new archive when its content hash changes, or the cache has been cleared/evicted. Caching is best effort and no service worker is required. Searches and guesses remain entirely local. If loading fails the page displays a retry option instead of silently falling back to the starter. The optional existing Render button still works if configured. Older browsers without gzip DecompressionStream use compact JSON; Netlify can apply its normal transfer compression. No full archive is embedded in index.html. The first download still consumes bandwidth, and production deploys and requests still count toward plan limits.

## Match references

Match cards preserve known original links (including Cagematch event or match pages). Generic Ringside dataset URLs are replaced in the UI with match-specific and event-specific Google searches using participants, promotion, event and date. Search results are not verified direct match pages. No external API or archive changes. The pinned archive remains the underlying data provenance. Direct match IDs not supplied by the dataset are never guessed.

## Wrestler identity cleanup

The import now consolidates matching external profile IDs, matching non-placeholder real names plus ring names, the user-reported Kane records (source IDs 4148 and 5244, checked against their names), and championship suffix variants where the base name resolves to one identity. Distinct people with the same ring name remain separate unless stronger evidence exists. Any proposed merge between records appearing in the same match is blocked. Match histories and aliases are consolidated before opponent-pair deduplication. Import log includes merge counts and unresolved name collisions. This is conservative, not a complete identity audit; ambiguous source records require review. This archive change causes a one-time fresh download after deployment.

### Broader duplicate reconciliation

The reviewed canonical groups now include AJ Styles, AJ Lee, AR Fox, Angélico, Britt Baker and Anna Jay (including known decorated names). Other exact normalized-name or explicit source-alias candidates merge only with at least three shared two-person opponents and compatible external identity metadata; co-occurrence still blocks merging. These are conservative heuristics, not independent verification. Unresolved distinct IDs remain selectable. Autocomplete ignores synthetic [Ringside N] suffixes when searching and ranks exact name/alias matches first. All matches and aliases are consolidated before graph generation; a new archive hash causes a one-time download. Check the import report for identityKnownNameMerges, identityHistoryMerges and unresolvedNameCollisions.

## Community database reports

On Netlify, enable **Forms → Enable form detection** before deploying this update. The static form is named `database-report` and uses an AJAX URL-encoded POST to the current site, with a honeypot and basic client-side validation. No server, account or new environment variable required. Report flags appear beside autocomplete suggestions, wrestlers in chains, and match cards; the footer provides a general reporting entry point. Duplicate reports require two distinct existing entries. Other report types accept a description and optional wrestler name, including a wrestler not in the archive.

Submissions contain the report type, exact wrestler labels, original Ringside IDs when exposed in labels, merge target, details, archive origin/version, deployment hostname, and match context when applicable. Canonical labels without source IDs are not assigned invented IDs. Reports do not alter the database or trigger deployments. Review submissions under Forms → database-report, including spam if a test is missing. Preview/branch form detection and delivery should be verified on the Netlify dashboard before release; depending on site configuration a production deployment may be needed to register the form. No real submission is performed by CI. Export reports as CSV or use form notifications to review; batch approved corrections in a later development PR. Keep production releases batched.

The archive payload is unchanged by this feature; the frontend remains static and local gameplay still requires no server requests.

## Daily challenges and sharing

Daily #001 starts December 3, 2026 UTC. The immutable v1 schedule contains 156 distinct unordered recognizable-wrestler matchups verified against the starter graph. It cycles after that many days. Keep the schedule order fixed; introduce a separately versioned schedule before the first cycle ends if desired. Historical archive coverage or identity labels can differ: resolve through existing aliases and curated alternatives, validate a route within six moves, and explicitly mark unavailable rather than silently change the matchup. Full historical coverage has not been audited. Daily and shared challenges require the bundled archive; random games can use custom imports. Daily progress, outcome and hint count are saved locally per version and UTC day; restored chains are validated. If an archive correction invalidates a saved chain, that attempt cannot be restored. Finished attempts are not reset by switching modes or refreshing unless browser storage is cleared. This is casual local play, not cheat-proof.

Sharing uses the current site's origin; development links remain on development. Daily links contain their date; custom links contain two endpoints, never a solution. Result text includes matchup, outcome, moves, archive best, hints and link, without intermediate wrestlers. Clipboard fallback displays selectable text. No server, scheduled deployment, archive format change or new environment variables.

### Chain result motif

The result preview and copied text use one symbol per accepted connection (🔗 for a connection, 💡 for a hint-exposed directed connection). A separate terminal symbol denotes the outcome: 🏆 optimal solve with no hint requests, 🏁 other successful solve, ❌ six moves without solving, 🏳️ solution revealed. Incorrect guesses never consume connections; undo removes the move but not the knowledge from hints. Choosing a different connection after a hint does not mark that move assisted, but the hint count still reflects each successful hint request. Re-adding a previously hinted directed connection is assisted. Daily saves persist this history. Legacy saves with hints but no location history display ❔ for unclassified moves instead of inventing assistance markers; their outcomes and totals are retained. No archive or schedule changes.

### Personal records and daily history

The game includes Your record (Daily and Random tabs) and Daily archive (14 dates per page, newest first, through the initial schedule epoch). Daily statistics read existing per-date v1 local saves, counting one completed result per date without a migration or duplicate tally. Completed means solved, failed at six moves, or solution revealed; unfinished and abandoned games are excluded. Perfect means shortest path with zero hints. Average and distribution count successful routes only. Daily streaks count consecutive solved challenge dates, including retroactive catch-up wins; yesterday's streak remains current while today's challenge is unplayed or unfinished, but a completed failure/reveal breaks it. Random completions from this update onward are recorded once per game ID, only on the bundled archive. Shared custom challenges and alternate archives are excluded. Previous random results were never stored. Local browser storage is not synced across devices or deployment origins. No graph queries are needed to calculate statistics. Daily archive entries open the original date, resume unfinished attempts, or view finished results. If a completed chain becomes invalid after an archive correction, retain its saved result and prevent replacing it on reopen. No new backend or archive changes.

### Random challenge customization

Random challenge buttons open a settings dialog with four editorial endpoint tiers: Casual (mainstream stars), Wrestling Fan (existing recognizable-name list), Hardcore (selected independent, international and historical specialists), and Anything Goes (entire roster). The curated lists are subjective, not empirical popularity rankings. The minimum shortest path is Any (1), 2+, 3+ or 4+; the maximum remains six. Only endpoints are restricted; guesses still use the entire graph. A randomized search tests up to 24 distinct starting wrestlers, so a miss is not proof of impossibility; it offers a retry or adjusted settings without silently relaxing requirements or discarding the current game. Successful settings persist in local browser storage, defaulting to Fan / 2+. Daily matchups, shared links, game records, and archive files remain unchanged. No server or new deployment configuration.

### Website changelog and versioning

The footer includes a collapsed, accessible changelog with the current build version. Entries in `changelog.json` are rendered into the static HTML at build time by `release-notes.js`, including a development-preview label on Netlify branch/deploy previews. No extra archive requests or backend. Historical notes group the verified 0.3 and 0.4 development milestones rather than inventing separate release dates or patch numbers. Version 0.5.0 bundles the daily challenges, reporting, sharing, records and difficulty updates accumulated on development.

For each release, update the version in `package.json` and add the matching newest entry in `changelog.json`. Use major/minor/patch numbers (new features generally bump the minor, small fixes bump the patch). The build and tests reject a mismatch, duplicate/out-of-order versions or empty descriptions. When batching several PRs for one production release, append their notes to that upcoming version rather than inventing a production release per PR. No production release occurs until the development-to-main release PR is merged.

### Wrestler explorer

Use Explore wrestlers in the connection finder or the Profile button beside finder suggestions. Names in finder results and finished game chains open a profile with unique opposing-side opponents, deduplicated retained match records, recorded year span and known aliases. These describe the loaded archive, not a complete career history. Opponents are searchable by name and alias, paginated in groups of 20, with match references loaded into the UI on expansion (10 retained records at a time). The same graph and correction form are used; no new archive or server requests. Profile links use the current site's origin and exact canonical label and are shareable for the bundled archive. A profile can populate the finder or start a random challenge with the selected wrestler fixed as the starting endpoint; the target follows saved tier/minimum settings. Profiles are disabled in the active game view until completion; deliberately switching to the finder still permits research, as before. No claim of cheat-proof gameplay. 

### Release readiness

Every build prints a daily challenge audit for the exact loaded archive. Set `RINGLINK_REQUIRE_DAILY_COVERAGE=1` for a strict coverage gate. See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) before merging development to main. The mobile layout groups gameplay controls, and failed challenges can display the shortest solution without changing recorded losses.

### Simplified release interface

Finder and game use a compact header, understated navigation, and a single prominent primary action. Game options contain record, daily history, sharing, new challenge and reveal controls; completed games hide the guess form and prioritize copying results. Match evidence is collapsed by default, with the promotion, date and retained record count visible; expanding loads ten references at a time with the existing correction links. Rules and archive import are under the footer's How it works & archive information section. Attribution remains visible. No gameplay rules or archive format changes.

### Opponent coverage investigation

Historical imports print `RingLink source-to-import wrestler coverage` for Nick Jackson, Matt Jackson, FTR and the Usos, including separately resolved identities, source match groups, co-participants (not necessarily opponents), explicit cross-team participants before filters, rejection reasons and examples, qualifying opponent names, and retained witness counts. Builds also print `RingLink final graph wrestler coverage` with the actual archive path and graph opponent lists. Compare canonical identities and qualified opponents against final graph counts; the source diagnostic includes excluded and malformed bouts for investigation only. This does not change accepted matches or infer missing sides. To run locally with the pinned tables, use `python3 scripts/import_ringside.py --download --output generated/archive.json` and then `ARCHIVE_FILE=generated/archive.json npm run build`. Review the two log sections before release. Names not found in the source are represented by empty arrays. No extra diagnostic data is added to the browser archive.

### Outcome-backed side recovery

The pinned CSV importer also reads optional participant `result` labels. Explicit team IDs remain authoritative. For wholly missing team IDs, complete balanced win/loss groups can recover ordinary 2-on-2 or 3-on-3 tag bouts and explicitly sized team bouts; a mislabeled four-person singles record with two winners and two losers is classified as tag team. Unknown formats, partial team assignments, draws, ambiguous outcomes, and excluded battle royals/gauntlets remain rejected. Outcome grouping is an evidence-based inference, not verification against original match cards; review examples and totals before production. Recovered matches and newly encountered pairs are logged, as are raw result-label counts and per-wrestler recovery counts. Verified exact alternate names for Nick and Matt Jackson are consolidated with the existing co-occurrence safeguard. The pinned revision is unchanged; the newer Parquet export is not automatically substituted.

### Composite wrestler cleanup

Comma/semicolon/ampersand/plus-separated member lists are removed from identity reconciliation before resolving each member against the canonical individual names and aliases. Conventional individual suffixes such as Jr. and D.M.D. are preserved. Fully resolved lists inherit their original team and outcome; ordinary bouts with exactly two complete, equally sized member-list rows may use those rows as sides. Explicit cross-side conflicts, unresolved members, and excluded or ambiguous formats are rejected, not exposed as synthetic wrestlers. Existing teammate restrictions remain intact. Named teams without a verifiable member list are not guessed. Build logs show resolved/unresolved examples, accepted group matches, and newly encountered pairs. Counts refer to import order, not a measured before/after total. Re-run Python importer tests and the historical daily audit before release.

### Connection rankings (v0.6.0)

The finder has a Connection rankings link. Rankings are computed once per build from the exact validated bundled graph using integer adjacency lists and breadth-first traversal. A separate content-addressed JSON file is fetched only when opened and validated against the archive hash and graph size. Unique opponent counts cover the full roster; average distance and longest shortest path use only the largest connected component, without a six-move cutoff. Equal-size components use stable roster order. Equal integer distance sums or opponent counts share competition ranks (1, 1, 3). Averages display three decimals but rank uses the exact sum. Search preserves global ranks and supports aliases. Custom/server archives cannot display bundled rankings. These are archive statistics, not complete career or popularity rankings. Build logs report time, payload size and leading rows; verify historical performance on the development deploy. No backend or daily schedule changes.

### Wrestling statistics (v0.6.0)

The Wrestling statistics link opens a dashboard; full rankings are expandable. Version 2 of the archive-bound statistics JSON uses exact BFS across every connected component for pair distributions, reachable-pair means, six-degree reach (all distinct unordered pairs as denominator), unreachable counts, and global diameter. Profile statistics use all other wrestlers in their component for the average and the whole roster minus self for reach. Central ranks and percentile compare only the largest connected component; percentile includes ties at or below the ranked wrestler. Brandes shortest-path betweenness is computed in that component, with floating-point path fractions, normalized by the number of unordered pairs excluding the source. Mutual opponents counts distinct shared neighbors; a reusable array avoids a quadratic matrix. Record examples break ties by stable roster order. The browser loads statistics only on opening the dashboard or expanding a profile's Connection statistics. No graph/eligibility or daily schedule changes. Inspect build log timing and payload size for the actual historical archive before release.

The statistics and wrestler explorer dialogs keep their close controls visible while scrolling. Record pairs use an arrow for distance and an ampersand for mutual opponents; each name remains a separate profile link. A shortcut opens the full rankings without scrolling through every record. Unreachable-distance bars are visually distinct.

### Source alias reconciliation

The pinned Ringside `wrestler_aliases.csv` is the portable mirror of `wrestler_aliases.parquet`; no additional dependency or cross-revision join is needed. Exact reciprocal alias claims with unique ring-name ownership, or a unique directional alias supported by the same non-placeholder real name, can merge distinct gimmicks without shared opponents. Existing three-shared-opponent corroboration now includes eligible explicitly assigned and outcome-recovered tag matches involving individual rows. Composite rows remain excluded from identity candidates and this corroboration pass. Conflicting nonblank external profile IDs, real names or birth dates, and any co-participation, block automatic merges. One-way aliases without corroboration and ambiguous reciprocal claims are review candidates. Existing name-history fallback remains conservative but is not proof of identity. The historical build prints `RingLink alias identity audit` with counts, source IDs, names and up to 50 examples per merge/conflict/review category. Compare canonical identity totals and final graph counts with the preceding deployment. Review sampled merges and daily coverage before release; no claim of complete identity resolution. The actual source alias rows are not verified here.

### Reviewed reused ring names

The Butcher is a reviewed contextual override, applied before aliases, composite expansion or edge generation. WCW appearances under this name in 1994–95 map to Brutus Beefcake (Cagematch profile 689), AEW appearances from 2019 map to The Butcher (Andy Williams, profile 21060). Both retain the shared ring name as a searchable alias; it is not a unique identity. The source row's mixed biographical metadata and aliases are not inherited. Other promotions/dates are quarantined, including unresolved composite members, until reviewed. The log `RingLink reviewed contextual identity corrections` gives occurrence counts (not unique matches or net new edges). This is a specific reviewed correction, not a general rule that different eras imply different people. See https://www.cagematch.net/?id=2&nr=689&page=20 and https://www.cagematch.net/?id=2&nr=21060. Verify the historical graph and daily audit after rebuilding.
