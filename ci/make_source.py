#!/usr/bin/env python3
"""Update altstore/source.json with the IPA that was just built.

Usage: make_source.py <ipa> <version> <build> <repo>   (repo = owner/name)
Reads entitlements and privacy keys straight from the built app, so the source always
declares exactly what the IPA asks for (AltStore 2 refuses mismatches).
"""
import datetime
import json
import os
import plistlib
import subprocess
import sys

ipa, version, build, repo = sys.argv[1:5]


def changelog_text(ver):
    try:
        with open("www/changelog.json") as f:
            log = json.load(f)
        entry = next((v for v in log if v["version"] == ver), log[0])
        return f"{entry.get('title', '')}\n" + "\n".join(f"• {i}" for i in entry.get("items", []))
    except Exception:
        return "Workout log, nutrition, progress charts and Claude plan sync."


owner, name = repo.split("/")
app_dir = "Payload/App.app"
raw = f"https://raw.githubusercontent.com/{repo}/main"
path = "altstore/source.json"

with open(os.path.join(app_dir, "Info.plist"), "rb") as f:
    info = plistlib.load(f)

entitlements = set()
binaries = [app_dir]
plugins = os.path.join(app_dir, "PlugIns")
if os.path.isdir(plugins):
    binaries += [os.path.join(plugins, p) for p in os.listdir(plugins) if p.endswith(".appex")]
ignore = {"application-identifier", "com.apple.developer.team-identifier", "get-task-allow", "keychain-access-groups"}
for b in binaries:
    try:
        out = subprocess.run(["codesign", "-d", "--entitlements", ":-", b], capture_output=True, check=True).stdout
        if out.strip():
            entitlements |= {k for k in plistlib.loads(out) if k not in ignore}
    except Exception as e:  # unsigned binary or no entitlements
        print(f"no entitlements read from {b}: {e}")

privacy = {k: v for k, v in info.items() if k.startswith("NS") and k.endswith("UsageDescription")}
widget = os.path.isdir(os.path.join(plugins, "LiftLogWidget.appex"))

entry = {
    "version": version,
    "buildVersion": str(build),
    "date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "localizedDescription": changelog_text(version)
    + ("" if widget else "\nThis build has no home-screen widget."),
    "downloadURL": f"https://github.com/{repo}/releases/download/v{version}/LiftLog.ipa",
    "size": os.path.getsize(ipa),
    "minOSVersion": info.get("MinimumOSVersion", "14.0"),
}

source = {
    "name": "Lift Log",
    "identifier": f"com.{owner.lower()}.liftlog.source",
    "subtitle": "Kalp's workout tracker",
    "description": "Personal source for Lift Log. Every build from GitHub Actions shows up here.",
    "iconURL": f"{raw}/www/icon-512.png",
    "website": f"https://github.com/{repo}",
    "tintColor": "#1f5fbf",
    "apps": [],
    "news": [],
}
if os.path.exists(path):
    with open(path) as f:
        old = json.load(f)
    old_versions = old.get("apps", [{}])[0].get("versions", []) if old.get("apps") else []
else:
    old_versions = []

versions = [entry] + [v for v in old_versions if v.get("version") != version][:4]
source["apps"] = [{
    "name": "Lift Log",
    "bundleIdentifier": info["CFBundleIdentifier"],
    "developerName": "Kalp Soni",
    "subtitle": "Log lifts, track progress, send to your trainer",
    "localizedDescription": "Log every set against your trainer's plan, see last session's numbers, "
                            "track PRs, weekly consistency and body check-ins, and send workouts to your trainer "
                            "on WhatsApp. Syncs with Claude so new plans arrive automatically.",
    "iconURL": f"{raw}/www/icon-512.png",
    "tintColor": "#1f5fbf",
    "category": "lifestyle",
    "screenshots": [],
    "versions": versions,
    "appPermissions": {"entitlements": sorted(entitlements), "privacy": privacy},
}]

os.makedirs("altstore", exist_ok=True)
with open(path, "w") as f:
    json.dump(source, f, indent=2, ensure_ascii=False)
    f.write("\n")
print(json.dumps(source["apps"][0]["appPermissions"]), entry["size"], "bytes")
