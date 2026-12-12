# Lift Log v2: pitch brief (for turning into a pitch deck)

**How to use this file:** give it to Claude chat and say: "Build a 5-minute pitch deck from this brief. Use only the facts and numbers in it. Where it says 'not built' or 'planned', present it as roadmap, never as a feature. Ask me for audience, venue and tone if I haven't said." Status date: 2026-12-12. Current app version: 1.6.0.

## 1. The one-liner
**"Your trainer's plan, with a coach in your pocket."**

## 2. Problem
People who train with a personal trainer get a plan as a PDF or a WhatsApp message. They log workouts in a notes app, can't see their own progress, and the trainer only hears what the client remembers.

## 3. Solution
One app that holds the trainer's plan, logs every set in two taps, tells you exactly what weight to lift next, tracks food, cardio and body measurements, and turns it all into insights the athlete and the trainer can act on.

**Differentiator:** the plan stays the trainer's. The app never rewrites exercises, sets or rep ranges. It only coaches inside the plan (weights, reps, rest) and explains progress with real numbers.

**Who it's for:** beginner to intermediate lifters (target 18 to 30) who train with a coach or a fixed split.

## 4. What the app looks like
Phone app (iPhone, installed through AltStore today). Light and dark mode. Look and feel: gym-plate blue accent, condensed bold headings (Barlow Condensed, uppercase), clean white cards in light mode and deep navy cards in dark mode, large 18-point number inputs, round green tick buttons, bottom tab bar with icons.

| Colour | Light | Dark |
|---|---|---|
| Background | #eef1f5 | #10151d |
| Card | #ffffff | #18202b |
| Accent (plate blue) | #1f5fbf | #4d8ae6 |
| Good (green) | #1e8a4c | #3fbf76 |
| Warning (orange) | #c2410c | #f08a4b |
| PR gold | #b7791f | #e0b04a |

**Screens, in order a user sees them**

