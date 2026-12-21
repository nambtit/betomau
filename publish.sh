#!/usr/bin/env bash
# Publishes the site to GitHub Pages: checks the working tree, rebuilds and validates the generated files,
# runs the browser tests (Chromium, Firefox and WebKit, desktop and mobile), makes the repository public if
# it is private (after asking), pushes the branch, turns Pages on for the repository root and waits until
# the live site answers. Any failed check stops the script before anything is pushed.
# Usage: ./publish.sh            (run from anywhere; it works on the repository the script lives in)
# Needs: git, gh (logged in), curl, node, and the tools installed once:
#   npm --prefix tools install && npm --prefix tools run test:install
set -euo pipefail

REPO="nambtit/betomau"
BRANCH="main"
SITE_URL="https://nambtit.github.io/betomau/"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

step() { printf '\n==> %s\n' "$1"; }
fail() { printf 'ERROR: %s\n' "$1" >&2; exit 1; }

step "Checking tools and login"
command -v git >/dev/null || fail "git is not installed"
command -v gh >/dev/null || fail "GitHub CLI (gh) is not installed"
command -v curl >/dev/null || fail "curl is not installed"
command -v node >/dev/null || fail "node is not installed"
[ -d "$ROOT/tools/node_modules/@playwright/test" ] \
  || fail "tools are not installed; run: npm --prefix tools install && npm --prefix tools run test:install"
gh auth status >/dev/null 2>&1 || fail "gh is not logged in; run: gh auth login"

step "Checking the repository"
current_branch="$(git -C "$ROOT" rev-parse --abbrev-ref HEAD)"
[ "$current_branch" = "$BRANCH" ] || fail "on branch '$current_branch', expected '$BRANCH'"
[ -z "$(git -C "$ROOT" status --porcelain)" ] || fail "uncommitted changes; commit or stash them first"
remote_url="$(git -C "$ROOT" remote get-url origin)"
case "$remote_url" in
  *"$REPO"*) ;;
  *) fail "origin is '$remote_url', expected $REPO" ;;
esac

step "Validating pages and rebuilding generated files"
node "$ROOT/tools/validate.mjs" | tail -1
npm --prefix "$ROOT/tools" run --silent build
[ -z "$(git -C "$ROOT" status --porcelain)" ] \
  || fail "the build changed generated files; review and commit them, then run again"

step "Running browser tests (Chrome, Firefox, Safari engines; desktop and mobile)"
npm --prefix "$ROOT/tools" test \
  || fail "browser tests failed; nothing was published. Report: npx --prefix tools playwright show-report tools/playwright-report"

step "Checking repository visibility"
visibility="$(gh repo view "$REPO" --json visibility --jq .visibility)"
if [ "$visibility" != "PUBLIC" ]; then
  echo "$REPO is $visibility. GitHub Pages on a free account needs a public repository."
  read -r -p "Make $REPO public now? [y/N] " answer
  [ "$answer" = "y" ] || [ "$answer" = "Y" ] || fail "repository left $visibility; nothing was published"
  gh repo edit "$REPO" --visibility public --accept-visibility-change-consequences
fi

step "Pushing $BRANCH"
git -C "$ROOT" push -u origin "$BRANCH"

step "Turning on GitHub Pages (branch $BRANCH, folder /)"
if gh api "repos/$REPO/pages" >/dev/null 2>&1; then
  gh api "repos/$REPO/pages" -X PUT -f "source[branch]=$BRANCH" -f "source[path]=/" >/dev/null
else
  gh api "repos/$REPO/pages" -X POST -f "source[branch]=$BRANCH" -f "source[path]=/" >/dev/null
fi

step "Waiting for the Pages build"
commit="$(git -C "$ROOT" rev-parse HEAD)"
status=""
for _ in $(seq 1 60); do
  build="$(gh api "repos/$REPO/pages/builds/latest" --jq '.status + " " + .commit' 2>/dev/null || true)"
  status="${build%% *}"
  if [ "${build#* }" = "$commit" ] && { [ "$status" = "built" ] || [ "$status" = "errored" ]; }; then break; fi
  sleep 5
done
[ "$status" = "built" ] || fail "Pages build status is '${status:-unknown}'; see https://github.com/$REPO/actions"

step "Checking the live site"
for _ in $(seq 1 24); do
  page="$(curl -fsS "$SITE_URL" 2>/dev/null || true)"
  if grep -q "Bé Tô Màu" <<<"$page"; then
    printf '\nPublished: %s\n' "$SITE_URL"
    exit 0
  fi
  sleep 5
done
fail "the build finished but $SITE_URL is not answering yet; try it again in a minute"
