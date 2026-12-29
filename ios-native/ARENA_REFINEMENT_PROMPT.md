# Arena AI refinement prompt — LouiseFit native iOS app

You are refining **LouiseFit**, a study + sports/workout tracking app for students and young athletes. Use the attached original Stitch HTML layouts (`home.html`, `study.html`, `sports.html`, `progress.html`, `profile.html`) and `louisefit_design_system.md` as the source of truth for visual direction. Also inspect the provided SwiftUI starter code and improve it rather than replacing the product concept.

## Goal
Deliver a polished, production-minded **native iPhone app in SwiftUI**, not a website, React Native mockup, or static prototype. Keep the existing five-section information architecture: Home, Study, Sports, Progress, Profile. Preserve the soft feminine pastel vibe, but make it mature, clean, premium, and easy to use.

## Visual system
- Canvas: delicate blush `#FFF7F9` / pale pink surface.
- Primary rose berry: `#A21F64`; study lavender: `#7043C2`; coral accent: `#963A15`.
- White elevated cards, 20–24pt corner radius, subtle rose-tinted shadows, generous whitespace, refined typography, accessible contrast.
- Keep consistent icon style, spacing, button height, card padding, and hierarchy across every tab.
- Add tasteful micro-interactions: springy but restrained tab transitions, button press feedback, progress animation, success confirmation, and subtle card appearance. Respect Reduce Motion and Dynamic Type.
- Avoid clutter, excessive gradients, giant empty panels, long unstructured scrolling, and childish decorations. Use separate tab screens and concise cards.

## Screen requirements
1. **Home:** friendly greeting/date, clear daily overview, study minutes and workout count, progress/goal cards, prominent quick actions, and recent activity empty state / populated state.
2. **Study:** subject selector, duration or live focus timer with start/pause/resume/finish, clear session completion flow, saved study history, and total focus time. A finished session must persist correctly; avoid duplicate logs.
3. **Sports:** activity/exercise selector, sets and reps (or suitable duration/distance fields for cardio), optional workout notes, save flow, workout history, and sensible validation.
4. **Progress:** week selector or current-week summary, study and training totals, simple native charts where supported, daily activity breakdown, goal progress, and honest empty states. Calculate weekly totals from dates, not hard-coded demo values.
5. **Profile:** editable name/avatar placeholder, daily study goal, preferences, reminders toggle with real notification permission handling, data privacy explanation, and app settings.

## Engineering requirements
- Use idiomatic SwiftUI, small reusable components, clear model/view/store separation, and no giant single view file in the final architecture.
- Keep all app functionality native to iOS. Use Swift Charts if deployment target permits; otherwise provide a graceful alternative.
- Persist data robustly (prefer Codable models with a repository or SwiftData if appropriate), handle app relaunch, and make all buttons/actions functional.
- Add entry edit/delete with confirmation, date/time handling, input validation, and accessible labels.
- Make layout work on small and large iPhones, portrait, Dynamic Type, and VoiceOver.
- Add unit tests for study/workout calculations and persistence where feasible.
- Do not invent backend services or API keys. No sign-in/cloud sync unless explicitly implemented and documented.
- Use realistic sample content only in previews; never mix preview data into a user's real records.
- Preserve the current working features while refining. If you cannot implement something, mark it clearly in README and do not fake functionality.

## Deliverables
1. Updated complete Swift source files and a clear file tree.
2. A buildable Xcode project if the environment supports it; otherwise provide exact Xcode setup steps.
3. README with deployment target, build/run/signing instructions, features implemented, limitations, and testing checklist.
4. A short list of visual/functional changes made and anything still incomplete.
5. Verify compile errors where your environment supports building; never claim the app was compiled or tested if you did not actually run Xcode.

Work through all five screens and the shared design system. Focus on functional completeness and visual consistency, not only screenshots.
