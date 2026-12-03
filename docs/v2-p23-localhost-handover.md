# P2.3 localhost review — consolidated source handover

Status: **PARTIAL_VERIFIED_SOURCE — LOCALHOST_PREPARATION, LIVE_AUTHORITY_NOT_ACCEPTED**. P2.2 native business completion is a dependency for full owner review. No claim of completed business API integration or live acceptance.

## Pinned source and evidence

- Original P2.3 base: 70b107db322394de80e22e745648dd930f139021.
- Canonical frontend inspected: 54f7986850beac10ad5c76676815e41a3f385e53.
- Latest authenticated P2.2 inspected: b8636c721d15739c34845b42dc95706fd465c7ce (source 03ad5e5a72d8003889c6c1a9ac5f29ef34fcaf60).
- Recovered existing isolated localhost branch at f4c80c0512c7435f8fc983652e4bc28632e1597c, not duplicated.
- Latest changed source: 2b481b2e933b4324cb83df880adb568fa7f0a548. Existing Vercel automatic deployment explicitly disabled on this branch, historical hosted configuration retained, commits use [skip vercel]. No canonical branch modifications.
- Actual workflow #9 [47081699380](https://github.com/Arrjack8847/learn-build-robot/actions/runs/47081699380), job 144167030805, source 66ef3f4a6ec3409fb0024a32d33cb568bfa78071: 9/9 focused transport and sandbox tests, 1/1 real Chromium cookie acceptance test, locked install, React build and PDF exclusion PASS. Workflow #5 also passed. Exact signed parent cookie accepted on HTTP localhost, HttpOnly hidden from JavaScript, sent back, then cleared; synthetic test token, no Wix traffic. Windows owner browser still requires acceptance. Local chat browser blocked navigation by administrator policy, not bypassed.
- Final hardened launcher source workflow #12 [47082019346](https://github.com/Arrjack8847/learn-build-robot/actions/runs/47082019346), job 144168125456: final real startup test submitted, completion not yet independently established at writing. Do not treat submitted CI as PASS.

## One startup procedure

Use existing locked dependencies and approved Windows workspace, pin the accepted consolidated source. Existing command:

```sh
npm run review:v2:cloud
```

Builds the existing React review entry in a separate child with allowlisted operating-system environment only, then binds static assets and minimal HTTP transport to 127.0.0.1:8000 (strict port). Open http://localhost:8000 in the owner browser; student, parent, admin and payment-return routes mount the existing UI. No Vite dev filesystem server, local business handler, database or simulation. Browser host must be localhost:8000; API requires same-origin fetch metadata and exact POST Origin. Body size/framing and command query checked before any outbound request, bounded signed response verification, no browser headers or unverified cookie forwarding. No secrets in VITE_ variables, browser storage or provider configuration. The bridge key remains existing process-only V2_REVIEW_BRIDGE_KEY, with exact published V2_WIX_RELEASE_REVISION; missing/invalid values fail closed. Configure existing Wix V2_REVIEW_ORIGIN to exact http://localhost:8000 only in the consolidated owner-approved configuration session. Existing authorized automation may execute this single command after pinned release, dependencies and existing key availability are confirmed; no Windows automation execution performed here.

## Signed transport and business gates

Compared frontend diagnostic, route, invocation and response modules byte-for-byte to the authenticated backend source after import-extension normalization. Exact protocol match. Bootstrap remains separately authorized and unmounted locally. Four parent operations (status, logout, otp/request, otp/verify) have a prepared native signed response path. Default diagnostic hold; V2_LOCAL_NATIVE_PARENT_ENABLED=1 only after explicit review/acceptance, never grants Wix authority. Session cookie selected exactly, duplicate denied, verified digest and exact flags forwarded unchanged. Parent request UUID per invocation, no automatic retry. Durable recovery across reload and full command IDs still dependent on P2.2. All other routes use signed route-only hold, no payload/session forwarded. No false success. P2.2 still needs complete native dispatcher, parent context/consent/family, student and admin auth, bookings, learning, membership, settlement and operation schemas. No authorization inferred from transport HMAC or diagnostics.

## Payment return

