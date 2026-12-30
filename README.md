# LouiseFit

A study and training tracker for students and young athletes — five sections (Home, Study,
Sports, Progress, Profile), a live focus timer, and real persistence.

LouiseFit ships in two forms:

| Path | What it is | Status |
| --- | --- | --- |
| `web/` | Installable PWA (React + Vite). Runs on any iPhone today. | **Working, tested, deployable** |
| `ios-native/` | Original SwiftUI starter, kept for a future native build. | Source only — needs Xcode on a Mac |

**Release notes, the full test report and the honest limitations list live in
[`RELEASE.md`](RELEASE.md).**

The web app is the shipping path. A native iOS build cannot be produced without macOS + Xcode,
and a signed app cannot be installed on an iPhone without a desktop to sign it, so the PWA is how
LouiseFit gets onto a phone today.

## Install on your iPhone

**The quick way, no Mac needed.** This is a real installable app, not a bookmark:

1. Open the deployed URL in **Safari** (not Chrome — only Safari can install on iOS).
2. Tap **Share**, then **Add to Home Screen**.
3. Launch it from the home screen: full screen, no address bar, own icon, works offline.

It runs on iPhone 12 and above (and any iPhone on iOS 16.4+, which is what the app's features and
its manifest assume). Two details are set specifically so it does not behave like a web page:
**it cannot be zoomed** — no pinch, no double-tap zoom, no automatic zoom into a focused field
(the viewport locks the scale, `touch-action: manipulation` kills double-tap, and `noZoom.ts`
refuses the pinch gestures that iOS deliberately ignores a viewport lock for) — and the status bar
area is respected with `env(safe-area-inset-*)` so nothing slides under the notch.

Updates land on their own. The service worker is generated with `skipWaiting` and `clientsClaim`
(`registerType: 'autoUpdate'`), so a new build takes over on the next open instead of waiting for
every tab to close. The one thing iOS *does* cache hard is the home-screen icon: to pick up a new
one, delete the icon and add it again.

## If a phone shows a blank screen

`index.html` carries a small script that runs before the app bundle: if the bundle never mounts —
a cached copy of an old deploy, a file that failed to arrive, an error before React starts — it
shows a panel with **Clear the old copy and reload** (deletes the caches and unregisters the service
worker, nothing else) and **Try again**. Safari on a phone has no console, so without this a bad
cache is a dead end. It never appears over a working app, and it never touches her entries.

## The install card

The web app opens with one card above the tab bar: **Download**, and a way to say no. What that tap
does depends on what the browser actually allows, and nothing is claimed beyond it:

- **Android, Chrome-based:** the browser's real install prompt. One tap, the icon lands on the home
  screen, and the card never comes back.
- **iPhone, Safari:** the three taps Safari insists on — Share, Add to Home Screen, Add — put on
  screen with the share glyph. No page can press those buttons for her, so it does not pretend to.
- **Other Android browsers:** the menu route (⋮ → Add to Home screen), plus a link to the APK.
- **Desktop, or already installed:** the card is not shown at all.

"Not now" is remembered in `louisefit:installDismissed`, so it never nags twice. While the card is
up, the page keeps clear of it.

## The iPhone app (compiled by GitHub, signed with her Apple ID)

The Xcode project is compiled on GitHub's macOS runners — no Mac of your own is needed to *build*
it, and no store is involved anywhere.

1. GitHub → **Actions** → **Native apps** → the newest green run → **Artifacts** →
   `LouiseFit-iOS`. Unzip it to get `LouiseFit-<commit>.ipa`.
