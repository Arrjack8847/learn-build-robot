# V2 Phase 1 implementation checkpoint — Phase 3 regression handoff

Phase 1 source branch: `integration/v2-phase1-foundation` at `6bbda46ac68840362e14b92bc34ac4a77df148a4` before this documentation commit.

Phase 2 provider branch: `integration/v2-phase2-wix-providers` at `e5f4749c74b819fb14df679d00337faa6e2ecda1` when inspected. The common ancestor is `f335c753b341ce7a4d3426bf895641803063edf1`. Recheck both branch heads before consolidation because Phase 2 is proceeding separately.

## Essential build and startup evidence

- `npm ci --ignore-scripts --no-audit --no-fund`: successful, 475 packages installed (Node 24.22.3, npm 11.19.1).
- `npm run assets:webp`: successful; generated all eight real WebP level-selection images.
- `./node_modules/.bin/vite build --mode development`: successful client and server build with the selected tracked public assets; `.output/server/index.mjs` generated. This directly invoked the Vite build, so the repository's broad `prebuild` regression chain was intentionally not run.
- `PORT=36173 HOST=127.0.0.1 node .output/server/index.mjs`: started and listened on loopback. `GET /` returned HTTP 200 (42,140 bytes), `GET /assets/level-artwork/level-1.webp` returned 200 (93,966 bytes), and `GET /home/be-stem-ready-logo.svg` returned 200 (13,242 bytes). `GET /api/v2/auth/sign-in` returned HTTP 404 outside the trusted preview context. Server stopped after the smoke check.
- The local checkout is sparse to avoid downloading the repository's historical PDF inventory. Client/server build, selected static assets and startup were checked; this sparse checkout is not a complete distributable asset bundle. A consolidation build must include the required public assets and existing Wix PDF-link policy.
- Earlier GitHub Actions run [#90](https://github.com/Arrjack8847/learn-build-robot/actions/runs/47020139333) on the Phase 1 source head installed locked dependencies, recorded TypeScript exit 0 and 163 tests: 151 passed, 12 failed, 0 skipped. The 12 failures below were not rerun or hidden for this checkpoint.

## Existing regression failures deferred to Phase 3

The exact failing test titles from run #90 are:

| # | Failing test |
| --- | --- |
| 1 | `tests/v2-admin-canonical.test.mjs` |
| 2 | `tests/v2-admin-expanded-adapter.test.mjs` |
| 4 | `tests/v2-admin-mounted-modules.test.mjs` |
| 59 | consent policy rechecked inside actual SQLite guard; denied consent cannot begin registration |
| 83 | stale version reaches actual account transaction only through original fence; no attempt committed |
| 84 | consent change during hashing aborts actual completion; no student, ledger, assignment or notice |
| 87 | actual payment inbox and atomic completion commit account, enrollment, outbox once; revocation rollback |
| 95 | repeated registration begin returns the same awaiting-payment attempt without creating another account or attempt |
| 112 | six sequential levels persist through native SQLite; completed Level 6 cannot begin another Final Build |
| 115 | trusted learning evidence, assigned mode and certificate policy gates remain fail closed |
| 116 | lost committed quiz response is recovered by read-only receipt after expiry without replay or answer disclosure |
| 118 | missing or inconsistent audit and duplicate receipts never clear uncertain academic operations |

Phase 3 owns diagnosis and correction of these failures, plus comprehensive regression testing. A successful build and basic startup do not establish behavioral acceptance or live Wix provider acceptance.

## Consolidation boundary

At the inspected heads, Phase 1 changes six parent/consent files and the Phase 2 branch changes seven distinct provider and Wix transport/test/documentation files. There is no overlapping changed path in the two branch diffs. Integrate on an isolated branch from this Phase 1 checkpoint, take the complete reviewed Phase 2 provider commit(s), and verify the current branch heads and merged build before private preview admission. Keep the server authority and private QA admission checks, `LIVE_AUTHORITY_NOT_ACCEPTED`, fixture isolation, consent scope and payment guards in force. No deployment, production activation, real email, real payment or merge to `main` is authorized by this checkpoint.
