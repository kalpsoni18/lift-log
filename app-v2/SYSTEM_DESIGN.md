# Lift Log v2: System Design (as built today)

Status date: 2026-12-11. This describes what exists now, not the full spec. Section 9 lists what is not built.

## 1. What it is

A personal workout tracker. The trainer's plan stays fixed. The app logs every set, recommends the next weight, and syncs to the cloud. It works offline first.

v2 is an Expo (React Native + TypeScript) app. It shares one Supabase project with the older v1 app (Capacitor/WebView) and with NoBS Money. Same login, same `liftlog_*` tables.

## 2. Big picture

```mermaid
flowchart LR
  subgraph Phone["Phone (iOS via AltStore) or browser"]
    UI["App.tsx<br/>Log / History / More"]
    LS[("AsyncStorage<br/>records, plan, drafts, lastPull")]
    KS[("Keychain / SecureStore<br/>auth session")]
    UI <--> LS
    UI <--> KS
  end
  subgraph SB["Supabase project hustwxqoxtxpourxsyuy (shared with NoBS Money)"]
    AUTH["Auth<br/>email, magic link, OAuth, SSO, MFA"]
    DB[("Postgres + RLS<br/>liftlog_records, liftlog_plans,<br/>liftlog_profiles, liftlog_coach_links")]
    FN["Edge Function<br/>liftlog-delete-account"]
  end
  V1["v1 app (Capacitor)"] --> DB
  UI -- "sync (REST, publishable key + user JWT)" --> DB
  UI -- "sign in / MFA" --> AUTH
  UI -- "delete account" --> FN
  FN -- "service role (server only)" --> DB
  FN --> AUTH
```

- The phone holds the working copy. The cloud is the shared copy.
- The client only ever has the publishable key plus the signed-in user's token. The service-role key exists only inside the edge function.

## 3. Code layout

| File | Job |
|---|---|
| `App.tsx` | All screens: Log, History, More (account, security, linked accounts, delete). State, sync driver, gate. |
| `src/plan.ts` | Seed plan (version 0) and `pickPlan` (higher version wins). |
| `src/recommend.ts` | Double-progression engine: `repRange`, `restFor`, `recommend`. Pure. |
| `src/records.ts` | `finishSession` (same day + same plan day merges into one session), `lastSets`, `shareText` (WhatsApp format), `mergePulled`, `markClean`. Pure. |
| `src/sync.ts` | `pushDirty` (500 per batch), `pullRecords` (1000 per page), `pullPlan`. Take a client argument so tests can stub it. |
| `src/supa.ts` | Supabase client. PKCE flow. Session stored in SecureStore (Keychain) on device, browser storage on web. |
| `src/auth.ts` | OAuth (Google, Apple, Microsoft), company SSO, magic link, link/unlink identity, global sign out, callback handler. |
| `src/mfa.ts` | TOTP enroll, verify, remove. `currentGate()` with per-user cache. |
| `src/rules.ts` | Pure rules: `mfaGate`, `assertCanUnlink`, `isEmail`, `shouldWipe`. |
| `*.test.ts` | 18 tests (vitest) on the pure code. |

Pure logic is kept out of `App.tsx` so it can be tested without a phone.

## 4. Data model

All tables are in `public`, all have Row Level Security on.

| Table | Origin | Purpose |
|---|---|---|
| `liftlog_records` | existing (v1) | One row per workout / cardio / body / food / wellness item. PK `(user_id, id)`. `data` is JSON. `client_updated_at` is the last-write-wins clock. `deleted` is a soft delete. |
| `liftlog_plans` | existing (v1) | One plan per user: `plan` JSON + `version` + `note`. |
| `liftlog_profiles` | new | name, units, role (`athlete` / `trainer`), goal. Row created by a trigger on signup. |
| `liftlog_coach_links` | new | trainer to athlete links. |

Record ids and JSON shapes match v1 exactly (`s<ts>` for sessions, etc.), so v1 and v2 write the same rows without duplicates. Current data: 1 user, 115 rows (about 63 cardio, plus sessions and WHOOP wellness).

### Access rules (RLS)

- Own data: every table is limited to `user_id = auth.uid()` (v1 policies on records and plans; `own_profile`, `own_links` on the new tables).
- Trainer read / plan update: policies `trainer_reads` and `trainer_writes_plan` exist and require a coach link. **They do not yet require MFA (aal2).** That stricter version is written but not applied (see section 9).
- The signup trigger `liftlog_new_user` inserts a profile row. It swallows errors so it can never block a signup (the project is shared). Execute permission is revoked from API roles.

## 5. Offline-first sync

```mermaid
sequenceDiagram
  participant U as User
  participant A as App state + AsyncStorage
  participant S as Supabase
  U->>A: finish workout (write local, mark dirty)
  Note over A: 1.5 s later, or on open / Sync now
  A->>S: PULL rows where updated_at > lastPull(user)
  A->>A: merge: newer client_updated_at wins
  A->>S: PUSH dirty rows (upsert user_id,id)
  A->>A: clear dirty only if row unchanged since sent
  A->>S: PULL plan, apply if version is higher
```

Rules that matter:

