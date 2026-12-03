# scripts/v2/backend — test-only harness

Owner decision, 2026-12-03 (C2.3): this directory is kept **only as a disposable test and private-QA harness**.

- `dev-authority.mjs` opens a local SQLite file only with `scope: 'isolated-local-test'`. It is **not** a business
  authority, it must never hold real or QA business records, and it must never be wired to Wix, Resend or HitPay.
- Wix Velo is the sole business backend and Wix CMS is the sole business database (master plan, section 5).
- Neither the React application (`src/`) nor the localhost review server (`scripts/v2/start-local-cloud-review.mjs`)
  may import anything from this directory. Any such import is a C2.8 acceptance failure.
- On Windows, tests that use this harness fail with `PRIVATE_DIRECTORY_REQUIRED`, because the harness requires
  POSIX `0700` directory permissions. This is expected behaviour, not an application defect. Run those tests in
  Linux CI.
