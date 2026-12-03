# V2 Phase 1 + Wix provider consolidation checkpoint

Branch: `integration/v2-phase1-phase2-consolidation`.

Merge source: Phase 1 `2f607c0fdfcbf12a7772f46f1e373847486d2524` and Wix provider Phase 2 `e5f4749c74b819fb14df679d00337faa6e2ecda1`; merge commit `dadfc37b0053cf09331c4c65be8f6925e84a4f40`. The seven Phase 2 file changes were applied over the Phase 1 tree with both source commits as parents. The changed paths do not overlap. This is an isolated integration checkpoint, not a merge to `main` or a deployment.

The Phase 2 branch advanced after this pinned merge. Its newer Wix shard and transport commits are **not** included here. Recheck its head and review those new commits before any further consolidation.

Essential verification on the pinned merge:

- `npm ci --ignore-scripts --no-audit --no-fund`: PASS (475 packages).
- `npm run assets:webp`: PASS (eight WebP images).
- `./node_modules/.bin/vite build --mode development`: PASS (client and server build).
- Built server `PORT=36173 HOST=127.0.0.1 node .output/server/index.mjs`: listening; `GET /` 200 (42,140 bytes), selected level artwork 200 (93,966 bytes), home logo 200 (13,242 bytes), unauthorised `GET /api/v2/auth/sign-in` 404. Server stopped after smoke check.

This build used a sparse checkout containing the code, 3D models and selected public assets without the historical local PDFs. The final distributable must retain the Wix PDF-link policy and include all required public assets. Comprehensive regression testing is deferred to Phase 3. The 12 previously recorded failures and their exact titles remain in [the Phase 1 checkpoint](student-first-v2/PHASE1-FINAL-CHECKPOINT.md); no pass claim is made for them. The existing live authority gate, server admission checks, fixture isolation, consent and payment protections remain in force. No real payment, external email, live service acceptance or private-preview deployment was attempted.