1. Every write lands locally first and is marked `dirty`. The app works with no signal.
2. Sync waits until stored data has finished loading. This prevents an empty list from overwriting real data.
3. Pull comes before push. A newer remote row replaces an older local one even if the local one was unsent (last write wins). Ties keep the local row.
4. State updates after a sync are functional (`setRecs(cur => ...)`), so anything the user edits during the network call survives.
5. `lastPull` is stored per user id.
6. Deletes are soft (`deleted = true`) so they sync.
7. Known gap: a v1 edit landing between the pull and the push can be overwritten. Closing it needs a server-side check.

Triggers: app open, 1.5 s after a change while rows are dirty, and the "Sync now" button.

## 6. The recommendation engine

Pure function `recommend(target, lastSets)`. It never changes exercises, sets or rep ranges, only weight and rep target.

- No history: pick a weight for the top of the rep range.
- No set reached the bottom of the range: drop 10 percent, round to 2.5.
- Every set at the top weight hit the top of the range: add 5 lb (under 100) or 10 lb, aim for the bottom of the range.
- Otherwise: same weight, best reps plus 1 (capped at the top).

Rest timer: top of range 12 or less = 120 s, 15 or less = 90 s, else 60 s. Tapping the check mark on an empty row fills it with the recommendation.

## 7. Authentication and security

```mermaid
flowchart TD
  A[App opens] --> B{Session in Keychain?}
  B -- no --> C[Sign-in options on More tab]
  B -- yes --> D[currentGate]
  D -->|role + factor, from network or per-user cache| E{Gate}
  E -- ok --> F[App]
  E -- challenge --> G[6-digit code screen]
  E -- enroll, trainer without MFA --> H[Set up authenticator]
  E -- error: offline and no cache --> I[Cannot verify, retry]
  G --> F
  H --> F
```

- **Methods in code:** email + password, magic link, Google, Apple, Microsoft (OAuth in the system browser), company SSO by email domain. PKCE flow. A callback handler turns the return link into a session; each code is exchanged once.
- **Sessions:** stored in iOS Keychain (SecureStore). The web build uses browser storage.
- **Account linking:** Linked accounts card with Link / Unlink. The last method cannot be unlinked.
- **MFA (TOTP):** optional for athletes, forced for trainers in the app. The gate fails closed: no verified answer means no entry. Role and factor status are cached per user so offline athletes still get in.
- **Sign out:** syncs first, signs out, and wipes local records, plan, drafts and caches. "Sign out everywhere" revokes all sessions. A different account signing in also triggers a wipe, so it never inherits or uploads the previous account's data. First sign-in after offline use merges instead of wiping.
- **Secrets:** the client holds only the publishable key. Provider secrets and SAML config belong in the Supabase dashboard.

## 8. Delete account

Edge function `liftlog-delete-account` (deployed, version 1, JWT required). It has not been called.

1. Identifies the caller from the token. It can only delete the caller's own data.
2. Requires `{"confirm":"DELETE"}`.
3. Deletes the caller's rows in `liftlog_records`, `liftlog_plans`, `liftlog_coach_links`, `liftlog_profiles`.
4. Deletes the auth user **only if** the user has no NoBS Money data (no transactions and no bank links). Deleting the auth user cascades into every NoBS Money table, so for a shared account it deletes Lift Log data only and says so.

In the app: More tab, Delete account card. You must type DELETE.

## 9. Not built yet / open items

| Item | State |
|---|---|
| aal2 requirement on trainer policies | SQL written, migration declined three times. Until applied, MFA for trainers is enforced by the app only. No trainer accounts exist yet. |
| Provider setup (Google, Apple, Microsoft, SSO), redirect URLs, identity linking, leaked-password protection, captcha | Dashboard work. Buttons exist but fail until configured. |
| Insights (strength trend, sleep-recovery link, readiness, etc.) | Not started. WHOOP rows are already in `liftlog_records`. |
| Food, Body, Cardio entry, imports, streak, widget, trainer dashboard, weekly AI summary | Not started. v1 still covers these. |
| Date picker, rest-day card, Trainer/Cardio chips, history edit and delete | Not started. |
| Units (kg), dark mode, Barlow fonts, onboarding screen, biometric unlock | Not started. |
| QR code for MFA setup | Shows the key and an "open authenticator" link instead. |
| Native Google/Apple sign-in, universal links | Not started. They use the web OAuth flow. |
| Tests | 18 unit tests on pure logic. No tests against real Supabase, no UI tests, RLS two-account test not run. |

## 10. Delivery

- **v1** is still the app on AltStore (bundle id `com.kalpsoni.liftlog`). Unchanged.
- **v2** is configured with bundle id `com.kalpsoni.liftlog.v2`, so it installs next to v1 and does not replace it.
- Build path for v2: `expo prebuild` then an unsigned `xcodebuild`, zipped into an IPA. AltStore signs it on the phone. This was in progress when this file was written. The IPA exists only after that build succeeds.
- A web export (`expo export -p web`) builds cleanly and can be hosted for a browser demo.

## 11. Main risks

- Sync and auth code is tested only with stubs, not against the real project end to end.
- The Supabase project is shared with NoBS Money. Triggers, policies and redirect settings affect both apps.
- Free Apple ID limits (7-day AltStore refresh, 3 apps) apply to the v2 install as well.