1. **Login (first screen).** Full-screen blue background (navy in dark mode) with a big "LIFT LOG" title and the tagline, then a card holding the email and password fields, a blue Sign in button, "Forgot password?" and "Email me a sign-in link", and a small "Use without an account". Works offline without signing in.
2. **Log (home tab).** Header shows the app name, a flame with the day streak, and sync status. A "Today" card says today's plan day (for example "Chest & Shoulders"), whether the workout is done, and the streak with the best streak. Below it, a grid of day buttons (Legs, Chest & Shoulders, Arms, Back, Shoulders & Arms) with the weekday under each. Each exercise is a card showing the trainer's target (for example "4 × 10–15"), what you lifted last time, and a blue recommendation line such as "110 lb × 10+ (go up)". Numbered set rows have lb and reps inputs and a round tick that turns green. Tapping the tick on an empty row fills it with the recommendation and starts the rest timer (a floating pill). "Finish workout" asks for confirmation, then shows a gold banner if you set a PR ("New PR: Pec deck 130 lb").
3. **Food.** Today's meals from the plan with tiffin dishes, tick to eat, running protein and calories against the day's plan, a supplements checklist, and a water tracker with +250 ml. (Shows "No nutrition plan yet" until the trainer's plan includes nutrition.)
4. **Cardio.** Pick a type (StairMaster, treadmill, run, walk, bike, rower and more), enter minutes, km, calories, heart rate and steps. A bar shows minutes this week against a 150-minute goal, then a list of entries.
5. **Body.** Weekly check-in of weight (kg), waist and arm (inches), with a table showing change since the first check-in, coloured green or red for waist and arm.
6. **Insights.** Cards for: the weekly AI summary (3 bullets and a focus for next week), readiness (today's WHOOP recovery as green, yellow or red with advice), consistency (sessions in 14 days, streak, PRs in 30 days), strength trends (top gains, stalled lifts), a mini bar chart per exercise, and the sleep-and-recovery link.
7. **History.** Every workout with volume, a gold trophy line for each PR, and a "Send to trainer" button that shares a clean WhatsApp-style text through the iPhone share sheet.
8. **More.** Account (sign in, sign out, sign out everywhere, password reset), Apple Health (import Apple Watch and Health workouts as cardio via a Shortcut), Coaching (name, link a trainer by invite code, trainer mode and invite code), Appearance (Auto, Light, Dark), Security (two-step verification with an authenticator app), Delete account.
9. **Trainer view** (for trainer accounts). List of linked athletes. Opening one shows their recent sessions with PRs and their full insights, read-only. A second tab lets the trainer edit the plan and send it with a note. The athlete sees a banner: "New plan from your trainer: <note>".
10. **Home-screen widget** (small and medium). Today's workout and a done tick, sessions this week against target as a progress bar, the streak, last workout and weekly cardio minutes.

## 5. Suggested 5-minute demo (matches the app)
1. Open the app on today's Back day (15 s). Show last time's numbers and the recommendation.
2. Tap the tick on a set: it fills in and the rest timer starts (45 s).
3. Finish the workout: PR banner (20 s).
4. History, "Send to trainer": WhatsApp message in one tap (30 s).
5. Insights: strength gains, then the sleep and recovery link (90 s).
6. Widget on the home screen (15 s).
7. Trainer view: athlete's week, send a new plan (45 s).

## 6. Real numbers from the live data (verified against the database on 2026-12-12)
One athlete's data: 9 workouts, 63 cardio entries (about 1,681 minutes), 41 days of WHOOP recovery.

- **8 workouts in the last 14 days** (to Dec 11).
- **Sleep and recovery:** nights under 6.5 hours averaged **55% recovery** (21 nights); nights of 7.5 hours or more averaged **70%** (10 nights). That is a 15-point gap.
- **Average recovery** across 41 days: 59%.
- **Strength gains** (estimated one-rep max, first to latest logged session, calculated by the app's formula: best set weight × (1 + reps ÷ 30)):
  - Hack squat / leg press: **+35%** (371 to 500)
  - Hamstring curl: **+55%** (107 to 167)
  - Machine row: +12%; Lat pulldown: +11%
  - Wrist curl: +101%; reverse wrist curl: +111% (small starting weights)
- Note: an earlier spec quoted slightly different figures for machine row (+22%) and lat pulldown (+13%) because it compared specific sets. Use the numbers above, which are what the app shows.
- Sample size is one athlete over about two weeks. Present as "early personal data", not a study.

## 7. How it works (architecture)
- **App:** Expo (React Native) with TypeScript. One codebase, iPhone now; Android and web are possible later.
- **Offline first:** every set is saved on the phone first and syncs later, because gyms have bad signal. Newest edit wins.
- **Backend:** Supabase (Postgres database, login, edge functions). Row-level security means one user's rows are only readable by that user, or by a trainer the athlete linked.
- **Recommendation engine:** "double progression". Stay at a weight until every set reaches the top of the rep range, then add the smallest jump (5 lb under 100 lb, else 10 lb). If no set reaches the bottom of the range, drop 10%.
- **Weekly AI summary:** a server function computes the week's numbers and sends only those (never raw logs) to Claude. It returns 3 bullets and one focus, cached once per week per user.
- **Integrations in the data today:** WHOOP recovery data (already imported through the earlier version of the app) feeds readiness and the sleep link.

```
iPhone app (offline storage) <-> Supabase: Auth + Postgres (row-level security)
                                           +-- trainer function (link, plans)
                                           +-- weekly-summary function -> Claude
                                           +-- delete-account function
Home-screen widget <- shared app group on the phone
```

## 8. Security and privacy (say only what is true)
- Data is encrypted in transit (HTTPS) and at rest (the database provider's standard setup).
- Each user's data is protected by per-user access rules in the database. A trainer sees an athlete's workouts only after the athlete links them with an invite code. Trainers can send plans and can never edit logs. The athlete can unlink at any time.
- Login sessions are stored in the iPhone Keychain. Optional two-step verification (authenticator app); required for trainer accounts in the app and on the trainer server function.
- Users can delete their account and data inside the app.
- The weekly AI summary (when switched on) sees only weekly totals, never raw rows. The key lives on the server, never in the app.
- Apple Health access is read-only.
- **Do not claim HIPAA compliance or "HIPAA ready".** HIPAA applies to healthcare providers, insurers and their vendors, and the app is not set up for it: there is no signed business associate agreement with the database provider, the project is shared with another app, there are no audit logs, and no formal risk assessment. If asked: "Built with encryption and per-user access rules. A HIPAA-ready setup (signed agreement with the database provider, a dedicated project, audit logging) is a roadmap step if we serve clinics."
- **Honest gap:** the database rule that makes trainer log reads require two-step verification is written but not applied. Don't claim database-enforced two-step verification for trainer reads.

## 9. Status: what exists and what doesn't
| Built and in the current build (1.4.0) | State |
|---|---|
| Login first, forgot password, magic link, session in Keychain | Built |
| Log with recommendations, rest timer, drafts, finish and merge, PR badges, streak | Built |
| Food, Cardio, Body, History, share to trainer | Built |
| Apple Health workout import through an iOS Shortcut (strength and duplicates skipped) | Built; not yet tested with a real Shortcut |
| Insights: strength trends, stalled lifts, sleep and recovery, readiness, consistency | Built |
| Dark mode and v1 look | Built |
| Home-screen widget (small and medium) | Built, included in the install; not yet confirmed on a phone |
| Trainer view and plan push, invite-code linking | Built; not yet tested live with two accounts |
| Weekly AI summary | Built; needs the Claude API key set on the server before it works |
| Two-step verification | Built |

| Not built / planned (present as roadmap) |
|---|
| Sign in with Google, Apple, Microsoft and company SSO (code exists, buttons hidden until set up in the dashboard) |
| Live Apple Health connection (needs a paid Apple Developer account; the code is in the app but switched off for the current install), WHOOP import inside v2, backup and restore |
| Edit and delete in History, date picker for back-dating, Trainer session and free cardio chips |
| Kilograms option, onboarding screen, Face ID unlock |
| Android version, live WHOOP connection, AI form tips, App Store / TestFlight release |

## 10. Roadmap line for the close
Trainer dashboard polish, Android, live WHOOP connection, AI form tips, TestFlight.

**Close with:** "Your trainer's plan, with a coach in your pocket."

## 11. Things to add yourself before presenting
- Screenshots from your phone (Log, Insights, History, widget, trainer view). This brief has none.
- A decision on whether to say "personal project" or "early product".
- Confirm the AI summary key is set and the trainer link works if you plan to demo them live.