2. On a **Windows PC or a Mac**, install [Sideloadly](https://sideloadly.io) (or AltStore), plug the
   iPhone in, drop the `.ipa` in, and sign in with any Apple ID — a free one is fine.
3. The app installs to the home screen and runs for **7 days**; after that, repeat step 2. A paid
   Apple Developer account removes that limit and lets the workflow sign the `.ipa` itself.

Apple will not run unsigned code, so that signature is the one thing that cannot be automated away
without an Apple account. Everything before it — compiling, archiving, packaging — happens on the
runner. With `IOS_CERT_P12_BASE64`, `IOS_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64` and
`IOS_TEAM_ID` set as repository secrets, the workflow compiles *and* signs, and the artifact installs
directly for as long as the certificate lasts.

The app itself: `fit.louisefit.app`, arm64, minimum iOS 14.0, portrait only, fullscreen, the opaque
app icon and the blush launch screen at 1170×2532.

## The Android app (an APK you install by hand)

The Android side needs no Mac, no store, and no developer account: GitHub builds the APK, she
downloads it on the phone and opens it.

1. GitHub → **Actions** → **Android APK** → the newest green run → **Artifacts** →
   `LouiseFit-APK`. Unzip it to get `LouiseFit-<commit>.apk`.
2. Send that file to the Android phone (Drive, USB, WhatsApp to herself — anything).
3. Open it. Android asks once for **Install unknown apps** for whichever app opened the file; allow
   it, tap **Install**.

`web/android/` is a Capacitor 7 project around the same build: **minSdk 26** (Android 8 and up,
which is every phone that can run it comfortably), `targetSdk 35`, package `fit.louisefit.app`,
portrait-locked, keyboard resizing the page instead of covering it, the real emblem as the launcher
icon (adaptive icon with a safe-zone foreground, plus the round one), the app's blush launch screen,
and the status bar in the app's own colour.

**Signing:** releases are signed with `web/android/keystore/sideload.p12`, a self-signed key
committed on purpose and documented in that folder. The same key on every build is what lets a new
APK install *over* the old one and keep her data. It is for sideloading only — never for the Play
Store. The web app itself never asks for the network: the manifest's only permission is the one
Capacitor's own WebView declares.

The workflow runs `npm ci`, the typecheck, all 333 tests, the web build, `cap sync`, then Gradle;
the APK is uploaded as an artifact on every push to `main` and attached to a release when a `v*` tag
is pushed.

## The native app (Xcode project)

There is also a real iOS shell in `web/ios/` — **Capacitor 7** wrapping the same build in a
WKWebView, so it can be run on a device and submitted to the App Store rather than installed from
Safari. Bundle id `fit.louisefit.app`, iPhone only, portrait only, `arm64`, deployment target
iOS 14, app name **LouiseFit**.

```bash
cd web
npm install
npm run ios:sync   # vite build, then copy dist + plugins into web/ios
npm run ios:open   # opens web/ios/App/App.xcworkspace in Xcode (on a Mac)
```

Then, in Xcode: pick the **App** target → *Signing & Capabilities* → choose your Apple ID team
(a free account signs a build that runs on your own iPhone for seven days; the paid Developer
Program is what TestFlight and the App Store need) → select your iPhone → Run. For the App Store:
*Product → Archive*, then *Distribute App*.

What is already done in the shell, so a build does not look like a web page that got wrapped:

- **No zoom at all.** A WKWebView honours `user-scalable=no`, so the page cannot be pinched even
  before `noZoom.ts` runs.
- **Springboard icon** generated from the same emblem as the app (`scripts/make-icons.mjs` writes a
  flattened, alpha-free 1024 icon — App Store Connect rejects alpha), and a **launch screen** in
  the app's own blush field with the emblem in the middle, so there is no white flash and no
  Capacitor artwork anywhere.
- `ITSAppUsesNonExemptEncryption = false` (the app encrypts nothing and talks to nothing), portrait
  only, `UIRequiresFullScreen`, fitness category.

**What is honestly not done:** this repository was built and tested on Linux, where Xcode and
CocoaPods do not exist. The Xcode project is generated, configured and synced with the current web
build, but it has **not been compiled, signed or run on a device** here, and no App Store build
exists. That step needs a Mac.

## Design system

Brand hues come from the Stitch design system; the layout language follows the fitness-app
reference the owner picked.

| Token | Value | Used for |
| --- | --- | --- |
| Primary | `#FFB0CD` | **the accent** — buttons, active tab pod, today marker, rings, bars, pastel cards |
| Secondary | `#D3BBFF` | lavender pastel cards, study accents, ring alternative |
| Tertiary | `#FFB59C` | training-time accents and pastel cards |
| Surface | `#FDEEF4` | blush app canvas |
| Elevated | `#FFFFFF` | white cards, sheets and groups above the canvas |
| Ink | `#3B1F2E` | body text — warm plum, never pure black |
| Accent ink | `#4A1029` | text sitting on the pink accent |
| Accent strong | `#BD3270` | the accent when it has to read as small text on near-white |

The **light** palette (`#FDEEF4` canvas, white cards) is the current one: soft, warm and
unmistakably hers. The earlier plum-black night pass (`#191116`) and, before that, a borrowed
acid lime (`#D8FA6B`) from the reference are both gone — the hues belong to the Stitch design
system and only the *layout* was borrowed from the reference.

Pastel cards keep **dark plum type** (`#341826`), which is what gives the layout its punch:
big pastel blocks with a small dark label and a huge number. On the blush canvas the pastels
are a touch stronger than the background so they still separate.

### Liquid glass

Surfaces are translucent panes rather than filled rectangles:

- **One recipe.** `--glass-blur` (22px blur, 170% saturation), a `--glass-fill` white at 42%,
  a `--glass-edge` rim, and `--glass-spec` — a 1px specular line along the top edge and a
  faint warm rim along the bottom where the light leaves. `.card`, `.group`, `.icon-btn`,
  `.btn--secondary`, `.week__btn`, the sheet and the tab bar all use it.
- **The canvas reads through.** The three ambient blobs behind the content survive as soft
  colour inside the cards, which is the whole point of the treatment; a card in the top-left
  corner is warmer than one at the bottom.
- **Specular, not flat.** The floating pill and the sheet carry an extra radial highlight
  across their top curve. The primary button, the toast and the active tab get a gloss band
  over their pink.
- **Pastels stay opaque.** The pastel cards are the solid objects in the hierarchy — glass
  everywhere would flatten them. They gain a white rim and a lit top edge instead.
- **Where blur is deliberately absent.** Chips and the segmented control sit inside panes that
  are already blurred and scroll horizontally; a blur per chip is a known iOS jank source for
  no visual gain, so they get the fill and the spec only.
- **Fallback.** `@supports not (backdrop-filter: blur(1px))` turns the translucent fills
  opaque, so an engine without backdrop-filter gets clean white cards instead of a washed-out
  smear.

### Depth

The screens are not flat colour blocks:

- **A photograph** — `web/public/media/petals.jpg`, a close-up of pale rose petals and silk,
  sits under the pink wash on the home hero card. Generated for this project (not stock), 44 kB,
  compressed to 1100 px wide and precached for offline. The gradient above it is translucent,
  so the type still sits on ~90 % pink and the contrast figures above still hold. It is
  generated art, not a stock photo, and it is referenced in exactly one place
  (`styles.css`, the hero rule) — swapping in a photo of your own is one file with the same
  name and crop, and nothing else needs to change.
- **Corner bloom** — every pastel surface carries a soft white radial in its top-right, which
  is what makes the cards read as lit objects rather than fills.
- **Film grain** — a 3 % `feTurbulence` layer over the whole app (inline SVG data URI, no
  request). Invisible as texture, but it stops the blush canvas looking like an empty div.
- **Layered rose shadows** and a 1 px white gloss along the top edge of pastel cards, buttons,
  the today capsule and the active tab.
- **Type scale** — hero number 46 px, stat numbers 35 px, screen titles 34 px, tighter tracking.

Type is **Rubik**, self-hosted via `@fontsource/rubik` (latin subset only) so it renders
offline instead of reaching for Google Fonts.

## The logo

The mark is hers: a glass vessel holding an emblem that morphs between an **open book**
(Study) and a **dumbbell** (Sports) — dual activity rings outside, gull-wing pages that fold
into weight plates, the book spine becoming the grip bar, and a rose bookmark that only exists
on the study side.

- `web/src/components/emblem.ts` — the emblem, drawn on canvas from the owner's design.
  `drawEmblem(ctx, size, morph, time)` where `morph` runs 0 (book) to 1 (dumbbell). Pure
  drawing code: it has no React and no DOM beyond the canvas context, so it can be rendered
  outside the browser (see below).
- `web/src/components/Splash.tsx` — the loading screen. The vessel springs between the two
  halves on its own every 2.8 s with a sparkle burst, the wordmark reveals letter by letter
  and the Study/Sports pill slides with the morph. **Ten seconds on every open**, then it fades
  ~0.4 s and unmounts — nothing is remembered between visits, so no open is shortened. Beside the
  bar a
  **percentage counts up from 0 to 100**, and along the bottom one encouraging line fades in every
  1.9 s. Both are honest: the number is computed from the same elapsed clock that drives the bar,
  so it reaches 100 only as the screen goes, and the lines make no promise the app can't keep.
  A tap or Escape skips it at any point.
  A loading bar fills across exactly that window, in the wordmark's rose→violet gradient; its
  width is driven from elapsed time rather than a CSS transition, so it stays accurate when
  the tab is throttled and under `prefers-reduced-motion` (where transitions collapse).
  A tap (or Escape) skips it. Reduced-motion users get the same logo held still for the same
  time.
- `web/src/components/Logo.tsx` — the mark in the header: 32 px, and alive. It springs between
  book and dumbbell on the same 2.8 s cycle at ~30 fps (60 buys nothing at 32 px), sits in the
  header on **every** screen so it never vanishes when she changes tabs, and holds still for
  `prefers-reduced-motion`. Below 44 px the rings, page lines and shadow drop out and the
  artwork scales up, because a 10 px canvas shadow at that size swallows the whole shape.
- `web/public/icon-{512,192,180}.png` and `favicon.png` are rendered **from the same code**, so
  the home-screen tile can never drift from the splash.

Icons: `npm i --no-save @napi-rs/canvas && node scripts/make-icons.mjs` (esbuild bundles the
TypeScript emblem so Node can draw it). The PNGs are committed, so a normal build never needs
the canvas package.

### Interface language

- **Floating pill tab bar** — a centred, frosted white capsule of four circular buttons (Home,
  Study, Sports, Progress). Icon-only, with screen-reader labels preserved.
- **The bubble** — the pink pill behind the active tab is a real spring, not a background
  colour: **stiffness 460, damping 22**, deliberately under-damped. Measured in a headless
  simulation, a 52 px hop overshoots **12 %** and settles in **0.62 s**, and the numbers come
  out within 0.01 s at 60 Hz and 120 Hz.
- **It is a liquid, not a pill.** Two springs, not one. The body follows at 460/22; a second,
  much softer spring (**150/13**) drives a blurred trail behind it, which is why the shape
  smears after the touch instead of tracking it. During a single hop the trail sits up to
  **32 px** behind the body and stretches to **1.74×** its width. The body itself stretches
  with velocity, leans into its direction of travel, and — on release — rings with a decaying
  wobble (amplitude from the speed it was let go at, ~6 % scaleY, ~24 rad/s, halving every
  115 ms) before it settles.
- **It resists being pulled.** A **16 px dead zone** — the bubble stays on its tab until you
  have dragged that far — then progressive give (`d − d²/(d + 520)`, slope 1 at the start and
  falling away), so the bar always feels heavier than the finger: 16 px of drag moves it 0,
  40 px moves it 22.9, 100 px moves it 72.3. Past either end there is a second rubber band —
  10 / 20 / 40 / 80 px of finger past the edge buys 6.9 / 10.5 / 14.2 / 17.3 px. Releasing
  always snaps home to the nearest tab.
- **The resistance is visible.** Strain is measured from what the bubble is *refusing* — the
  pull banked against the dead zone plus every pixel the resistance swallowed — not from raw
  distance. So it swells while you fight it and stays slim while travelling: 16 px of drag
  stretches it to 13 % (54.4 px wide) without moving it at all, 68 px gives 17 %, and a
  full-length yank peaks at the 34 % cap (64.3 px). The body squashes to compensate, leans
  toward the finger, and leaves the blurred trail up to 32 px behind.
- **Haptics**, three per interaction: a light tick on touch-down, a tick for every tab rim the
  bubble crosses mid-drag (so a pull has a ratchet), and a **strong double knock** on release.
  Android gets `navigator.vibrate`; iOS has no Vibration API at all, so it uses the Taptic
  Engine via a 1 px invisible `<input switch>` toggled inside the gesture (Safari 17.4+).
  Engines and desktops that can do neither get silence, not an error.
- **Profile is not a tab.** It opens from the round button in the header's top-right corner and
  closes from the chevron that replaces it, so the bar carries only the four sections she uses
  daily. The section she opened it from stays lit underneath, and Back returns her there.
- **Pill filters** for subject and activity selection — pale pink pills on the canvas, the
  selected one filled with brand pink — plus a pink segmented control for session length.
- **Week strip** — Mon–Sun with the day number, today in a pink capsule, days with logged
  activity marked.
- **Donut + legend** for today's balance and the weekly target, instead of a bare progress bar.
- **Pastel stat cards** with an oversized number and a one-line hint.
- **Wordmark** — the animated emblem and "Louise*Fit*" (with "Fit" in the rose accent) sit at
  the top of every screen, above that screen's title. The name is also in the document title,
  the manifest and the app icon, so the installed app never shows up as an unnamed tile.
- **Drawn SVG icon set** (`components/Icon.tsx`, 24px grid, 1.8px stroke) — no emoji anywhere.
- **Bottom sheets** with a grabber and a spring-in transition; 44pt+ targets throughout;
  `prefers-reduced-motion` respected; `env(safe-area-inset-*)` under the notch and home bar.

## Features

**The welcome questions** — after the loading screen, on a phone that has not been set up, four
short steps ask for her name and age, then **her own subjects** (typed, not picked from a list),
then her study goal and water target, then her weekly workout and movement targets. Every answer
is a real setting the app already uses, prefilled with the current defaults, editable afterwards in
Profile, and skippable in one tap. Nothing is scored and nothing leaves the phone. The answers are remembered with one flag (`louisefit:onboarded`), so the
questions are asked once — and again only after **Clear all data**, which removes the flag with
everything else, or after **Show the welcome questions again** in Profile, which forgets only the
flag and keeps every entry.

**Home** — the greeting and her name in the header, an initial in place of a photo, the date, one
sentence chosen by the day, today's focus ring against the daily goal, separate study and training
streaks, this week's totals, today's planned routine with a way into it, the week strip, and recent
activity. **+ Quick add** in the recent card logs a session in two taps. Every card except the focus
ring can be turned off in Profile → Dashboard; the choice is stored with everything else.

**Study** — live focus timer with start / pause / resume / finish / discard, plus manual session
logging. The timer derives elapsed time from timestamps, so backgrounding the app, locking the
phone or closing the tab never loses time; the screen wake lock is held while a session runs
(iOS 16.4+).

**Study — the four views.** *Focus* is the timer plus a **Subjects** list: each subject gets a
colour, an icon, an optional weekly minute target and a one-line note, and every session she logs
counts towards it. *Work* holds **assignments** (title, subject, deadline, low/normal/high priority,
not started / in progress / done, an open-vs-done filter and a tick that timestamps the moment she
finished) and **exams** (date, optional time, a revision topic list with a tick each, and a done
flag once it is over). *Plan* is a **timetable** — as many weekday slots as she wants with a start
and end time — plus today's slots and the week's planned minutes against what she actually studied.
*Notes* is a searchable notebook, per subject, that can be tied to the session it came from.

**Pomodoro, really done** — the focus ring fills to her chosen block (25 / 5, 50 / 10, 15 / 3, or her
own numbers in Profile → Focus timer). When the block is full the card says so, offers the break,
fires one notification if she has allowed them, and counts the break down from a stored end time —
so the break survives a locked phone too. A long break comes round every *n* blocks, and going back
to focus ends the break. Starting a block always clears a break that was left running.

**Study counts on Home and in Progress** — Home shows today's timetable, what is due in the next
three days and the next exam's countdown (each switchable in Profile → Dashboard), and Progress adds
a per-subject donut for the selected week, the month's total, active days out of 28, and a ten-week
heatmap shaded against her own busiest day rather than a target.

**Wellness & habits** — one check-in a day, all of it optional: mood and energy on a five-word
scale, how long she slept, glasses of water, and a line of notes only if she wants to. Progress
keeps the last fourteen days of mood as dots with the gaps left visible, the average mood and sleep
over that window, and last night on its own. **Water** is a row of glasses on Home and in Progress
that fills as she taps — a goal in Profile, never a rule. **Habits** are counted as days per week
rather than a streak, so a missed Tuesday is a Tuesday: each one shows its seven days, holds its
target, and says "3 of 4 this week". Home lists only the ones still open today, and ticking one
there removes it from the list. The **cycle** page is off unless she turns it on; when it is on it
counts days from her own start date and expected length and says nothing about how she will feel.

**Sports** — activity picker that switches fields by type: sets × reps (+ an optional working
weight) for strength work, duration + optional distance for cardio. Notes, sensible validation,
full history.

**Exercise library** — 40 movements across six groups, each with the muscle it is for and what else
it works, the equipment it needs, a difficulty, one line to remember and two steps to do it, plus a
named alternative and a starting set/rep. Search by name, muscle or equipment; filter by group,
equipment and level; star the ones she actually uses; add movements of her own. No images, because a
stock photo of someone else is not more useful than the words and a broken image link is worse than
none.

**Routines** — save the session she keeps repeating once: a name, the moves, sets, reps, weight and
rest for each, picked from the library or typed in herself. Routines can be reordered, duplicated and
deleted, and a session started from one walks through its movements in order. A saved routine then starts in one
tap, carrying its own set target and rest length into the live session. Routines can be edited or
deleted, and each one can be put on a weekday in **This week's plan**. A list of what she did last
time sits under the activity picker with a specific next target ("Last time 3 × 12 at 20 kg — go for
13 reps, or 22.5 kg") rather than a vague push.

**Personal bests** — heaviest set, most reps, furthest distance and longest session, worked out from
the entries every time rather than stored, so deleting an entry honestly removes its record. Beating
one is announced once, when she saves.

**Movement by movement** — a session started from a routine names the movement she is on, counts
that movement's own sets, takes its weight and reps, and moves on by itself when the last set is
ticked. Finishing records each movement separately, and Progress keeps a per-movement history with
her last numbers and her best weight.

**Goals and an estimate** — weekly workout and moving-minute targets with progress against them, and
on a cardio session a calorie figure labelled as an estimate — the MET maths, her weight from
Profile, nothing invented. With no weight on file it says so instead of guessing.

**Live training** — "Start a live session" turns the Sports card into a session that talks to her
while she works. A ring counts the sets she planned, each tap ticks one off and starts a **60 s
rest** with a countdown and the option to skip it. A line of encouragement sits under the clock and
changes as she goes: general while there is work left, "One set left. Make it the good one." when
there isn't, "Rest is part of the work." while she waits, and her name — if she has entered one —
on the opening line. Elapsed time comes from timestamps like the study timer, so locking the phone
or pocketing it costs nothing; the session survives a reload. Finishing writes the entry with the
real duration and the sets she actually did, not the ones she planned.

**Progress** — week-by-week navigation (this week, last week, further back), study and workout
totals, personal bests, a seven-day bar chart, weekly goal ring, day-by-day breakdown, and a
**training calendar** — six Monday-first weeks per month, with a dot for trained and studied and a
ring on the days she planned a routine. **All totals are computed
from each entry's date** — there are no hard-coded demo values and no all-time sums pretending to
be weekly ones.

Opened before anything is logged, Progress leads with the week's two figures as colour tiles and
one **starting-point card** that says plainly that everything is zero and offers the two buttons
that change it. The sections that could only read "nothing yet" — personal bests, training trends,
subject split, day-by-day, sessions — are held back until the log has something to put in them, so
a new phone never gets a scroll of dead cards.

**Milestones** — eighteen statements of things that actually happened, from "First session" to
"Fifty workouts", "Forty-two kilometres" and "A habit kept". They are worked out from the log every
time Progress opens, not stored and not awarded for anything she did not do: delete the entry behind
one and the badge goes with it. Three unearned ones sit under them with how far along she is, and
there is no expiry and no points — nothing here can be lost. A milestone she has not been told about
yet is announced once, on Progress, with one button to acknowledge it.

**Long view** — six calendar months of study and training as paired bars, her biggest study month in
words, and the totals that only exist because she logged something: every study minute, every
workout, every hour moved, every kilometre, the days with anything on them, the longest run of days
she has ever had, and habit weeks met. The all-time figures are recomputed from the entries, so
there is no separate number that can drift.

**Hers** — a photo (picked from the library, centre-cropped, shrunk to 160 px and kept as part of
the same local state, so it never goes near a server), her name with a live preview of how the Home
greeting will read, and a few words from him that can replace the day's line on Home. When no name
has been entered Home asks for one instead of guessing, and the avatar is a sparkle rather than an
invented initial.

**Privacy** — a card in Profile, above "Your data", that says in plain words where everything
lives: no account, no server, no analytics, no crash reporting, no tracking script, and no network
request at all once the app has loaded (the reason it works in flight mode). Under it,
**What is on this phone** counts what is actually stored right now — study sessions, workouts,
sessions with a note, days checked in, habits, assignments, exams, notes, timetable slots,
subjects, routines, reminders — and marks her name, photo, message and cycle dates as saved or not
entered. **Where it lives** names the storage key and the two small keys the app also writes — one
date, and the flag that remembers the welcome questions were answered (which reminders have been
shown is kept inside the main entry, not in a key of its own). Three
buttons under **Delete just this** clear the photo, the message on Home or the cycle dates
**one at a time**, leaving every entry, her name and everything else intact — the alternative to
the all-or-nothing "Clear all data". It also admits what it cannot promise: the app is not
separately password-protected, an exported backup is unencrypted JSON, and clearing website data
loses the only copy.

**Reminders** — a screen of their own, opened from Profile, holding every reminder in the app:
the evening study nudge as a built-in (switch plus time, and it only speaks if she is behind her
goal) and as many of her own as she wants, each with a kind (workout, study, assignment, exam,
habit, water, something else), a title, a time, and either weekdays or a single date. Rows show
"Weekdays · 6:30 pm", switch off without being deleted, and delete on a second tap. **Next up** is
written in words ("tomorrow at 7:00 am"), and the notification card is honest about permission:
allowed, blocked (with where to unblock it on an iPhone), unsupported, or not asked yet — plus a
**Send a test** button so the permission is checkable rather than mysterious.

**Profile** — display name, daily goal, the focus/break/long-break rhythm, a way into Reminders,
JSON export, and a clear-all-data action behind a confirmation. Data never leaves the device.

**Editing** — every logged entry can be edited (including its date and time) or deleted with
confirmation. The SwiftUI starter could only ever append.

## What is genuinely implemented vs. limited

Honest list, because faked functionality is worse than none:

- ✅ Persistence via `localStorage`, validated on load, corrupt payloads fall back to safe defaults
- ✅ Date-scoped totals, week arithmetic, timer math, and the tab-bar bubble's entire feel — the
  dead zone, the give curve, the strain table and the rubber band are pinned by tests in
  `bubble.test.ts`, so the numbers quoted in this file can't silently drift.
- ✅ Offline support via a generated service worker (Workbox precache)
- ✅ Edit / delete with confirmation **and undo** (the toast holds it for 5.2 s), input
  validation, export
- ✅ **Restore from a backup** — the JSON file can be loaded back in. It *merges*: entries are
  matched by id, so restoring twice can't double anything, and anything logged after the backup
  survives. Nothing she has is ever replaced.
- ✅ **Goal celebration** — when the day's study passes the goal, her mark throws its own
  particle burst across the screen (the same `spawnBurst` the logo uses for its flip), once a
  day. Silent for `prefers-reduced-motion`.
- ✅ **Backup nudge** — export remembers when it last ran and Profile asks again only after a
  month, or once there are three entries and no backup has ever been taken. A `localStorage` key
  is the only copy of the log.
- ✅ **Her own subjects and activities.** "Other" in the subject list becomes a name she types
  once, and it stays as a chip. Sports has a "+ Yours" chip that asks what she calls it and how
  she logs it (time or sets), and that choice sticks when she edits the entry later.
- ✅ **Backdated logging.** Every form has a `When` field, so a run from Tuesday is entered on
  Tuesday instead of being logged today and edited backwards.
- ✅ **Momentum.** A streak (today still counts as unbroken until midnight — showing 0 at 9 am
  would be a lie), her best run ever, an eight-week study chart and all-time totals, on Progress.
- ⚠️ **The keyboard is handled, not witnessed.** The entry sheet is bottom-anchored, so it
  publishes the keyboard's height via `visualViewport` as `--kb` and rides above it. That is the
  standard fix for iOS, where the keyboard covers the page instead of resizing it — but I have no
  iPhone here, so this is the first thing to check on yours.
- ⚠️ **Haptics need iOS 17.4+.** There is no Vibration API on iOS at all; the Taptic Engine is
  reached by toggling a 1 px invisible `<input switch>` inside the gesture. Older iOS and every
  desktop get silence rather than an error.
- ⚠️ **The live prompts stop when the app stops.** They loop in the app, not through the phone's
  notifications: with the screen locked iOS will not deliver anything, so she gets the clock right
  and the words when she looks. Everything is timestamped, so nothing is lost — it just waits.
- ⚠️ **Reminders are not push notifications.** iOS will not let an installed web app fire a
  notification while it is closed without a push server, and no server is invented here. One
  runner, mounted over every screen, checks the clock every half minute while the app is open and
  once more the moment it opens — so a reminder whose time passed overnight is waiting, and one
  that comes due mid-session arrives without a reload. Inside the app it is always a toast; the
  system notification is a bonus when the permission is granted. Each fires once a day and that is
  recorded, so a reload cannot repeat one. The screen says all of this in plain words, including
  that the phone's own time zone governs the times.
- ✅ **Reminders she owns.** Seven kinds, a time, weekdays or one date, edited and deleted in
  place, with the next one written in words. The due-check is a pure function (`reminders.ts`) and
  the only place a notification is raised is one runner mounted over every screen — so there is no
  second, quieter reminder system hiding in a component.
- ✅ Light only, on purpose: the blush canvas is the design. `color-scheme: light` is pinned so
  native pickers and the date/time wheels don't flip to dark under a dark-mode phone.
- ⚠️ **Wellness is what she types in, nothing more.** There is no HealthKit, no watch and no
  sleep sensor: sleep hours and mood are hers to enter. The cycle page is arithmetic on two numbers
  she supplies — it does not predict symptoms and it is not medical advice.
- ⚠️ **The photo is a phone-sized copy, not the original.** It is cropped square and shrunk to
  160 px before it is stored, so the log keeps room; a file that cannot be shrunk (no canvas) and is
  too big is refused with a reason rather than quietly filling the storage.
- ⚠️ **Milestones are statements, not a score.** No points, no levels, no leaderboard, no
  achievements for opening the app — eighteen real things and the three nearest to being reached.
  Anything that would rank her against somebody else was left out on purpose.
- ⚠️ **Study reminders are still reopen-only**, like every other reminder here: an exam
  countdown is visible whenever she opens the app, but it cannot wake her phone.
- ⚠️ **Her school work starts empty on purpose.** No subjects, exams, assignments, timetable or
  notes are seeded — she adds her own, and everything works (and says something sensible) while
  it is empty.
- ⚠️ **The privacy card is a mirror, not a lock.** It counts and describes what is stored and can
  delete three sensitive things individually — but anyone who can unlock the phone and open the
  browser can read the log. There is no passcode, because there is nowhere local to keep one that
  would actually stop someone holding the phone. The claim it does make is narrow and checked by a
  test: no `fetch`, no `XMLHttpRequest`, no WebSocket, anywhere in the app.
- ❌ No accounts, sync, HealthKit or App Store build. None are faked.

## Development

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # 333 tests (logic, feel, storage, reminders, contrast, and rendered UI flows)
npm run build      # typecheck + production build + service worker
```

Deployment target: Vercel, project root `web/`, framework preset **Vite**.

Icons are generated from the emblem itself with `node scripts/make-icons.mjs` (needs
`npm i --no-save @napi-rs/canvas`), so the browser tab, the splash and the home-screen icon are
all the same artwork.

### Verification I actually ran

- `npx tsc --noEmit` — clean
- `npx vitest run` — 333/333 passing across 33 files, including DOM tests that mount the app,
  start the timer, watch it reach 01:05, finish the session, edit an entry and delete it, add an
  assignment and tick it off, save an exam with a revision topic, write and search a note, add a
  timetable slot (and get refused a backwards one), switch to the 50/10 rhythm and take a break,
  check in with a mood and a night's sleep, add water and take a glass back, add a habit, tick it
  from Progress and from Home, see the cycle day after turning it on, earn a milestone from a real
  entry, acknowledge it once, watch the badge disappear when its entry is deleted, add a photo,
  remove it, write a line from him and switch it on and off Home, and see the name prompt go away
- `npm run build` — production build + service worker generated (18 precache files, 571 KiB;
  363 KiB of JS that gzips to 106, and 40 KiB of CSS that gzips to 9)
- **Clean-room check** — the shipped archive extracted into an empty directory, `npm ci` (425
  packages, 4 s), then typecheck, the full suite and the production build: all green from a fresh
  clone, so nothing depends on a machine that already had the dependencies
- Headless simulation of the tab-bar spring at 60 Hz and 120 Hz: overshoot and settle time agree
  to within 0.01 s, which is why the feel doesn't change between the two screen refresh rates
- Vercel build of the same commit — succeeded (build log shows `tsc --noEmit && vite build`)

### The quality pass (Section Nine)

Everything below is checked by a test, not by eye:

- **Every control announces something.** `a11y.app.test.tsx` walks Home, Study, Sports, Progress,
  Profile, a study sheet, the exercise library and the reminder form, and fails if any button,
  switch, link or field has no accessible name, if any input has no label, or if an `id` appears
  twice. It also proves Escape closes a sheet and the current tab carries `aria-current="page"`.
- **The palette passes AA.** `contrast.test.ts` reads `styles.css`, composites the translucent
  tokens and asserts the ratios: body text ≥ 7:1 on every surface, secondary and quiet text ≥ 4.5,
  the pastel cards' soft line ≥ 4.5, and every accent used as text ≥ 4.5. It caught one real
  failure — the soft line on the pastel cards measured 4.38–4.48:1 — so that token was darkened
  from 0.66 to 0.72 alpha, which brings it to 5.13–5.28.
- **An error cannot leave a blank screen.** `ErrorBoundary` wraps the app in `main.tsx` and shows a
  card saying the data is still on the phone, with Reload and Try again. No error is reported
  anywhere, because reporting it would be the one network request the app does not make.
- **A reminder waits for the loading screen.** The runner is gated on `useAppReady()`, so a
  reminder that comes due on the first open of the day is shown to her and not to the splash.
- **Empty states, on an empty phone.** `empty-states.app.test.tsx` mounts the app with no data and
  asserts each screen says something true.
- **Touch targets.** Every control clears WCAG 2.2's 24 px minimum; the round controls the app
  treats as primary (the header button, the tab pods, the sheet's close button) are 40–48 px, and
  the close button's 34 px circle carries an invisible 44 px hit area. Dense rows of chips stay at
  37 px on purpose — 44 px chips would push a seven-day picker off a phone screen.
- **One day key.** Check-ins, habit ticks, streaks, reminder notices and the celebration all name a
  day with `dayKey()` — zero-padded and local. It used to exist in three subtly different forms, and
  two of them disagreed by a leading zero, which is the kind of bug that shows up as one quiet
  mismatch months later. `clearState()` now also removes every `louisefit:` key, not just the main
  one, so "Clear all data" means what it says.

I could not test on a real iPhone from here (no device in this environment), so treat touch feel
and iOS Safari quirks as needing one pass on your phone.

## The native path, later

`ios-native/` contains the SwiftUI starter plus the original refinement brief. It compiles in
Xcode on a Mac (deployment target iOS 17), but it has the known gaps listed in
`ios-native/README.md` — notably `goalMinutes` was never persisted and study totals were all-time
rather than day/week scoped. Both are fixed in the web app, so the web app is the reference
behaviour to port.
