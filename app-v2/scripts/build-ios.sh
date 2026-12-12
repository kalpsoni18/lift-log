#!/usr/bin/env bash
# Builds the unsigned Lift Log v2 IPA with the home-screen widget. Output: out/LiftLogv2.ipa
# Needs Xcode, CocoaPods and node. DD is where xcodebuild keeps its work (outside ios/ so pod codegen isn't wiped).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p "$HOME/.cache"
DD="${DD:-$HOME/.cache/liftlogv2-dd}"

npx expo prebuild -p ios --no-install
rm -rf ios/LiftLogWidget && cp -R native/ios/LiftLogWidget ios/LiftLogWidget
VERSION="$(node -p "require('./app.json').expo.version")"
BUILD="$(node -p "require('./app.json').expo.ios.buildNumber")"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $VERSION" ios/LiftLogWidget/Info.plist
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $BUILD" ios/LiftLogWidget/Info.plist
# CocoaPods ships its own ruby + xcodeproj gem; use them so no extra install is needed.
POD_HOME="$(grep -o 'GEM_HOME="[^"]*"' "$(which pod)" | cut -d'"' -f2)"
RUBY_BIN="$(head -1 "$POD_HOME/bin/pod" | sed 's/^#! *//')"
GEM_HOME="$POD_HOME" "$RUBY_BIN" scripts/add_widget.rb
(cd ios && pod install)

xcodebuild -workspace ios/LiftLogv2.xcworkspace -scheme LiftLogv2 -configuration Release -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$DD" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build > "$DD.log" 2>&1 || { grep -E "error:" "$DD.log" | head -20; exit 1; }

rm -rf out && mkdir -p out/Payload
cp -R "$DD/Build/Products/Release-iphoneos/LiftLogv2.app" out/Payload/
APP=out/Payload/LiftLogv2.app
# Ad-hoc sign so the App Group entitlement travels with the IPA; AltStore re-signs with your Apple ID.
[ -d "$APP/Frameworks" ] && for f in "$APP"/Frameworks/*; do codesign -f -s - "$f" || true; done
[ -d "$APP/PlugIns/LiftLogWidget.appex" ] && codesign -f -s - --entitlements native/ios/LiftLogWidget/LiftLogWidget.entitlements "$APP/PlugIns/LiftLogWidget.appex"
codesign -f -s - --entitlements ios/LiftLogv2/LiftLogv2.entitlements "$APP"
(cd out && zip -qry LiftLogv2.ipa Payload && rm -rf Payload)
ls -lh out/LiftLogv2.ipa
