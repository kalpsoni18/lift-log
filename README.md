# Lift Log

Kalp's workout tracker for iPhone, built around the trainer's 5-day split.

| Tab | What it does |
|---|---|
| **Log** | Picks today's session from the plan, shows last time's numbers on every exercise, starts a 90 s rest timer when you tick a set, and flags new PRs when you finish |
| **History** | Every workout, with PR badges. **Send** shares a WhatsApp-ready summary through the iOS share sheet |
| **Progress** | Sessions this week vs plan, week streak, PRs in the last 30 days, workouts per week, and a top-set + estimated 1-rep-max chart per exercise |
| **Body** | Weight, waist and arm check-ins with trend charts |
| **More** | Sign in for sync, current plan, CSV import from the Claude Lift Log, backup and restore |

Home-screen widget (small and medium): today's workout, done or not, this week's sessions against the plan, and the last workout.

## How the pieces connect

```
iPhone app (local-first) ──sync──▶ Supabase (nobs-money project)
                                     ├─ liftlog_records  workouts + check-ins (one row each)
                                     └─ liftlog_plans    the current plan, versioned
                                           ▲
                         Claude (Supabase connector) reads your log and writes new plans
```

- The app works offline and keeps everything on the phone. When you're signed in, it pushes changes about 1.5 s after each save and pulls on launch.
- Sign in with your **NoBS Money** email and password. Row-level security limits each account to its own rows.
- **New plan:** send it to Claude in chat. Claude writes it to `liftlog_plans` with a higher `version`, and the app switches to it on the next sync. No rebuild needed. See [PLAN.md](PLAN.md) for the format.

## Install with AltStore

**AltStore source (recommended):** in AltStore open **Sources → + (Add Source)** and paste

```
https://raw.githubusercontent.com/kalpsoni18/lift-log/main/altstore/source.json
```

Then open **Browse → Lift Log → Free/Install**. New builds show up as updates in AltStore.

**Manual:** every push to `main` runs **Build iOS app (IPA)** (about 8–12 min) and publishes `LiftLog.ipa` on the **Releases** page. Download it on your iPhone in Safari, then **Share → AltStore**.

Add the widget: long-press the home screen → **+** → search **Lift Log**.

Free Apple ID limits: AltStore refreshes apps every 7 days, and each sideloaded app counts toward the 3-app limit. The widget extension uses one extra App ID, and free accounts get 10 App IDs per 7 days. If the widget step fails in CI, the build falls back to the app on its own, and the release notes say whether the widget is included. You can also force an app-only build from **Actions → Build iOS app → Run workflow → Build without the home-screen widget**.

To update: install the newer IPA over the old one in AltStore. Your data stays.

## Web version

**Deploy web version** publishes `www/` to GitHub Pages. To turn it on, go to **Settings → Pages → Source: GitHub Actions**, run the workflow once from the **Actions** tab, then use Safari → Share → **Add to Home Screen**. Sync and the plan work the same way. Widgets are iOS-app only.

## Project layout

| Path | What it is |
|---|---|
| `www/index.html` | The whole app UI and logic |
| `www/plan.default.js` | Bundled starting plan, used until the cloud plan loads |
| `www/config.js` | Supabase URL and publishable key. Set the URL to `""` for phone-only |
| `www/vendor/` | Capacitor core and supabase-js browser builds |
| `native/ios/` | Widget extension (SwiftUI) and the `WidgetBridge` plugin that passes data to it through an App Group |
| `altstore/source.json` | AltStore source, rewritten by CI after each build (`ci/make_source.py`) |
| `ci/build-ios.sh`, `ci/add_widget.rb` | Add the widget to the generated Xcode project, build unsigned, ad-hoc sign with entitlements, package the IPA |
| `.github/workflows/` | IPA build and Pages deploy |
