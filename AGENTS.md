# RingLink contributor instructions

## Required for every pull request

- Update `changelog.json` in the same PR, with at least one concise, accurate, user-readable description of the actual change. This applies to features, fixes, data corrections, maintenance, documentation and tooling.
- Put the description under the upcoming release version while changes are batched on `development`. Use the existing change types (Added, Improved, Fixed, Changed, Removed). Do not invent release dates or claim a development change has already shipped.
- For a new release version, keep the newest changelog entry and `package.json` version identical. Do not bump the release version merely because another PR is opened.
- If a PR changes scope during review, update its changelog description accordingly. A release PR may carry forward the accumulated descriptions already included in its diff.
- Before opening a PR, verify the changelog is included in the diff, the description accurately reflects the change, and version validation passes. Mention any test limitations in the PR body.
- Target `development` for incremental changes; reserve `main` for deliberate production releases.
