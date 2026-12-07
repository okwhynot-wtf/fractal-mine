# Persistent mining release verification

Date: 7 December 2026 (Australia/Sydney). Base release: `9161416`.

## Automated checks

- Full suite: 236 passed, zero failures or skips.
- Production Vite build passed. The existing Three.js viewer chunk-size advisory remains.
- Historic `src/engine`, `src/discovery`, and `public/catalogue.json` have no changes.
- Store checks cover immutable completed results, optimistic revisions, quota rollback, unfinished-owner recovery, Web Lock and lease ownership, legacy rows and backups, gzip bounds/corruption, recovery imports, twenty batches / 1,440 fixture discoveries, and exact real-search export/import/replay/continuation.
- Evaluator checks cover replacement-seed exclusion, retained-seed differences, declaration/order/path invariance, rigid frames, actual Hopf versus unlinked polygons, initial-root links and unknown/capped evidence.
- Search checks cover version/settings validation, full current-checkpoint re-evaluation, exact receipts/replay, duplicate-label independence, distinct near-zero-distance definitions, matched random schedules and benchmark reproduction.

## Browser journey

Tested using the real browser controls against the built application on `127.0.0.1:5175`, with additional reload/interruption checks on the development origin.

- Named a session and ran 72 attempts: 64 accepted finds, 12 recommendations; next seed 104730.
- Reload restored the same visible recipe IDs and next seed.
- Exported compressed JSON backup: 2,282,955 bytes for that 72-attempt session.
- Imported the backup without overwriting the existing session.
- Repeated the recorded batch in a new session: same visible recipe IDs and 64 accepted results.
- A development-origin exported first batch resumed to the same second-batch IDs as the original session.
- Stop retained completed history and recorded the stopped attempt.
- Reload during a running attempt recovered it as interrupted, with inputs retained.
- Opening another tab during a running batch did not interrupt it. That tab could create another session but could not start a competing batch in the active session.
- Existing My finds and favourite counts survived.
- Recipe tab exposed the nearest measured neighbour and major differences.
- Checked session controls at 390 × 844: readable stacked controls, no horizontal overflow; temporary viewport override reset afterwards.
- No production-browser console errors in the tested journey.

## Benchmark

The separately reproducible [comparison](../../public/research/mining-benchmark-v2.md) used ten paired seeds, 72 attempts per treatment and 87 complete held-out probes. Both treatments accepted 659/720 candidates. The paired confidence interval includes zero: this test establishes no coverage advantage for novelty-based parent selection. It does not measure beauty, historical novelty, or new grammar synthesis.

## Limits

Browser storage remains device- and origin-local, with explicit capacity limits and portable backups. Session backups exclude independent My finds notes and heart/dismiss preferences. Replay is same-version reproducibility, not a promise of bitwise equality across future compilers or numerical platforms. Finite linking evidence is not an infinite-limit topology certificate.
