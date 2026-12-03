# V2 Phase 1 foundation reconciliation

Repository: `Arrjack8847/learn-build-robot`

Authorized base checkpoint: `dfc53bf2a4a0c657295d6c5a1b18f83bc99dc76a`

Working branch: `integration/v2-phase1-foundation`

This is an isolated implementation branch. It is not a preview candidate, deployment, or merge into `main`.

## Source-of-truth rules

- Preserve the account, parent, centre, academic, student and admin implementations already present at the authorized base.
- Do not replace newer implementations with older recovered branch copies.
- Treat the server-side authority and request-scoped admission checks as authoritative; browser adapters only shape requests and validate projections.
- Keep fixture-only implementations explicitly isolated. Fixture success is not provider acceptance.
- Preserve request-mutation receipts, idempotency, CAS guards, replay recovery and fail-closed behavior.
- Keep Wix live-provider acceptance separate from local contract regression.

## Canonical integration surfaces

| Area | Canonical source |
| --- | --- |
| Parent OTP, consent and parent session | `scripts/v2/backend/parent-bindings.mjs`, `parent-http.mjs`, `parent-consent.mjs` |
| Parent registration transport | `scripts/v2/backend/registration-http.mjs` |
| Registration capability fence | `scripts/v2/backend/registration-fence.mjs` |
| Student account mutations | `scripts/v2/backend/account-service.mjs` |
| Checkout side effects | `scripts/v2/backend/provider-effects.mjs` |
| Student onboarding UI contract | `src/components/v2/student/JourneyPanels.tsx` |
| Parent entry adapter | `src/components/v2/student/CanonicalParentEntry.tsx` |
| Admin read contract | `src/components/v2/admin/admin-scope.mjs`, `canonical-admin.mjs` |
| Admin operational UI contract | `src/components/v2/admin/OperationalPanel.tsx`, `operational-client.d.mts` |
| Academic enrollment authority | `scripts/v2/backend/academic-enrollment.mjs`, `assessment-authority.mjs` |

## Reconciliation changes published

The starting checkpoint already contains the expanded 12-module admin scope and exact nine-module read-projection validation in `admin-scope.mjs`; this was preserved rather than reimplemented. The operational panel received an explicit null guard for its revision-bound snapshot to make TypeScript narrowing unambiguous.

1. Account-service registration mutations now accept the request-scoped registration fence for begin, payment reconciliation and completion.
2. Checkout create/recovery operations now use the same fenced store for reservation, readback and receipt binding.
3. The fence exposes a guarded request-mutation commit path so the Wix admitted-mutation bridge can retain its durable mutation receipt and replay semantics; fenced writes must not silently bypass the request-mutation bridge.
4. Account-service declarations now describe the optional fence parameter and the fence capability probe.
5. Parent entry now conforms to the existing `OnboardingAdapter` contract: the email code and consent version are passed in the shapes expected by `JourneyPanels.tsx`; unsupported JSX props were removed.
6. Parent registration begin now safely replays an existing identity-bound awaiting-payment attempt rather than creating a duplicate or returning a false conflict; renewal attempts remain excluded.
7. The local shared composition now mounts the existing student notification-preference service instead of returning an undefined handler from the auth runtime.
8. The Phase 1 regression workflow includes shared local composition and notification-preference tests. A new contract test also binds the existing six-level curriculum catalog and learning-ledger factory into the canonical first-enrollment validator.
9. No workflow run has been observed yet.

## Phase 1 acceptance work remaining

- Execute the new request-mutation/fence regression, idempotent registration replay test, real curriculum-to-enrollment contract test and existing registration, parent, shared-composition, notification, student, admin and academic suites in a real Node.js environment.
- Run full `npm run check` and resolve all remaining TypeScript errors without weakening strict compiler settings.
- Inspect and reconcile remaining OperationalPanel/admin adapter contracts based on compiler evidence.
- Run the consolidated V2 regression set and preserve exact passed/failed/skipped counts.
- Independently read back every published checkpoint and compare it with the authorized base.
- Do not mark Phase 1 complete until execution evidence is available.

## Current execution limitation

GitHub source publication and readback are available. The repository currently reports zero GitHub Actions runs for this branch, and this execution environment cannot resolve `github.com` for a local clone. Therefore, source-level changes and readback must not be described as executed Node tests or a successful TypeScript check.
