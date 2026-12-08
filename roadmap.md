# Security automation

## Vex verdict-first improvement brief
- [ ] Clean landing page, unify five advisors, mobile-first idea entry and honest beta pricing.
- [ ] Keep valid email sign-in and make Google sign-in reliable across live, preview, and report unlock.
- [x] Google sign-in blank 403 at Lovable's sign-in service start page (fixed 8 Dec: own Google client, direct Supabase sign-in): Vex settings verified; the block comes from that service's security layer for some connections (waiting on Lovable or a different network to confirm).
- [ ] Add evidence-backed anonymous validation with server limits, caching and friendly recovery.
- [ ] Generate genuine sample report, downloadable cards and opt-in public summary sharing.
- [ ] Unlock saved full reports, My ideas, assumptions, data deletion and optional weekly check-ins.
- [ ] Add anonymous event funnel and protected admin counts.
- [ ] Verify visitor and signed-in flows end-to-end.

- [x] Lock paid plans behind Coming soon screens without offering them free.

- [ ] Add GitHub Actions secret, dependency, and code/configuration scanning.
- [ ] Test scanning and failure behavior without exposing credentials.
- [ ] Document required merge/deployment gates and connector scan limitations.
- [ ] Integrate connector findings into CI when a supported provider interface and credentials are available (blocked: Lovable connector scans have no external trigger API).