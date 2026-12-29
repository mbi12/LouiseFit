# LouiseFit

A study and training tracker for students and young athletes — five sections (Home, Study,
Sports, Progress, Profile), a live focus timer, and real persistence.

LouiseFit ships in two forms:

| Path | What it is | Status |
| --- | --- | --- |
| `web/` | Installable PWA (React + Vite). Runs on any iPhone today. | **Working, tested, deployable** |
| `ios-native/` | Original SwiftUI starter, kept for a future native build. | Source only — needs Xcode on a Mac |

The web app is the shipping path. A native iOS build cannot be produced without macOS + Xcode,
and a signed app cannot be installed on an iPhone without a desktop to sign it, so the PWA is how
LouiseFit gets onto a phone today.

## Install on your iPhone

1. Open the deployed URL in **Safari** (not Chrome — only Safari can install web apps on iOS).
2. Tap **Share**, then **Add to Home Screen**.
3. Launch it from the home screen: full screen, own icon, works offline.

## Design system

Taken from the Stitch project's design system, and used verbatim:

| Token | Value | Used for |
| --- | --- | --- |
| Primary | `#FFB0CD` | focus ring, primary buttons, active tab, study bars |
| Secondary | `#D3BBFF` | study accents, weekly ring, segmented controls |
| Tertiary | `#FFB59C` | "minutes moved" and cardio accents |
| Surface | `#191116` | app canvas, dark theme base |

Type is **Rubik**, self-hosted via `@fontsource/rubik` (latin subset only) so it renders
offline instead of reaching for Google Fonts. The app icon is generated from
`web/public/favicon.svg` in the same palette.

### Interface language

The UI is built to read as a native iPhone app rather than a website:

- **A drawn SVG icon set** (`components/Icon.tsx`, 24px grid, 1.7px stroke, rounded caps)
  instead of emoji, which never render consistently across platforms.
- **iOS inset grouped lists** — hairline separators, 16px inset, chevrons, 54pt rows.
- **Glass chrome**: the header and tab bar are translucent with backdrop blur, and honour
  `env(safe-area-inset-*)` so they sit correctly under the notch and home indicator.
- **Hero rings** for today's goal, the live timer and the weekly target, instead of plain
  progress bars.
- **Bottom sheets** with a grabber, rounded top corners and a spring-in transition.
- Press states, `prefers-reduced-motion` support, 44pt minimum targets, dynamic type via
  relative sizing, and `color-scheme: dark` so native controls match.

## Features

**Home** — greeting with your name and the date, today's focus ring against your daily goal,
weekly totals, quick actions, and recent activity. Tapping any entry opens an editor.

**Study** — live focus timer with start / pause / resume / finish / discard, plus manual session
logging. The timer derives elapsed time from timestamps, so backgrounding the app, locking the
phone or closing the tab never loses time; the screen wake lock is held while a session runs
(iOS 16.4+).

**Sports** — activity picker that switches fields by type: sets × reps for strength work,
duration + optional distance for cardio. Notes, sensible validation, full history.

**Progress** — week-by-week navigation (this week, last week, further back), study and workout
totals, a seven-day bar chart, weekly goal ring, day-by-day breakdown. **All totals are computed
from each entry's date** — there are no hard-coded demo values and no all-time sums pretending to
be weekly ones.

**Profile** — display name, daily goal, reminder toggle with real notification permission
handling, JSON export, and a clear-all-data action behind a confirmation. Data never leaves the
device.

**Editing** — every logged entry can be edited (including its date and time) or deleted with
confirmation. The SwiftUI starter could only ever append.

## What is genuinely implemented vs. limited

Honest list, because faked functionality is worse than none:

- ✅ Persistence via `localStorage`, validated on load, corrupt payloads fall back to safe defaults
- ✅ Date-scoped totals, week arithmetic, timer math — covered by 35 tests (27 pure logic + 8 that render the real app in a DOM: logging, the live timer, edit/delete, persistence)
- ✅ Offline support via a generated service worker (Workbox precache)
- ✅ Edit / delete with confirmation, input validation, export
- ⚠️ **Reminders are not push notifications.** iOS will not let an installed web app fire a
  notification while it is closed without a push server, and no server is invented here. The
  reminder fires the next time you open the app after your reminder time, if you are behind your
  goal. The UI says this in plain words.
- ⚠️ Dark theme only, per the design system's `#191116` surface.
- ❌ No accounts, sync, HealthKit or App Store build. None are faked.

## Development

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # 35 tests (logic + rendered UI flows)
npm run build      # typecheck + production build + service worker
```

Deployment target: Vercel, project root `web/`, framework preset **Vite**.

Icons are generated from `web/public/favicon.svg` with `node scripts/make-icons.mjs`, so the
browser tab and the home-screen icon stay identical.

### Verification I actually ran

- `npx tsc --noEmit` — clean
- `npx vitest run` — 35/35 passing, including DOM tests that mount the app, start
  the timer, watch it reach 01:05, finish the session, edit an entry and delete it
- `npm run build` — production build + service worker generated
- Vercel build of the same commit — succeeded (build log shows `tsc --noEmit && vite build`)

I could not test on a real iPhone from here (no device in this environment), so treat touch feel
and iOS Safari quirks as needing one pass on your phone.

## The native path, later

`ios-native/` contains the SwiftUI starter plus the original refinement brief. It compiles in
Xcode on a Mac (deployment target iOS 17), but it has the known gaps listed in
`ios-native/README.md` — notably `goalMinutes` was never persisted and study totals were all-time
rather than day/week scoped. Both are fixed in the web app, so the web app is the reference
behaviour to port.
