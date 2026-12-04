#!/usr/bin/env bash
# Builds an unsigned Lift Log IPA. Tries with the home-screen widget first; if that build fails,
# restores the plain Capacitor project and builds the app on its own so a release still ships.
set -euo pipefail

VERSION="${APP_VERSION:-1.0.${RUN_NUMBER:-0}}"
BUILD="${RUN_NUMBER:-1}"
APP_DIR=ios/App

set_versions() {
  for plist in "$@"; do
    [ -f "$plist" ] || continue
    /usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $VERSION" "$plist"
    /usr/libexec/PlistBuddy -c "Set :CFBundleVersion $BUILD" "$plist"
  done
}

build() {
  rm -rf build
  local status=0
  xcodebuild \
    -workspace "$APP_DIR/App.xcworkspace" \
    -scheme App \
    -configuration Release \
    -sdk iphoneos \
    -destination 'generic/platform=iOS' \
    -derivedDataPath build \
    CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
    build > xcodebuild.log 2>&1 || status=$?
  grep -E "error:|\*\* BUILD" xcodebuild.log | head -n 40 || true
  return "$status"
}

cp "$APP_DIR/App.xcodeproj/project.pbxproj" /tmp/project.pbxproj.bak
cp "$APP_DIR/App/Base.lproj/Main.storyboard" /tmp/Main.storyboard.bak
set_versions "$APP_DIR/App/Info.plist"

WIDGET=no
if [ "${SKIP_WIDGET:-}" != "1" ]; then
  echo "::group::Add widget"
  WIDGET_OK=1
  (
    set -e
    cp native/ios/App/MainViewController.swift native/ios/App/WidgetBridgePlugin.swift native/ios/App/App.entitlements "$APP_DIR/App/"
    rm -rf "$APP_DIR/LiftLogWidget" && cp -R native/ios/LiftLogWidget "$APP_DIR/LiftLogWidget"
    set_versions "$APP_DIR/LiftLogWidget/Info.plist"
    sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="MainViewController" customModule="App" customModuleProvider="target"/' "$APP_DIR/App/Base.lproj/Main.storyboard"
    ruby ci/add_widget.rb
  ) || WIDGET_OK=0
  echo "::endgroup::"
  if [ "$WIDGET_OK" = 1 ] && build; then
    WIDGET=yes
  else
    echo "::warning::Widget build failed. Building the app without the widget."
  fi
fi

if [ "$WIDGET" = no ]; then
  cp /tmp/project.pbxproj.bak "$APP_DIR/App.xcodeproj/project.pbxproj"
  cp /tmp/Main.storyboard.bak "$APP_DIR/App/Base.lproj/Main.storyboard"
  rm -rf "$APP_DIR/LiftLogWidget" "$APP_DIR/App/MainViewController.swift" "$APP_DIR/App/WidgetBridgePlugin.swift" "$APP_DIR/App/App.entitlements"
  build
fi

rm -rf Payload LiftLog.ipa
mkdir Payload
cp -R build/Build/Products/Release-iphoneos/App.app Payload/
APP=Payload/App.app

# Ad-hoc sign so the App Group entitlements travel with the IPA; AltStore re-signs with your Apple ID.
if [ -d "$APP/Frameworks" ]; then
  for f in "$APP"/Frameworks/*; do codesign -f -s - "$f" || true; done
fi
if [ -d "$APP/PlugIns/LiftLogWidget.appex" ]; then
  codesign -f -s - --entitlements native/ios/LiftLogWidget/LiftLogWidget.entitlements "$APP/PlugIns/LiftLogWidget.appex" || true
  codesign -f -s - --entitlements native/ios/App/App.entitlements "$APP" || true
else
  codesign -f -s - "$APP" || true
fi

zip -qry LiftLog.ipa Payload
ls -lh LiftLog.ipa
echo "widget=$WIDGET" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "version=$VERSION" >> "${GITHUB_OUTPUT:-/dev/null}"
