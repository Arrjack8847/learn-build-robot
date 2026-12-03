# Phase 2 Wix provider checkpoint — isolated, not live accepted

Branch: `integration/v2-phase2-wix-providers`, forked from Phase 1 `f335c753b341ce7a4d3426bf895641803063edf1`. No Phase 1 or main modifications, deployment, payment, or email delivery occurred in this checkpoint.

## Reused interfaces

| Provider | Existing code | Phase 2 integration seam |
| --- | --- | --- |
| Wix CMS | `scripts/parent-auth/wix-store.mjs`, `scripts/v2/backend/wix-rest-transport.mjs`, `wix-request-storage.mjs`, `wix-service-bridge.mjs` | `scripts/v2/providers/wix-authority.mjs`: server-owned `read`, `commit`, `reconcile`; injected `authorize` and `resolveTrustedRequest` required. |
| Parent OTP and sessions | `scripts/parent-auth/preview-otp.mjs`, `secure-auth-transport.mjs` | `scripts/v2/providers/preview-otp-delivery.mjs`: `mailerFor(userRequest,email,'otp/request')` requires trusted request admission and durable email budget. The OTP service remains responsible for challenge CAS, expiration, replay and session storage. |
| Parent consent | `scripts/v2/backend/parent-consent.mjs`, `parent-bindings.mjs` | Depends on a shared accepted authority and authenticated parent proof. |
| HitPay sandbox | `scripts/v2/backend/hitpay-one-off.mjs`, `payment-inbox.mjs`, `provider-effects.mjs` | Existing one-off RM360 checkout, signed inbox and authenticated settlement must be bound to accepted account/centre state before use. No live payment acceptance yet. |

## Actual Wix evidence, 3 December 2026

The existing development Wix site `09d613aa-3a95-42ff-9ee3-2aa0c706c447` was accessible through authenticated Wix tools. CMS inventory found `V2ProviderAcceptance` plus admin-only account, challenge, session, consent, membership, payment, learning, quiz and build-assessment collections. All inspected native collections had ADMIN permissions for insert, update, remove and read. The V2 collection is private and existing business records were untouched.

One new record, `qa-v2-phase2-cas-20261203-001`, received two simultaneous conditional PUTs expecting `qa-phase2-initial`. One committed `qa-phase2-a`; the competing request failed with HTTP 428 / `WDE0193`. A separate authenticated consistent read returned `qa-phase2-a`. This demonstrates a version conflict on that record, not end-to-end business authorization or multi-device acceptance.

An independent empty V2 aggregate record, `qa-v2-phase2-authority-20261203-001`, was inserted in the same private collection. A consistent read confirmed schema version 1, version `phase2-initial`, and all 16 expected empty arrays. Set `V2_PHASE2_PROVIDER_RECORD` to this exact QA ID when preparing the Phase 2 server-only adapter. Never send this value from a browser.

A separate create-only attempt using the same authority ID was rejected; a subsequent consistent read retained `phase2-initial` and all 16 fields. This establishes duplicate-ID rejection for that QA record, not complete payment or enrollment deduplication.

## Configuration and acceptance still needed

- The Wix adapter requires preview execution on the exact Phase 2 branch, the development site ID, a server-only `WIX_DEV_DATA_API_KEY`, and trusted authorization and request resolvers. No key is committed. The aggregate is bounded to 100 KB; a capacity/migration strategy must be accepted before broad accounts are loaded.
- User-initiated email delivery requires preview mode, `V2_PHASE2_OPEN_EMAIL=1`, `RESEND_API_KEY`, and an actual verified `PARENT_PREVIEW_VERIFIED_SENDER`. Any valid normalized email can be selected by the trusted request admission and durable budget callbacks. An email returned as accepted by Resend still needs inbox receipt and OTP verification evidence. No external email was sent in this checkpoint.
- HitPay remains sandbox-only. Verify webhook signature and authenticated settlement before activating an RM360 membership; no real payment or hosted checkout was invoked.
- The live service composition deliberately raises `LIVE_AUTHORITY_NOT_ACCEPTED`. Provider preparation does not lift it or mount a public route. Phase 1 frontend contracts and final shared runtime must be reconciled before protected multi-device website testing. A private website has not been deployed.
- Wix data CAS is demonstrated only for one QA record. Cross-session account separation, parent/admin authorization, concurrent bookings and progress, recovery, end-to-end payment, email inbox delivery, and full production-data isolation acceptance remain outstanding.

Focused local check: `node --test scripts/v2/providers/*.test.mjs scripts/v2/backend/wix-rest-transport.test.mjs scripts/v2/backend/wix-request-storage.test.mjs scripts/v2/backend/wix-admission-storage.test.mjs` — 17 passed, 0 failed at this checkpoint.

Additional existing provider suites for Wix store, parent OTP, sandbox billing, webhook inbox, and V2 one-off payment/inbox ran locally: 26 Node tests passed, 0 failed, plus 20 checks in the OTP fixture script. These tests use injected transports and fixtures; no actual Resend delivery or HitPay transaction was exercised.
