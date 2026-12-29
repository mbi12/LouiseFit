# LouiseFit — Native iOS SwiftUI starter

This is a native SwiftUI starter project based on the uploaded LouiseFit Stitch HTML screens and design-system notes. It is source code, not a compiled/signable IPA or an Xcode project bundle.

## Included
- Five native tabs: Home, Study, Sports, Progress, Profile
- Soft blush/pink and lavender styling with rounded white cards
- Study-session logging with subject and duration
- Workout logging with activity, sets/rounds and reps/count
- Home activity overview and progress totals/goal bar
- Local persistence using Codable + UserDefaults
- Editable daily study goal

## Open/build
1. On a Mac, install Xcode.
2. Create a new iOS App project named `LouiseFit`, Interface: SwiftUI, Language: Swift.
3. Replace the generated app source with `LouiseFitApp.swift` (or add this file and remove duplicate `@main`).
4. Select an iPhone Simulator and Run.
5. For a physical iPhone, connect it and select it as the run destination; signing may require an Apple ID team in Xcode.

## Renamed from LumaTrack
This project was previously named LumaTrack. The rename covers the app entry point (`LouiseFitApp`), the display strings, and the persistence key (`louisefit_entries_v1`). `TrackStore` still reads the legacy `lumatrack_entries_v1` key once on launch and re-saves it under the new key, so entries saved before the rename are not lost. That migration shim can be deleted once no installed build uses the old name.

## Starter limitations / next development tasks
- Study timer currently logs a selected duration; it does not run a live countdown/background timer.
- No calendar/week grouping, charts, reminders, editing/deleting entries, cloud sync, login, health integrations, or export yet.
- UI is inspired by the design system and section structure; it is not a pixel-perfect conversion of every HTML detail.
- Test on current iOS versions and tune accessibility, persistence, and layout before release.
