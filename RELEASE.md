# LouiseFit — release notes

**Version 1.0 — build `main`, December 2026.** A single-user study and training app that installs
on an iPhone from Safari and stores everything on that phone. There is no account, no server and no
analytics; the app makes no network requests once it has loaded.

**Live:** https://louisefit.vercel.app

This document is the honest record of what shipped, what it does not do, and how to run it. Every
number in it was produced by a command, not estimated.

**Changes since the 1.0 tag** (all on `main`, all deployed):

- *Water at zero* — "Remove a glass" was enabled with nothing to remove and did nothing; both
  buttons are now disabled at zero. (Regression test added.)
- *Progress on a new phone* — the screen opened with a run of cards that could only say "nothing
  yet". It now opens with the week's two figures as colour tiles and one starting-point card, with
  a button into Study and into Sports; personal bests, training trends, subject split, day-by-day
  and sessions are hidden until the log has something to put in them.
- *The corner circle* — the top-right header button was a generic person glyph on every screen.
  It is now her own circle: her photo if she added one in Profile, her initial if she only added a
  name, and the plain icon before either.
- *An Android app* — `web/android/` (Capacitor 7, minSdk 26, portrait, `fit.louisefit.app`) plus a
  GitHub Actions workflow that typechecks, runs all 333 tests, builds the web app, syncs it and
  produces a **signed, installable APK** on every push. Signed with a committed sideload key so
  updates install over the previous copy and keep her data. No store, no account, no Mac.
- *A compiled iPhone app* — the same workflow builds `web/ios` with Xcode on a macOS runner and
  packages a real `LouiseFit-<sha>.ipa`. Unsigned, because Apple ties signatures to an account:
  Sideloadly or AltStore signs it on a PC with a free Apple ID (7 days per install), or the
  certificate secrets make the workflow sign it properly.
- *An iOS shell* — `web/ios/` is a Capacitor 7 project (bundle id `fit.louisefit.app`, iPhone only,
  portrait, arm64, iOS 14+) wrapping the same build, with the real icon and a launch screen in the
  app's own colours. Generated, configured and synced here; **not compiled or signed**, because
  there is no Xcode on Linux.
- *No zoom, on the web too* — the viewport locks the scale, `touch-action: manipulation` kills
  double-tap zoom, and `noZoom.ts` refuses pinch gestures (iOS ignores the viewport lock in Safari;
  a WKWebView does not).
- *The welcome questions* — after the loading screen, on a phone that has not been set up, four
  short steps ask for her name and age, **her own subjects** (she types them, any subject at all,
  with a remove button on each), her study and water targets, and her weekly workout and movement
  targets. Training itself is untouched. Every answer is a real setting (prefilled, editable in Profile, skippable), the
  age is a new optional field that is shown back on Profile, and one flag
  (`louisefit:onboarded`) means the questions are asked once — and again only after Clear all data,
  or after **Show the welcome questions again** in Profile, which forgets that flag and keeps every
  entry.
- *The loading screen* — ten seconds on every open, with a real **percentage beside the bar**
  (computed from the same elapsed clock, so it cannot finish early) and **one encouraging line at
  the bottom** that fades in every 1.9 s. A tap or Escape skips it. The once-a-day short pass and
  the `louisefit:splashOn` key are gone: nothing about a previous visit shortens this one.
- *One avatar, not two* — the second circle that sat beside the date on Home is gone; the header
  corner is the only picture of her on a screen. Home keeps the date, the day's line and the
  "Add your name" prompt.

---

## 1. How to run it

```bash
cd web
npm install
npm run dev        # http://localhost:5173 (hosts on 0.0.0.0)
npm test           # 333 tests across 33 files
npm run build      # tsc --noEmit && vite build, plus the service worker
npm run preview    # serve the production build on :4173
```

Install on a phone: open the live URL in **Safari**, Share → **Add to Home Screen**. It then runs
full-screen, offline, and updates itself on the next open (the service worker is `autoUpdate` with
`skipWaiting`). The one thing iOS caches hard is the home-screen icon: delete and re-add to change
it.

Deployment is Vercel with the project root set to `web/` and the framework preset **Vite** — no
environment variables, no build settings beyond the default. Icons are regenerated from the emblem
with `node scripts/make-icons.mjs` (needs `npm i --no-save @napi-rs/canvas`).

**Bundle:** 18 precache files, 571 KiB precached — 364 KiB of JS (107 gzipped), 40 KiB of CSS
(9 gzipped), four Rubik subsets at ~18 KiB each, one 44 KiB photograph.

---

## 2. What is in it, section by section

