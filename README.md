# Lift Log

Kalp's workout logbook for iPhone, built from the trainer's 5-day split (Legs, Chest & Shoulders, Arms + Forearms, Back + Forearms, Shoulders & Arms).

- Log sets and reps, with last session's numbers shown on every exercise
- Send today's workout to the trainer through the iOS share sheet (WhatsApp, iMessage)
- Sunday check-ins: weight, waist, arm
- Import history from the Claude Lift Log CSV, plus backup and restore

All data stays on the phone. There is no account and no server.

## Install on iPhone with AltStore

1. Push this repo to GitHub. The **Build iOS app (IPA)** action runs automatically (about 5–10 minutes).
2. On your iPhone, open the repo's **Releases** page in Safari and download `LiftLog.ipa` from the latest release.
3. Tap the download, then **Share → AltStore**. You can also open AltStore → **My Apps → +** and pick the IPA from Files.
4. AltStore signs it with your Apple ID and installs it.

Free Apple ID limits: AltStore has to refresh the app every 7 days (it does this in the background when AltServer is on the same Wi-Fi), and you can have 3 sideloaded apps at once. A refresh keeps your data. **Deleting the app deletes your data**, so use Data → Share backup now and then.

To update: push a change (or run the action by hand from the **Actions** tab), download the new IPA and install it over the old one in AltStore. Your data stays.

## Move history over from the Claude version

1. In the Lift Log on Claude: History → **Save CSV**.
2. In the app: **Data → Import file** and pick that CSV.

Importing the same file twice is safe, because duplicates are skipped. Body check-ins aren't in the CSV, so re-enter your latest one by hand.

## Web version (no AltStore needed)

The **Deploy web version** action publishes `www/` to GitHub Pages. To turn it on, go to **Settings → Pages → Source: GitHub Actions**. Free Pages hosting needs a public repo. Open the Pages URL in Safari, then **Share → Add to Home Screen**. It works offline. Its data is separate from the AltStore app's data.

## Project layout

| Path | What it is |
|---|---|
| `www/` | The app (one HTML file, bundled fonts, icons, offline service worker) |
| `capacitor.config.json` | iOS wrapper settings (bundle ID `com.kalpsoni.liftlog`) |
| `resources/icon-1024.png` | App icon |
| `.github/workflows/ios.yml` | Builds an unsigned IPA on a macOS runner and attaches it to a Release |
| `.github/workflows/pages.yml` | Publishes the web version |

To change the workout plan, edit the `PLAN` object near the top of the script in `www/index.html`.
