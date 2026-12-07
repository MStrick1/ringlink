# RingLink v0.5.0 release checklist

Development only. Do not merge to main until the release owner has reviewed the checks below.

## Automated checks
- [ ] Run `npm test` and `npm run test:import`.
- [ ] Inspect Netlify development build logs for "RingLink daily challenge audit". Confirm the intended full historical archive (not starter data), 156/156 playable, and a valid shortest-path distribution.
- [ ] For the final release build, set `RINGLINK_REQUIRE_DAILY_COVERAGE=1` in the appropriate Netlify build environment. The build refuses to publish if any scheduled matchup is unavailable. Do not reorder the existing schedule to resolve failures; investigate aliases or data coverage first.
- [ ] Confirm build v0.5.0 and changelog render; no archive format or cache key changes unless data actually changes.

## Live browser checks (development URL)
- [ ] Cold load and reload on mobile and desktop; archive cache works, finder is usable, no unintended random generation on initial load.
- [ ] Narrow viewport (320–430px): tabs, long wrestler names, keyboard/autocomplete, profile dialogs, history and game controls fit without horizontal scrolling.
- [ ] Finder: manually search, random pair hides route until reveal, profile button opens the right wrestler; swap and share links work.
- [ ] Daily: test today and a past date; solve, use hint/undo, reload, switch modes, reopen a completed result. Verify no duplicate statistics and correct UTC rollover.
- [ ] Random: all tiers/minimum settings, retry on search miss, failed game shows shortest solution without changing its loss, reveal vs. solve distinct, saved preferences.
- [ ] Shared links open the intended matchup/date/profile on a fresh browser; clipboard fallback works.
- [ ] Explorer: search aliases, navigate opponents and back, reopen without stale profile, view source links, use anchored challenge and finder prefill.
- [ ] Netlify Forms: submit a clearly labeled test report and verify receipt in dashboard; verify footer attribution and changelog.
- [ ] Review upstream dataset terms and permissions for the intended public use. Attribution alone does not establish reuse rights.

## Release
- [ ] Resolve all blockers or explicitly accept documented limitations.
- [ ] Merge release PR from development to main once approved, then verify production version, historical archive, sharing and forms. Avoid separate production deploys for each feature.

The initial schedule has 156 unique pairs and repeats thereafter. It is intentionally immutable across archive corrections. Full historical coverage and live browser results must be verified from the actual deployment; starter fixtures do not establish production readiness.

## Opponent coverage blocker
- [ ] Review the source-to-import and final graph wrestler coverage logs from the historical build. Investigate Nick and Matt Jackson, FTR, and the Usos for identity fragmentation, incomplete participant groups, rejected match formats and any discrepancy between qualifying and final graph opponents. Do not treat co-participation as opposition or publish an unsupported coverage claim.

- [ ] Compare the outcome-recovery build's raw label histogram, recovered match/new pair totals, Nick/Matt opponent lists and rejection examples against the prior audit. Spot-check recovered tag bouts against original results; do not release if they create teammate or excluded-format connections. If outcome labels are absent or unreliable, investigate a source with explicit sides instead.

- [ ] Review `RingLink composite wrestler cleanup` and `compositeQualifiedMatches`/`compositeNewPairs` in the historical build. Check that Nick Jackson search contains no comma-separated teams, that individual members inherit opposing-side evidence, and that unresolved lists do not enter the graph. Review quarantined names for legitimate punctuation or missing aliases.
