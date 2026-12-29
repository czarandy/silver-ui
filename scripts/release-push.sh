#!/usr/bin/env bash
#
# release-push.sh — push the version commit and its tag, all or nothing.
#
# Called by release.sh. --atomic matters: otherwise git updates the branch and
# the tag independently, so when the branch is rejected — someone merged since
# the last sync — the tag can still land on origin. release-sync.sh fetches
# --tags, so a stray tag comes back on every run and blocks `npm version` from
# ever creating it again. This is how v1.5.5 once wedged this repo.
#
# The tag is named rather than left to --follow-tags, which skips a tag that
# origin already has and still reports success.
#
# Usage: release-push.sh <tag> <pre-bump-sha>
#   exit 0 = commit + tag are on origin
#   exit 1 = origin untouched, local tree restored to <pre-bump-sha>
set -euo pipefail

ok() { printf '\033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '\033[33m!\033[0m %s\n' "$1"; }
die() { printf '\033[31m✗ %s\033[0m\n' "$1" >&2; exit 1; }

TAG="${1:-}"
PRE_BUMP="${2:-}"
{ [ -n "$TAG" ] && [ -n "$PRE_BUMP" ]; } || die "Usage: release-push.sh <tag> <pre-bump-sha>"

if git push --atomic origin HEAD "refs/tags/$TAG"; then
  ok "Pushed commit and tag to origin"
  exit 0
fi

warn "Push failed. Rolling back the version commit and tag."
git tag -d "$TAG" >/dev/null 2>&1 || true
git reset --hard "$PRE_BUMP" >/dev/null 2>&1 \
  || die "Push failed, and restoring $PRE_BUMP also failed. Your working tree needs manual repair."

die "Push failed — repository restored to pre-bump state. If something just merged, re-run; otherwise fix the issue first."
