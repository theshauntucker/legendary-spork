# RoutineX — Claude Code Context

Last rewritten Dec 13 2026 (reliability rules added Dec 15). If this file and the live site disagree, the live site wins: fix this file.

## What this is
RoutineX scores a competitive dance or cheer routine from a phone video: a score out of 300, three simulated judges, and the exact moments to fix, circled on the frame. Founder: Shaun Tucker. Live at routinex.org. The iPhone app (App Store id 6763345348) is a Capacitor shell that loads routinex.org, so the site IS the app.

Two products only: the routine report and Spotlight. (Coda, the social platform, was deleted Aug 24 2026. Ignore any Coda_XX docs.)

## Pricing: single source of truth
Every surface (homepage, /pricing, dashboard, Bayda, emails, share images, App Store listing and in-app purchases, social bios) must say exactly this:

| Plan | Price | What it gives |
|---|---|---|
| First routine | Free, no card | Sample report: score, award level, all three judges, every timestamp and circled frame, one note in full |
| One full report | $1.99 | 1 credit, never expires. Also unlocks a sample. |
| Competition Pack | $9.99 | 5 credits, never expire |
| Season Member | $4.99/mo | 4 reports a month, practice plans, Season Tracker |
| Spotlight | $14.99 one-time | One dancer, one routine, deep breakdown |
| Studio | $500/mo, contact us | Set up by our team: danceroutinex@gmail.com. No trial, no self-serve signup, no pool number stated anywhere. |

Retired, never show: BOGO ($2.99 for 2), the 99¢ intro, Studio at $99/mo or with a 30-day trial, and the older $8.99 / $12.99 / $24.99 / $29.99 prices. Studio self-serve checkout is off behind `STUDIO_SELF_SERVE` / `NEXT_PUBLIC_STUDIO_SELF_SERVE`; the studio account form only shows at `/studio/signup?setup=1`. The checkout, webhook and IAP code still accepts `bogo` and `intro` so old purchases and old app builds keep working. Do not remove that handling; just never offer them. `INTRO_OFFER=1` in Vercel is the only way the 99¢ card comes back.

Decided but not built: Yearly Pass $99.99/yr and Lifetime Member $249 (unlimited routine reports, fair use 5 a day). Do not advertise either until built.

## Scoring
- Scale `rubric-v3`: every report lands 271–300. Award levels shown: High Gold (270–279), Platinum (280–289), Diamond (290–300). Gold never appears.
- The number comes only from the judge's criterion ratings (`src/lib/scoring/rubric.ts`). No bonus points, no invented numbers.
- Model chain: `SCORING_MODEL` env → `claude-fable-5-2` → `claude-opus-5-5` → `claude-opus-4-8`.
- Always describe scores as AI practice estimates, not official results.

## Brand
- Logo: the Solid X (official since Dec 13 2026). One solid X, single top-to-bottom gradient `#EC4899` → `#F97316` → `#FBBF24`, no seam at the crossing. Master: `public/logo.svg`. Rendered assets: `public/sunset-x.png` (transparent), `sunset-x-on-dark.png`, `icon.png`, `apple-touch-icon.png`, `favicon.svg`, `app-icon-ios-1024.png`, `splash-x-hd.webp`. Component: `src/components/RoutineXLogo.tsx`. The old purple "R" badge and the two-tone X are retired.
- Voice: dance and cheer both, always. Never "dance dad". Never imply we watched a customer's video. Never sound empty or early.
- Privacy line: the video never leaves the phone; only still frames are analyzed and they are deleted within 24 hours.

## Tech
- Next.js App Router (`src/app/`), Tailwind, Supabase (`xkckvrbxaessudolxhte`), Stripe (web), StoreKit via Capacitor (iPhone), Resend, Vercel (auto-deploys `main`).
- Never pass Tailwind class strings as props; use a `variant` prop with hardcoded classes.
- Add-only database changes. When adding a payment type, widen the `payments` check constraint first, and add its label to `paymentLabel()` in `src/lib/notifications.ts` so the owner alert reads right.
- Never start a promise and leave it (an email, a call to another route, a database write after the response). Vercel can freeze the function the moment the response goes out and the work is dropped. Either `await` it, or wrap it in `runAfter()` from `src/lib/background.ts`. Start a scoring run only through `triggerProcessing()` / `triggerSpotlightProcessing()`.
- One scoring run per upload: `/api/process` stamps the video while it works and ignores other triggers until the stamp expires. Do not add a second way to start a run.
- The email SDK does not throw when a send is rejected. Check `result.error` (the helpers in `src/lib/notifications.ts` already do).
- Coda's old tables are STILL in `public` with "anyone can read" policies (checked against the live database Dec 15 2026). The move to a `coda_archive` schema in `supabase-security-coda-archive-2026-12-13.sql` was written but sections 2 and 3 were never run; read that file's header before running them. `profiles`, `studios`, `notifications` and `admin_ghosts` stay in `public` either way because live code reads them. Credit and Spotlight RPCs are service-role only (applied): call them with the service client.

## Build and ship
- `npm install --include=dev`, then `NODE_ENV= npm run build` (the shell sets NODE_ENV=production, which skips devDependencies). pnpm is not installed.
- Work on a branch, open a PR, merge to `main`. Shaun wants finished code live right away, no launch holds.
- Several Claude sessions work on this repo at once. `git fetch` and check `origin/main` before assuming your copy is current.
- When something is reported broken, verify the whole chain with real evidence before calling it fixed.

## Key files
- `src/lib/credits.ts` — credits, sample runs, unlock
- `src/lib/sample-report.ts` — server-side redaction of the free sample
- `src/app/api/checkout/route.ts`, `src/app/api/webhook/route.ts`, `src/app/api/iap/` — payments
- `src/app/api/bayda/route.ts` — Bayda's prompt (carries its own copy of the pricing: keep it in step)
- `src/app/dashboard/DashboardClient.tsx` — purchase cards inside the app
- `src/lib/notifications.ts` — every email
- `src/lib/background.ts` — `runAfter()` and the scoring triggers (see Tech)
- `src/app/api/cron/` — retry stuck or failed runs (every 10 min), delete frames (hourly), the owner's daily summary (13:00 UTC, early morning Pacific), weekly season recap
