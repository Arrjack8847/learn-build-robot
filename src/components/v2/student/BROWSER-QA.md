# Student website — final integrated browser QA plan
Status: planned, NOT executed. Owner-approved isolated fictional accounts only. No real payment, OTP delivery, or production access. Master owns admission, execution and screenshots; do not independently dispatch Terminal.
 
## Required integration
- Mount four canonical GET reads learning/history, learning/resume?level=1..6, learning/quiz-review?attemptId=..., learning/course-access?path=... (paired documentId for Wix document disclosure) after server-owned role/origin/session admission. Preserve fixture source and no-store. Never expose internal evidence writer.
- Pass AcademicBindings.openProtectedPath and openWixReference into ConnectedStudent only when real protected renderer and authorized catalog are available. Renderer receives a requestDocument callback that rechecks the selected activity's project, current grant, ledger and paired document ID. Do not cache or prefetch URLs; open after authorization, no PDF download/proxy/local host. External Wix URL is public/shareable after disclosure.
- Compose protected parent entry from Agent 3's actual proof/consent/checkout/recovery adapters. recordConsent must receive exact attemptId, consentVersion, accepted:true, bound to current server proof; no invented email proof. checkoutAllowed false until fresh server eligibility, reconcile existing operation before retry. No browser proof tokens. Unspecified notification preferences, rewards, certificate issuance and timer policy disabled.

## Scenarios and assertions
| Scenario | Required evidence |
|---|---|
| Parent OTP and consent | wrong/expired proof denies, approved version displayed, changing notice resets consent, OTP and PIN absent from logs and browser storage |
| Registration and membership | unpaid completion denied; fictional verified settlement creates account/empty ledger exactly once, no seeded progress; checkout lost response reconciled without new charge |
| Login and recovery | nickname/six-digit PIN, wrong PIN denial, verified one-use recovery; prior sessions/grants revoked, sibling unchanged, uncertain recovery read-only reconciliation |
| Booking and attendance | robotics/drone availability, final-seat race, cancellation, waiting offer, authorized staff check-in; no student self-check-in |
| Session activation/expiry | approved pre-start policy only; active server countdown, expiry and other-device denial; expired membership prevents learning, own history retained |
| Academic progression | real application-created records; trusted Learning/Building evidence, five-question quiz, four to pass, Final Build locked until prerequisites; fifteen-minute timer; failed physical inspection stays Level 1; new pass unlocks Level 2 only; Levels 3–6 locked |
| Academic navigation | earlier unlocked level, Continue Learning, submitted quiz review (never answer key pre-submit), foreign attempt denied, stale version/expiry course denial; recheck before Wix URL disclosure and confirm no PDF binaries in deployment |
| Privacy and errors | sibling sign-in remount, cross-account read/receipt denied, no stale private view, malformed or failed transport fail-closed; notices read-state only, notification delivery/preference errors do not report false success |
| Responsive | mobile 320/390/430px, tablet 768px, desktop 1440px; no horizontal body overflow, accessible labels/focus, loading/empty/error, sticky navigation and timer readable |

Capture exact source/manifest, viewport dimensions, route, fixture identity label, screenshots and console/network evidence without secrets, actual Node/TS/build receipt and assessment/audit IDs. Do not mark any scenario PASS until executed. Preserve 298 variants and existing Wix URLs; no historical asset deletion.

## Follow-up assigned-course and parent HTTP checks
- Explicitly enable academic integration through the protected master mount (`academic` prop). Learning/Building uses the exact Agent 5 ProtectedCourseReferences component. The response must contain assigned activity descriptor matching the fresh resume, project, level and mode; reject old level-only replies, extra metadata, unknown document IDs and incorrect course versions. Check every document click sends fresh course access and paired document ID authorization before revealing Wix URL. Close view on focus/account/grant change, expiry or sign-out; no local PDF, prefetch or link-as-completion. Quiz/Final Build continue through existing separately admitted callbacks.
- Mount Agent 3 parent and notification handlers through existing admission; test six-digit OTP and PIN, current consent version, fixture labels, HttpOnly cookie replacement, lost recovery response (status only), optional notification policy change and read-back after lost response. No delivery claim. Checkout remains gated until exact backend HTTP contract and policy are approved.

## Follow-up registration HTTP acceptance
- Mount exact Agent 3 /api/v2/parent/registration/{status,begin,checkout/open,checkout/recover,checkout/reconcile,complete} POST via same parent cookie and admission. Pass explicit RegistrationBindings allowlist and approved checkout opener to parentHttp.registration; no defaults or real payment. Check verified consent attempt/version, approved current price, no paid status from redirect, lost checkout creation recovered via status + existing lookup, no duplicate create, paid-only student details, PIN cleared on submit, verified account completion, expired parent proof and sibling attempt rejection. Capture fictional provider create/lookup/settlement counts, actual shared ledger enrollment and UI screenshots; no fixture promoted to verified. Native test fixture does not prove production provider or full app.
