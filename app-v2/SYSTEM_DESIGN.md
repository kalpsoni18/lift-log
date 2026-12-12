# Lift Log v2: System Design (as built, version 1.6.0)

Status date: 2026-12-12. This describes what exists today. Section 12 lists what is not built or not verified.

## 1. What it is

A personal workout tracker for someone training on a coach's plan. The plan stays the trainer's. The app logs every set, recommends the next weight, tracks cardio, food and body, turns the data into insights, and lets a linked trainer read progress and push a new plan. It works offline first.

v2 is an Expo (React Native + TypeScript) app for iPhone, installed through AltStore. It shares one Supabase project with the older v1 app (Capacitor) and with an unrelated finance app (NoBS Money). Same login, same `liftlog_*` tables.

## 2. Big picture

```mermaid
flowchart LR
  subgraph Phone["iPhone (installed via AltStore)"]
    UI["React Native app<br/>Log, Food, Cardio, Body,<br/>Insights, History, More, Trainer"]
    LS[("AsyncStorage<br/>records, plan, drafts, lastPull")]
    KS[("Keychain<br/>auth session")]
    WG["Home-screen widget<br/>(SwiftUI, WidgetKit)"]
    AG[("App Group<br/>shared JSON")]
    HB["HealthBridge<br/>(native, off on free signing)"]
    UI <--> LS
    UI <--> KS
    UI -- "WidgetBridge" --> AG
    AG --> WG
    HB -.-> UI
  end
  subgraph SB["Supabase project (shared with NoBS Money)"]
    AUTH["Auth<br/>email, magic link, OAuth, SSO, TOTP MFA"]
    DB[("Postgres + Row Level Security<br/>liftlog_records, liftlog_plans,<br/>liftlog_profiles, liftlog_coach_links,<br/>liftlog_summaries")]
    F1["Edge fn liftlog-trainer"]
    F2["Edge fn liftlog-weekly-summary"]
    F3["Edge fn liftlog-delete-account"]
  end
  CL["Claude API"]
  V1["v1 app"] --> DB
  UI -- "sync over REST<br/>publishable key + user JWT" --> DB
  UI -- "sign in, MFA" --> AUTH
  UI --> F1
  UI --> F2
  UI --> F3
  F2 -- "weekly totals only" --> CL
  F1 & F2 & F3 -- "service role, server side only" --> DB
  SH["iOS Shortcut<br/>reads Apple Health"] -- "liftlog://health?data=" --> UI
```

- The phone holds the working copy. The cloud is the shared copy.
- The client only ever has the publishable key plus the signed-in user's token. The service-role key exists only inside edge functions. The Claude key (not yet set) would live only in edge-function secrets.

## 3. Layers

| Layer | What | Where |
|---|---|---|
| UI | Screens, bottom tab bar, themes (light, dark, auto), Barlow fonts | `App.tsx`, `src/screens/*`, `src/theme.tsx` |
| Pure logic | Rules with no network or UI, unit tested | `src/recommend.ts`, `records.ts`, `insights.ts`, `food.ts`, `rules.ts`, `healthMap.ts`, `widget.ts` |
| Data access | Sync, auth, MFA, edge-function calls | `src/sync.ts`, `supa.ts`, `auth.ts`, `mfa.ts`, `api.ts` |
| Native | Widget extension, widget bridge, Health bridge (Swift) | `native/ios/LiftLogWidget`, `modules/widget-bridge`, `modules/health-bridge` |
| Server | Postgres with RLS, three edge functions | Supabase |

Rule: anything that can be pure is kept out of the screens, so it can be tested without a phone. About 2,000 lines of TypeScript in the app, 140 in edge functions, 42 unit tests.

## 4. Data model

All tables are in `public`, all have Row Level Security on.

| Table | Origin | Purpose |
|---|---|---|
| `liftlog_records` | existing (v1) | One row per workout, cardio, body, food or wellness item. PK `(user_id, id)`. `data` is JSON. `client_updated_at` is the last-write-wins clock. `deleted` is a soft delete. |
| `liftlog_plans` | existing (v1) | One plan per user: `plan` JSON, `version`, `note`. |
| `liftlog_profiles` | new | name, units, role (`athlete` or `trainer`), goal, `invite_code` (unique, random 8 chars). Created by a trigger on signup. |
| `liftlog_coach_links` | new | trainer to athlete links. |
| `liftlog_summaries` | new | one cached weekly AI summary per user per ISO week. |