Local-only browser checkout binding validates canonical HTTPS securecheckout.sandbox.hit-pay.com/payment-request/@merchant/UUID/checkout; rejects production, userinfo, query, fragment, other host, paths and encoded variants. Existing registration client requires verified response, exact attempt/consent scope, authoritative status reread and matching checkout status before navigation. Backend registration response schema is still unavailable, so checkout stays held. /parent/payment-return strips local query/fragment and displays status-check guidance; no redirect parameter ever establishes settlement. HitPay official Malaysia API guidance https://hitpayapp.com/my/paymentapis confirms dashboard webhooks and HMAC verification; redirects alone are not proof. No documented guarantee of localhost redirect acceptance was established; P2.2/P2.4 must use approved Wix HTTPS return and verified sandbox webhook/settlement, with server-persisted attempt mapping. No provider request, payment or email performed.

## P2.4 handover and remaining acceptance

Consolidate exact P2.2 final native routes and signed response schemas, then extend local transport only for accepted operations with verified cookie/session and durable command handling. Do not forward actual credentials while authority held. Complete backend-only checkout/return and authenticated settlement, actual Wix publication (owner session), existing key provisioning, browser acceptance on Windows, and end-to-end student/parent/admin journeys. Preserve EMAIL_QUOTA_CUTOVER_NOT_ACCEPTED and LIVE_AUTHORITY_NOT_ACCEPTED. No Vercel billing/deployment, additional credentials, production record changes or independent Wix publication. Historical hosted path and Wix PDF/academic content retained.

---

## Earlier recovered handover (historical)

# P2.3 localhost review — partial integration checkpoint
Base 70b107db322394de80e22e745648dd930f139021; P2.2 inspected e9d567bf8354213eb075bed7aad29d8b4b6524f4. No Wix publication, Vercel deployment, email, payment or live authority change. New branch explicitly disables Git-triggered Vercel deployment and uses [skip vercel].
Reuse existing npm run review:v2:cloud command. It builds the same React review entry then serves only build assets and designated pages on localhost:8000, strict port; no local business backend, DB, Vite dev filesystem exposure, browser secrets or local fixture. Existing locked dependencies required. The existing process-only V2_REVIEW_BRIDGE_KEY and exact published V2_WIX_RELEASE_REVISION are required for signed diagnostics; do not create/export a key. Configure Wix V2_REVIEW_ORIGIN to exactly http://localhost:8000 during authorized P2.4 publication. Missing credentials fail closed. Do not pass any provider keys to the laptop.
Native signed parent response subset is mirrored verbatim (imports adjusted). Default is diagnostic hold; V2_LOCAL_NATIVE_PARENT_ENABLED=1 is a non-secret transport switch for P2.4 only after independent owner approval and runtime acceptance; cannot grant Wix authority. Browser parent request UUID is supplied per invocation, no automatic retries; durable recovery after reload and all command request IDs remain P2.4 work. Parent cookie selection is exact and duplicate-rejecting, signed cookie digest verified before forwarding unchanged. Browser acceptance of Secure, HttpOnly, Path=/, SameSite=Strict, __Host- cookie must be proven in owner's Windows browser; cookies are host-scoped not port-scoped; do not run untrusted localhost services. No fallback or attribute downgrade.
P2.2 currently only dispatches parent/status, parent/logout, parent/otp/request, parent/otp/verify and requires authority. Other Student/Parent/Admin operations stay on signed route hold; no payload or credentials forwarded. Runtime probe always reports hold even when verified. Bootstrap remains a separately authorized P2.4 operation; not mounted locally. Full signed operation/response schemas, admin/session authorization, durable command IDs/reconciliation, payment checkout URL allowlist and approved cloud return path must be supplied by P2.2 before full integration. /parent/payment-return already maps to parent UI; no checkout or settlement inferred from navigation. No real payment or email testing. Wix PDF links and existing academic content retained.
CI intended to run only public-repo no-secret focused transport tests and React compilation. Check actual workflow completion; no claim of passed tests until verified. Windows startup may be delegated through existing authorized automation after pinned release, dependencies, existing key provisioning and Wix acceptance; no claim of local execution.
