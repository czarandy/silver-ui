#!/usr/bin/env bash
#
# clean-worktrees.sh — remove local worktrees and branches, leaving only the
# main checkout. Run it as `pnpm clean-worktrees`.
#
# Every linked worktree and every local branch other than `main` (and whatever
# the main checkout has checked out) is a candidate. Each one is either:
#
#   removed silently  -> merged and clean: its PR merged with exactly this tip
#                        (squash merges included), or its tip is already in
#                        origin/main, and it has no uncommitted changes
#   prompted for      -> anything else: an unmerged branch, unpushed commits,
#                        uncommitted changes, a detached HEAD. Default is no.
#
# "Merged" compares the PR's head commit with the local tip, not just the
# branch name, so a reused branch name with new commits is never taken for the
# old merged PR. When `gh` is missing or not signed in, only the origin/main
# check applies and everything else is prompted for.
#
# Remote branches are never touched. The worktree the script is run from is
# skipped, since removing it would delete the caller's working directory.
#
# Usage: clean-worktrees.sh   (answers are read from stdin; EOF means no)
set -euo pipefail

info() { printf '\033[36m›\033[0m %s\n' "$1"; }
ok()   { printf '\033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '\033[33m!\033[0m %s\n' "$1"; }
die()  { printf '\033[31m✗ %s\033[0m\n' "$1" >&2; exit 1; }

git rev-parse --git-dir >/dev/null 2>&1 || die "Not inside a git repository."

ROOT="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
HERE="$(git rev-parse --show-toplevel)"
cd "$ROOT"

ROOT_BRANCH="$(git symbolic-ref --quiet --short HEAD || true)"

# Worktrees whose directory was deleted by hand would otherwise be listed but
# unremovable.
git worktree prune

info "Fetching origin"
if git fetch --quiet --prune origin 2>/dev/null; then :; else
  warn "Could not fetch origin; merge checks use the last fetched state."
fi
BASE="origin/main"
git rev-parse --verify --quiet "$BASE" >/dev/null || BASE="main"

GH_OK=0
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  GH_OK=1
else
  warn "GitHub CLI unavailable or signed out; squash-merged branches will be prompted for."
fi

REMOVED=0
KEPT=0

rel() { case "$1" in "$ROOT"/*) printf '%s' "${1#"$ROOT"/}" ;; *) printf '%s' "$1" ;; esac; }

plural() { if [ "$1" -eq 1 ]; then printf '%s %s' "$1" "$2"; else printf '%s %ss' "$1" "$2"; fi; }

# is_merged <branch> <tip>: the tip is in origin/main, or a merged PR for this
# branch had exactly this tip as its head. Sets MERGED_HOW to say which.
MERGED_HOW=""
is_merged() {
  local br="$1" tip="$2" heads
  if git merge-base --is-ancestor "$tip" "$BASE" 2>/dev/null; then
    MERGED_HOW="already in $BASE"
    return 0
  fi
  [ -n "$br" ] && [ "$GH_OK" = 1 ] || return 1
  heads="$(gh pr list --head "$br" --state merged --json headRefOid --jq '.[].headRefOid' 2>/dev/null)" \
    || return 1
  printf '%s\n' "$heads" | grep -qxF "$tip" || return 1
  MERGED_HOW="PR merged"
}

confirm() {
  local reply=""
  printf '  Remove it? [y/N] '
  read -r reply || true
  [ -t 0 ] || printf '%s\n' "$reply"
  case "$reply" in [Yy] | [Yy][Ee][Ss]) return 0 ;; *) return 1 ;; esac
}

# handle <branch> <worktree>: either may be empty (a detached worktree has no
# branch; a plain branch has no worktree).
handle() {
  local br="$1" wt="$2" tip dirty=0 unpushed name reasons=""

  if [ -n "$wt" ]; then
    tip="$(git -C "$wt" rev-parse HEAD)"
    dirty="$(git -C "$wt" status --porcelain | wc -l | tr -d ' ')"
  else
    tip="$(git rev-parse "refs/heads/$br")"
  fi

  name="${br:-detached HEAD}"
  [ -n "$wt" ] && name="$name ($(rel "$wt"))"

  if is_merged "$br" "$tip"; then
    [ "$dirty" -gt 0 ] && reasons="$MERGED_HOW, but $(plural "$dirty" "uncommitted change")"
  else
    reasons="not merged"
    unpushed="$(git rev-list --count "$tip" --not --remotes)"
    [ "$unpushed" -gt 0 ] && reasons="$reasons, $(plural "$unpushed" "commit") not on origin"
    [ "$dirty" -gt 0 ] && reasons="$reasons, $(plural "$dirty" "uncommitted change")"
  fi

  if [ -n "$reasons" ]; then
    printf '\033[33m?\033[0m %s\n    %s\n' "$name" "$reasons"
    if ! confirm; then
      info "Kept $name"
      KEPT=$((KEPT + 1))
      return
    fi
  fi

  if [ -n "$wt" ]; then
    if [ "$dirty" -gt 0 ]; then
      git worktree remove --force "$wt"
    else
      git worktree remove "$wt"
    fi || { warn "Could not remove $(rel "$wt")"; KEPT=$((KEPT + 1)); return; }
  fi
  if [ -n "$br" ]; then
    git branch --quiet -D "$br" || { warn "Could not delete branch $br"; KEPT=$((KEPT + 1)); return; }
  fi
  ok "Removed $name"
  REMOVED=$((REMOVED + 1))
}

# One "path<TAB>branch" line per linked worktree; branch is empty when detached.
WORKTREES="$(git worktree list --porcelain | awk '
  /^worktree / { path = substr($0, 10); branch = "" }
  /^branch /   { branch = substr($0, 8); sub("^refs/heads/", "", branch) }
  /^$/         { if (path != "") print path "\t" branch; path = "" }
  END          { if (path != "") print path "\t" branch }
')"

# Read the lists on fd 3 so prompts can read answers from stdin.
while IFS="$(printf '\t')" read -r wt br <&3; do
  [ -n "$wt" ] && [ "$wt" != "$ROOT" ] || continue
  if [ "$wt" = "$HERE" ]; then
    warn "Skipping $(rel "$wt"): you are running from it."
    KEPT=$((KEPT + 1))
    continue
  fi
  handle "$br" "$wt"
done 3<<<"$WORKTREES"

# Branches still checked out somewhere (kept worktrees) are not candidates.
CHECKED_OUT="$(git worktree list --porcelain | sed -n 's|^branch refs/heads/||p')"

while read -r br <&3; do
  [ -n "$br" ] || continue
  [ "$br" = main ] || [ "$br" = "$ROOT_BRANCH" ] && continue
  printf '%s\n' "$CHECKED_OUT" | grep -qxF "$br" && continue
  handle "$br" ""
done 3< <(git for-each-ref --format='%(refname:short)' refs/heads)

git worktree prune
echo
ok "Removed $REMOVED, kept $KEPT."
