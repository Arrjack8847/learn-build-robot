# V2 master reconciliation checkpoint

Base: `f964bac0df5f00206c478c87a78061822aa95d9e` on `integration/v2-live-wix`. This branch is an isolated consolidation checkpoint, not an accepted preview candidate.

| Source | Classification | File-level disposition |
| --- | --- | --- |
`integration/student-first-v2` | Already incorporated | Its history is an ancestor of the base. Preserve current shared contracts, services, student UI, admin UI, academic rules, and tests. |
`feat/v2-live-service-composition` | Already incorporated, incomplete | Current account composition and request storage are newer. The server mount still lacks provider bindings. |
`feat/v2-wix-persistent-authority` | Already incorporated, incompatible for general business use | Preserve admission and CAS code; the current REST transport only permits an isolated acceptance record. |
`feature/v2-student` | Divergent; missing and conflicting | Recovered previously absent academic, parent, registration and notification clients and tests. `CanonicalParentEntry.tsx` expects different `OnboardingAdapter`, consent, and recovery signatures. Existing student components remain authoritative until reconciled. |
`feature/v2-backend` | Divergent; missing and conflicting | Recovered parent HTTP, registration, notifications, admin workflows, refunds and tests. Registration now requires fenced authorities; the older `local-http-bindings.mjs` composition fails `FENCED_AUTHORITIES_REQUIRED`. No live mounting accepted. |
`feature/v2-admin` | Divergent; missing and conflicting | Recovered operational panel, reporting, client and tests. Expanded adapter tests require `expandedAdminModules`, missing from the candidate's admin scope. |
`feature/v2-learning` | Divergent; missing and conflicting | Recovered assigned course, Wix document policy, academic catalog checks and tests. Existing ledger and shared authority are retained. Six-level tests expose unresolved catalog/runtime compatibility. |
`acceptance/v2-independent-database` | Divergent; missing, recovered | Recovered three independent acceptance files. Local database acceptance is not live Wix evidence. `live-gate.mjs` correctly fails closed pending independent live verification. |
`fix/v2-onboarding-optional-props-20261201` | Superseded | Candidate contains subsequent optional prop fixes and passes its previous TypeScript check. |

The recovery copied only files absent from the candidate, never replaced an existing implementation. This preserved newer security changes but does not resolve the newly exposed interfaces. The Wix backend branch `feat/v2-wix-backend-operations` still needs a file-level contract comparison against these application services before provider activation.

Verification after recovery: `node --test tests/v2-student-*.test.mjs tests/v2-backend-*.test.mjs tests/v2-admin-*.test.mjs tests/v2-learning-*.test.mjs scripts/v2/acceptance/independent-service.test.mjs`: 456 passed, 30 failed, 0 skipped. `npm run check` failed on `OperationalPanel.tsx` and `CanonicalParentEntry.tsx` interface errors. No integrated build or synthetic mounted journey passes at this checkpoint.

Next work: reconcile recovered parent/registration bindings with the fenced account authority; reconcile student/admin component signatures; adapt centre and academic writes to request-scoped Wix admission and audited receipts; mount complete composition and connected UI; run the synthetic route journey; then run TypeScript, affected suites, lint delta and PDF-free build. Live Wix permissions, interruption recovery, and Vercel credential isolation remain later acceptance gates.
