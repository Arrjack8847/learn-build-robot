# S10 cross-device acceptance — private QA
Use fictional student accounts only. No real student deployment, PDF downloads, payment or local business backend.

Deploy the latest Wix **test site** revision, not production, and use the current main React frontend. Local address: http://127.0.0.1:8000/auth/. For the first acceptance use two independent browser profiles (normal and private window, or two browsers). This verifies independent browser storage without exposing the development server to the LAN. A physical second device requires the same already-authorized HTTPS review origin (e.g. the existing authenticated Codespaces forwarded URL) reachable on that device. Do not disable CORS, expose a raw LAN development server, or make the port public.

1. Register one fictional nickname and PIN on A.
2. Sign in with the same account on A and B; do not copy session tokens.
3. Finish a Robotics lesson on A. Refresh or return to the dashboard on B; verify the same completion and date.
4. Finish a second lesson on B. Return to A and confirm both completions and the resume target.
5. Submit a quiz and confirm the same score and attempt date from both devices.
6. Sign out A; its dashboard must not show private records. B remains signed in.
7. Close/reopen A, sign in again, and confirm the same history and progress. A fresh sign-in is expected after closing its browser session.
8. Sign in on A with a different fictional student and verify no previous student's history appears.
9. Repeat on a physical second device through the approved review origin before marking S10 manually accepted.

Sessions expire after four hours. Progress sync occurs on dashboard load, refresh, focus, visibility return and network reconnect; no continuous realtime sync. Unsubmitted quiz answers and exact slide/assembly positions are not cross-device records. Existing public-site and parental consent requirements are unchanged.
