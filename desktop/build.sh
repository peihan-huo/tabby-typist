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

# Ad-hoc signature, so macOS can remember the Accessibility permission.
codesign --force --sign - "$app"
echo "Built $PWD/$app"
