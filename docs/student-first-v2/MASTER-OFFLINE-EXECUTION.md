# Consolidated offline integration acceptance

Status: prepared, NOT executed. Independent Terminal recovery HOLD remains binding. Do not dispatch, restart, register again, or bypass recovery controls. This procedure does not authorize execution. No production deployment, paid services, Codex, real payment, or main/company merge.

## Gate 1 — approved isolated execution
After independent recovery GO, confirm the registered project alias, approved runner scope, exact branch HEAD and available resources. Use only the existing reviewed task policy. If a required action is not authorized, retain HOLD; do not substitute another route. Freeze the reviewed integration/student-first-v2 SHA and record it. Use a fresh, disposable Linux/POSIX QA checkout with compatible Node 24, npm, Python/Pillow and the locked dependency cache. No real user data, credentials, provider access or production environment. The standalone HTTPS launcher is owner-local, not a Terminal dispatch action; Windows is explicitly unsupported by its current private filesystem checks.

## Gate 2 — one regression/build sequence
In the authorized checkout, verify HEAD matches the frozen reviewed SHA, git status is clean, and git hash-object package-lock.json equals 665af8d519d63386e9b89369bf29a30210277eff. Record runtime versions and exact source SHA. Use the approved offline install and execute in order:

```sh
npm ci --offline --ignore-scripts --no-audit --no-fund
npm --ignore-scripts run test
npm --ignore-scripts run check
./node_modules/.bin/tsc --noEmit -p tsconfig.v2-private-qa.json
```

The unified test entry explicitly contains 43 files. Record actual totals, failures, skips, durations and log digests. Never report authored tests as executed. Stop at failures and repair on the integration branch, freeze the new SHA, repeat affected checks and the complete acceptance gate.

The existing registered build runner suppresses lifecycle hooks. A complete application build also requires separately reviewed permission for the existing prebuild/postbuild scripts (legacy regression, artwork conversion and PDF sanitation). In an approved disposable network-isolated environment with those prerequisites, execute in order:

```sh
npm --ignore-scripts run prebuild
npm --ignore-scripts run build
npm --ignore-scripts run postbuild
BSR_PRIVATE_QA_BUILD=1 ./node_modules/.bin/vite build --config scripts/v2/private-qa-vite.config.mjs
```

Do not claim complete build success from Vite alone. QA output must be fresh and is not a production deployment. No lifecycle permission is expanded by this document.

## Gate 3 — protected local browser QA
Only with explicit owner-local authorization, use a certificate trusted by the isolated browser with an IP SAN for 127.0.0.1 and private key in a protected local path. No disabling TLS verification. Keep browser network access limited to loopback and use separate fresh student/admin contexts. Start the dedicated listener in that same isolated environment:

```sh
BSR_PRIVATE_QA_RUN=1 node scripts/v2/run-private-qa.mjs /approved/key.pem /approved/cert.pem 8443
```

Read the private ticket file path printed by the launcher. Use its distinct admission tokens as the x-bsr-qa-admission header in the corresponding approved loopback browser context. Do not print, publish or screenshot these tokens, the private key or PIN. Verify unauthenticated, wrong-role and wrong-origin requests fail; visit /v2/student and /v2/admin at the reported HTTPS origin; exercise the fictional login, booking and allowed admin workflows. Test session persistence and revoke/deny behavior. Collect sanitized screenshots and machine-readable observations, not secrets. Stop the isolated listener normally.

The launcher provisions an account using fictional parent proof/payment adapters and a fictional catalog, not a real provider. Its browser UI does not yet bind real parent registration/recovery or protected academic course navigation, and uses a fixed synthetic day clock. No fabricated attendance/time advance. The continuous journey regression separately covers registration, academic prerequisites, quiz, assessment Fail then Pass, receipt replay and Level 2 persistence. Full browser acceptance of that journey remains HOLD until the missing bindings and approved clock scenario are available. Live provider and physical Wix acceptance remain separate and unapproved.

## Gate 4 — publish evidence
Record frozen SHA, lockfile blob, Node/npm versions, full suite counts, tsc output, build lifecycle results, QA bundle result, browser route/role checks, sanitized screenshots, SHA256 of logs and explicit outstanding blockers in issue #123. Preserve previous regression evidence. No production/main merge. RM0.