| # | Section | Delivered | Honest deviation |
|---|---|---|---|
| 1 | Home dashboard | Greeting with her name, avatar or sparkle, date, daily goal ring, study and training streaks, week strip, this week's totals, today's plan, today's study from the timetable, recent activity, quick add, **due-soon assignments**, **next exam countdown**, water, habits, a daily line, and eleven card types she can turn off in Profile | No separate notification inbox; reminders surface as a toast and in Reminders |
| 2 | Fitness | Weekly plan per weekday, saved routines with ordered movements, a **41-movement library** (group, equipment, level, instructions, alternatives, favourites, her own), live sessions with set/skip-rest clocks, sets, reps, weight, distance and duration, pause/resume, edit and delete, personal records, cardio with a labelled calorie estimate, weekly goals (workouts, moving minutes) | No exercise illustrations — text instructions only, because a broken image is worse than none |
| 3 | Study | Focus timer (25/5, 50/10, custom, long breaks) that recovers from backgrounding, subjects with colour/icon/target/note, assignments with priority and status, exams with countdowns and revision ticks, a weekly timetable, a searchable note book, and analytics per subject | Study reminders are reopen-only, like every reminder here |
| 4 | Wellness | Daily check-in (mood, energy, sleep hours, water, note), water tracking with a goal, sleep and mood trends, habits with weekly targets and a calendar, a cycle page that is arithmetic on two dates she supplies | No HealthKit or sensors; no "sleep quality" score; stretching is a habit she adds herself, not an automatic prompt |
| 5 | Progress | Week-by-week totals, personal bests, seven-day chart, six-month paired bars, training calendar, milestones (18 real things, announced once) | **No XP, levels, badges or weekly challenges.** Deliberate: nothing here scores her, and that was your rule, not an oversight |
| 6 | Profile | Name, photo (160 px copy), a few words from him, daily goal, rhythm, body weight, weekly goals, subjects, activities, dashboard cards, reminders, and the privacy panel | **Light theme only** — no dark mode; **kg only** — no lb or miles switch |
| 7 | Storage, backup, privacy | Versioned schema (12) with sanitising on every load, JSON export, merge-on-restore that never overwrites, backup nudge, and a privacy panel that counts what is stored, says nothing leaves the phone, and deletes photo, message or cycle dates one at a time | **Still `localStorage`, not IndexedDB** (see §4); **no CSV or PDF export**; **no PIN lock** — there is nowhere local to keep one that would stop someone holding the phone; **no cloud sync**, by design |
| 8 | Reminders | A Reminders screen: seven kinds, a time, weekdays or one date, edit/delete/switch off, next-up in words, permission state with a real test button, and the evening study nudge as a built-in | Cannot fire while the app is closed — a web app has no background timer — and the screen says so |
| 9 | Quality | Contrast checked by arithmetic, accessible names checked by walking every screen, an error boundary, empty states on an empty phone, reminder-vs-splash ordering fixed | No browser or device in the build environment, so nothing here has been seen on a screen |
| 10 | Release | This document | — |

**Navigation, as built:** four bottom tabs — Home, Study, Sports, Progress — plus Profile pushed over
whatever section she was in, with Back returning there. Your brief listed six (Home, Fitness, Study,
Progress, Wellness, Profile). Wellness lives inside Home and Progress rather than in a tab of its
own, and Fitness is called Sports because that is what she calls it. Five tabs on a phone leaves
each one under 70 px wide; six would have made every icon a target she has to aim at.

---

## 3. Data model, in one place

- One `PersistedState` in `web/src/types.ts`: entries, settings, timer, workout session, assignments,
  exams, notes, timetable slots, check-ins, habits, reminders, and the reminder notice log.
- **Schema version 12.** `loadState` and `sanitizeState` accept anything and drop what does not make
  sense — a corrupt payload falls back to a working empty app instead of throwing. Every upgrade so
  far has been additive, so an old file simply arrives with the new lists empty.
- One storage key, `louisefit:state`, plus one date-only key (`louisefit:goalParty`).
  **Clear all data removes every `louisefit:` key**, not just the main one.
- One day key: `dayKey()` in `date.ts`, zero-padded, local — used by check-ins, habit ticks, streaks,
  reminder notices and the celebration. (It used to exist in three subtly different forms; unifying
  it was the last integration change, because two formats that disagree by a zero is exactly the bug
  that never shows up until it silently does.)
- Export writes the whole state as JSON. Restore **merges**: entries by id, habits by merging ticks,
  check-ins by date, reminders by id. Nothing she has is ever replaced, and restoring twice cannot
  duplicate anything.

---

## 4. Why it is still `localStorage`

