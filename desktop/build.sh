#!/bin/sh
# Builds desktop/build/Tabby Typist.app (macOS 13+, needs the Xcode command-line
# tools: xcode-select --install). Run from anywhere:  desktop/build.sh
set -eu
cd "$(dirname "$0")"

app="build/Tabby Typist.app"
rm -rf build
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"

swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos13.0" \
  -o "$app/Contents/MacOS/TabbyTypist" TabbyTypist.swift
cp Info.plist "$app/Contents/Info.plist"
cp pet.html ../cat.js "$app/Contents/Resources/"

# Ad-hoc signature with a requirement that names only the bundle id, so the
# Accessibility permission you grant keeps working after a rebuild (a plain
# ad-hoc signature is tied to this exact build).
codesign --force --sign - \
  --requirements '=designated => identifier "io.github.peihan-huo.tabby-typist"' "$app"
echo "Built $PWD/$app"