Record ids and JSON shapes match v1 exactly (`s<ts>` sessions, `c<ts>` cardio, `b<ts>` body, `f<date>` food, `whoop-c-<date>` wellness), so v1 and v2 read and write the same rows without duplicates. Apple Health imports use fixed ids (`ah-<timestamp>`), so re-importing adds nothing.

### Access rules (RLS)

- Own data: each table is limited to `user_id = auth.uid()`.
- Trainer read of logs and trainer update of a plan: policies `trainer_reads` and `trainer_writes_plan` require a coach link. **They do not yet require two-step verification.** The stricter version is written but not applied (section 12).
- Trainers can never write to logs. Plan pushes go through the `liftlog-trainer` function, not directly.
- The signup trigger inserts a profile row, swallows errors so it can never block a signup (the project is shared), and has execute permission revoked from API roles.

## 5. Offline-first sync

```mermaid
sequenceDiagram
  participant U as User
  participant A as App state + AsyncStorage
  participant S as Supabase
  U->>A: finish workout (write local, mark dirty)
  Note over A: 1.5 s later, on open, or Sync now
  A->>S: PULL rows where updated_at > lastPull(user)
  A->>A: merge: newer client_updated_at wins
  A->>S: PUSH dirty rows (upsert user_id,id), 500 per batch
  A->>A: clear dirty only if the row is unchanged since sent
  A->>S: PULL plan, apply if version is higher
```

1. Every write lands locally first and is marked `dirty`. The app works with no signal.
2. Sync waits until stored data has finished loading, so an empty list cannot overwrite real data.
3. Pull comes before push. A newer remote row replaces an older local one even if the local one was unsent. Ties keep the local row.
4. State updates after a sync are functional, so edits made during the network call survive.
5. `lastPull` is stored per user id. Deletes are soft so they sync.
6. A plan from the cloud replaces the local one only when its version is higher. The built-in seed plan is version 0, so any cloud plan wins. A trainer's note shows as a banner.
7. Known gap: a v1 edit landing between the pull and the push can be overwritten. Closing it needs a server-side check.

## 6. The recommendation engine

Pure function `recommend(target, lastSets)`. It never changes exercises, sets or rep ranges, only weight and rep target.

- No history: pick a weight you can lift for the top of the range with 1 to 2 reps in reserve.
- No set reached the bottom of the range: drop 10 percent, round to 2.5.
- Every set hit the top of the range: add 5 lb (under 100) or 10 lb, aim for the bottom of the range.
- Otherwise: same weight, best reps plus 1 (capped at the top).

Rest timer by top of range: 12 or less = 120 s, 15 or less = 90 s, else 60 s. Tapping the check on an empty row fills it from the recommendation.

## 7. Insights, PRs and streak (all computed on the phone)

- **Strength trend:** estimated 1RM per session = best set weight x (1 + reps / 30) (Epley). Compared first to latest per exercise. Top movers and stalled lifts (no gain in 3 sessions).
- **Sleep and recovery:** mean WHOOP recovery after nights under 6.5 h versus 7.5 h or more. Needs at least 3 nights in each group.
- **Readiness:** latest recovery. 67 or more green, 34 to 66 yellow, 33 or less red. Shows "not today" if the reading is old.
- **Consistency:** sessions in the last 14 days and this week against the plan's weekly target.
- **PR badge:** a session's heaviest set beats every earlier session's heaviest set for that exercise. A first-time exercise is not a PR.
- **Streak:** any session or cardio counts, plan rest days do not break it, an unlogged today does not end yesterday's streak. Best streak tracked.

## 8. Authentication and security

```mermaid
flowchart TD
  A[App opens] --> B{Session in Keychain?}
  B -- no --> C[Login screen]
  B -- yes --> D[currentGate]
  D -->|role and factor, network or per-user cache| E{Gate}
  E -- ok --> F[App]
  E -- challenge --> G[6-digit code screen]
  E -- enroll: trainer without MFA --> H[Set up authenticator]
  E -- error: offline, no cache --> I[Cannot verify, retry]
  G --> F
  H --> F
```