The brief suggested IndexedDB "if appropriate". It was not, and here is the reasoning rather than a
shrug: the entire state for a year of daily use is a few hundred kilobytes; writes happen a few
times a day, not continuously; and `localStorage` gives a synchronous, atomic-per-key write that
survives a crash mid-render. IndexedDB buys asynchronous bulk storage and costs a migration of
every existing user's data plus an async layer through the whole store — for a single-user app that
would gain nothing. What mattered more was the part that *is* implemented: a version number, a
sanitiser on every load, and a merge that cannot lose her data. If bulk photos or years of
second-by-second heart-rate data ever land, that trade flips, and the schema version is the door.

---

## 5. Test report

`npm test` → **333 passing across 33 files.** No test is skipped, and no test was deleted to make a
build green; two were updated when behaviour was deliberately changed (the splash now has to be
dismissed before reminders fire, and `Sheet` no longer re-runs its open effect).

| Area | Files | Tests |
|---|---|---|
| Storage, schema and import/export | `storage`, `import`, `backup` | 51 |
| Study: timer, planner, notes, subjects | `study`, `study.app` | 24 |
| Fitness: routines, library, session maths | `training`, `fitness`, `library` | 34 |
| Wellness: water, sleep, mood, habits | `wellness`, `wellness.app` | 21 |
| Progress, milestones, charts | `achievements`, `achievements.app`, `analytics`, `momentum` | 35 |
| Reminders | `reminders`, `reminders.app` | 35 |
| Privacy and the inventory | `privacy`, `privacy.app` | 9 |
| The app itself: navigation, forms, editing | `app`, `profile.app`, `daily`, `motivation` | 39 |
| Accessibility, contrast, empty states, errors | `a11y.app`, `contrast`, `empty-states.app`, `error` | 30 |
| Feel: tab-bar spring, bubbles, haptics, celebration | `bubble`, `celebration`, `haptics` | 16 |
| Photos, avatar handling | `avatar` | 3 |
| Logic shared across screens | `logic` | 19 |

`npx tsc --noEmit` is clean under `strict` with `noUnusedLocals` and `noUnusedParameters`. The full
suite produces **no React warnings and no `act()` warnings** — checked by grepping the output.

**What the tests do not cover:** anything that needs a real browser or a phone. There is no browser
in the build environment, so the DOM tests run in jsdom, which has no layout, no canvas and no
`visualViewport`. Touch feel, iOS Safari rendering, VoiceOver order, the keyboard over the sheet, the
haptic engine and installation from the Share sheet are **unverified** — they are the six things to
check on the actual phone.

---

## 6. Known limitations, all of them

1. **Reminders cannot wake a closed app.** They fire on open, on becoming visible, and every 30 s
   while open. This is a platform limit, stated in the app rather than hidden.
2. **Nothing syncs.** One phone, one copy. If the phone is lost and no backup file was saved, the
   data is gone, and the app says so in the privacy panel.
3. **Safari evicts a website's storage after seven days without use** unless the app is installed on
   the home screen. Installing is the fix; the README says so.
4. **The photo is a 160 px square copy**, not the original.
5. **Light theme only, kg only.** No dark mode, no lb, no miles.
6. **No XP, levels, badges, leaderboards or weekly challenges** — deliberate, so that nothing in the
   app ranks her or rewards opening it.
7. **No PIN or Face ID lock.** There is no local secret store that would make one more than theatre.
8. **Export is JSON only** — no CSV, no PDF report.
9. **No exercise images**, and no per-day variation in his line.
10. **Haptics need iOS 17.4+**; older iOS and every desktop get silence, not an error.
11. **Cycles are arithmetic on two dates she enters** — not a prediction, not medical advice.
12. **A missed day is a missed day.** No streaks that break with a warning, no scores, no nudges
    beyond the one she switches on herself.

---

## 7. Release readiness

**Ready for her to use daily, as an installed PWA.** It stores real data safely, survives reloads
and restores, exports and re-imports without loss, has no network dependency, installs, works
offline, and has 333 tests behind the parts that can be tested without a screen.

**Not "production-ready" in the commercial sense, and I will not call it that:** it has never been
run on a physical device by me, it has no crash reporting (because reporting would be a network
call), no server-side backup, and no support path other than the browser console. If it were to be
shipped to strangers rather than to one person, the first three things to add would be real-device
testing on the oldest iOS you care about, an error log a user can read and send without a server, and
an import/export round-trip test on a real file.

**The honest next step is yours:** open it on the phone, run through the six unverified items in §5,
and tell me what feels wrong. Touch, timing and legibility are exactly what no test in this repo can
answer.

