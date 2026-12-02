# V2 preview runtime status

The request-scoped student authentication composition is an internal integration seam. It is not mounted and is not a complete V2 preview. Do not enable a preview until the full application composition and acceptance gates are complete.

The authentication seam requires preview-only execution, a matching HTTPS `VERCEL_URL`, `STUDENT_AUTH_SECRET` and `V2_REQUEST_AUTH_SECRET` as separate stable 32-byte hexadecimal secrets, and an `Idempotency-Key` for each authentication operation. Do not log or commit secrets. The request must have the expected same-origin and student-auth headers. Configuration and origin failures are rejected.

The existing Wix REST transport additionally restricts access to the specified development site, branch, `V2ProviderAcceptance` collection and a `qa-v2-` record. `WIX_DEV_SITE_ID` and `WIX_DEV_DATA_API_KEY` are required. This isolated record is not an accepted general business-data configuration.

Complete preview configuration still requires authoritative parent OTP and consent, admin authorization, device identity, academic catalog and enrollment, sandbox payment verification and refunds, and request-scoped admission for every business operation. Existing account composition requires verified checkout and payment-event policies. Missing adapters must fail closed; the synthetic test adapters are not deployment configuration.

Before acceptance, independently verify live Wix collection compatibility, permissions, conditional writes and consistent reads, Vercel credential isolation, integrated authorization, and interruption and ambiguous-write reconciliation. Live provider acceptance is a separate Phase 3 gate.