- **Login screen first.** Email and password, forgot password (emailed link, then a "set new password" screen, minimum 10 characters), sign-in link by email. Google, Apple, Microsoft and company SSO are coded but hidden until the providers are set up (`src/config.ts`). "Use without an account" keeps the app local only.
- **Sessions** are stored in the iPhone Keychain. PKCE flow. Each callback code is exchanged once.
- **MFA (TOTP):** optional for athletes, forced for trainers in the app. The gate fails closed: no verified answer means no entry. Role and factor status are cached per user so offline athletes still get in.
- **Account linking:** Link and Unlink per provider. The last method cannot be unlinked.
- **Sign out** syncs first, then wipes local records, plan, drafts and caches. "Sign out everywhere" revokes all sessions. A different account signing in also triggers a wipe, so it never inherits or uploads another account's data.
- **Secrets:** the client holds only the publishable key. Service-role and Claude keys are server side only.
- **Not HIPAA compliant** and must not be described that way. No business associate agreement, shared project, no audit logs, no formal risk assessment.

## 9. Edge functions (Deno, JWT required)

| Function | Does |
|---|---|
| `liftlog-trainer` | Actions: `link` (athlete enters a trainer code), `mylinks`, `unlink`, `plan` (trainer reads an athlete), `push` (trainer sends a plan). Trainer actions require role `trainer` and an `aal2` (two-step) token. `validatePlan` checks the plan's shape and bumps the version. |
| `liftlog-weekly-summary` | Builds the week's numbers on the server (sessions, volume, PRs, gains, cardio, recovery, sleep), sends only those to Claude once per ISO week, caches the result in `liftlog_summaries`. Returns "not set up" until `ANTHROPIC_API_KEY` is set. |
| `liftlog-delete-account` | Requires `{"confirm":"DELETE"}`. Deletes the caller's `liftlog_*` rows. Deletes the login itself only if the user has no NoBS Money data, because deleting the login cascades into those tables. |

## 10. Native pieces

- **Widget:** SwiftUI WidgetKit extension (small and medium) showing today's workout and done tick, sessions this week against target, streak, last workout, cardio minutes. The app writes JSON to a shared App Group through `WidgetBridge`. The bridge handles AltStore renaming the group at signing.
- **HealthBridge:** native read-only workout query. It needs the HealthKit entitlement, which a free Apple ID cannot sign, so it is off in the AltStore build and the app says so.
- **Apple Health through a Shortcut (works on a free account):** an iOS Shortcut reads Health workouts and opens `liftlog://health?data=<JSON>`. The importer keeps cardio only, drops strength, drops anything within 15 minutes of an existing WHOOP or manual entry, and uses fixed ids so re-importing adds nothing. A paste box in More allows testing.

## 11. Delivery

```mermaid
flowchart LR
  C["Code in app-v2/ on main"] --> B["scripts/build-ios.sh<br/>expo prebuild, add widget, pod install,<br/>xcodebuild unsigned, ad-hoc sign with entitlements"]
  B --> I["LiftLogv2.ipa"]
  I --> R["GitHub Release v2-x.y.z"]
  R --> S["altstore/source-v2.json on main"]
  S --> P["AltStore on the phone<br/>signs with the user's Apple ID"]
```

- **v1** is a separate app and source (`com.kalpsoni.liftlog`). **v2** is `com.kalpsoni.liftlog.v2`, so they install side by side.
- Pushes to `main` that touch `app-v2/` use `[skip ci]`, so v1's own build workflow does not run.
- Free Apple ID limits apply: a 3-app cap and a 7-day refresh. The widget uses one extra App ID.

## 12. Not built, not verified, open risks

| Item | State |
|---|---|
| Trainer policies require two-step (aal2) in the database | Written, migration declined five times, not applied. Trainer MFA is enforced by the app and by the trainer function, not by the database. No trainer accounts exist yet. |
| Google, Apple, Microsoft, company SSO | Code exists, buttons hidden. Needs dashboard setup, redirect URLs and identity linking. |
| Weekly AI summary | Deployed, not switched on. Needs `ANTHROPIC_API_KEY`. |
| Live Apple Health | Needs a paid Apple Developer account. The Shortcut route is built but not tested with a real Shortcut. |
| Verified on a real device | Nothing. Widget, trainer flow (needs two accounts), Shortcut import, reset-password email flow and the AI summary have not been run end to end. |
| History edit and delete, date picker, kg units, onboarding screen, Face ID unlock, WHOOP import inside v2 | Not built. |
| Tests | 42 unit tests on pure logic and stubbed sync. No tests against real Supabase, no UI tests, no two-account RLS test. |
| Shared project | Triggers, policies and redirect settings affect NoBS Money too. |
| Not HIPAA compliant | See section 8. |
