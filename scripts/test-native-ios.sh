#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
workdir="$(mktemp -d "${TMPDIR:-/tmp}/amaryllis-ios.XXXXXXXX")"
trap 'rm -rf -- "$workdir"' EXIT

xcrun clang -fobjc-arc -fblocks -framework Foundation -I ios \
  ios/AMRequestTracker.m ios/tests/AMRequestTrackerTests.m \
  -o "$workdir/request-tracker-tests"
"$workdir/request-tracker-tests"
