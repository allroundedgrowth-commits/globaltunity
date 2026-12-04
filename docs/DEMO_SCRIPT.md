# Demo video script (under 3 minutes)

The recorded video is [docs/video/globetunity-demo.mp4](video/globetunity-demo.mp4) (2:50). Its final narration is in [docs/video/narration-script.md](video/narration-script.md). This file is the original plan.

Rules: under 3 minutes (judges may stop watching at 3:00), public on YouTube, showing the app running on the device it was built for. No third-party trademarks or copyrighted music without permission. Judges score Presentation on whether the video shows the app working end to end and makes clear what problem it solves, for whom, and why.

Record on the live Vercel site if it is deployed. Otherwise use a local production build (`npm run build && npm start`) with the seeded development accounts:
- user: `demo@globetunity.local` / `dev-demo-password`
- admin: `admin@globetunity.local` / `dev-admin-password`, with two-factor codes from the development secret in `src/lib/auth/dev-totp.ts` (add it to an authenticator app)

Before recording: register a fresh account so onboarding starts empty, and have the authenticator app ready for the admin step. Screenshots of each screen are in `.kiro/artifacts/screenshots/preview-*.png`.

| Time | Screen | Say (roughly) |
|---|---|---|
| 0:00–0:15 | Home page | "Scholarships and fellowships are scattered across thousands of pages, and each one has its own rules. Applicants lose hours on programmes they can't enter. Globetunity checks eligibility for you, for anyone, anywhere." |
| 0:15–0:35 | Browse `/opportunities`, filter by category and country | "29 real programmes, each checked against its official page. No deadline or amount appears without a source link and the date it was checked." Open one listing and point at the source line. |
| 0:35–1:00 | Register, onboarding steps | "Onboarding asks only what the rules need: where you live, your citizenship, education, field. The optional ones can be skipped." |
| 1:00–1:35 | Browse again (labels shown), open a listing's match panel | "Each listing now gets a verdict: Eligible, Strong Match, Potential Match, Unknown or Not Eligible, with the reason for every rule." Show a Not Eligible or Unknown reason. "If we don't know a fact, we say Unknown. We never guess." |
| 1:35–1:55 | Assistant on a listing | Ask "Can I apply from my country?" "The assistant only quotes this listing's stored data and its source. It won't invent deadlines." |
| 1:55–2:15 | Track my application, checklist, dashboard | "Tracking builds a checklist from the listing's requirements. The dashboard shows upcoming deadlines and what needs attention." |
| 2:15–2:45 | Admin sign-in with a code, data quality, edit and verify a listing | "Only a human admin can mark a listing verified, after checking the official page. Admins must use two-factor sign-in, and every change goes in the audit log." |
| 2:45–2:58 | `.kiro/specs` folder on GitHub, then the home page | "Built in Kiro Web from 13 specs and 6 steering files. Property-based tests on the eligibility and matching engines found three bugs before users could. Globetunity: real opportunities, honest answers." |

Check the final cut runs under 2:58.
