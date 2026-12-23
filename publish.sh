#!/usr/bin/env bash
# Publishes the site to GitHub Pages: checks the working tree, validates the pages, type-checks the
# TypeScript sources and tools, rebuilds assets/*.js and the generated files and fails unless they match
# what is committed, runs the browser tests (Chromium, Firefox and WebKit, desktop and mobile), makes the
# repository public if it is private (after asking), stamps the release version (assets/version.js, local
# time yyyymmddHHMM, 24-hour, always newer than the version the live site serves: one minute after it when
# the clock is not later), rebuilds the service worker for it and commits both as "Release <version>",
# pushes the branch, turns Pages on for the repository root and waits until the live site serves that
# version. So every publish raises the version, also when main already holds a merged pull request.
# Any failed check stops the script before anything is pushed.
# Usage: ./publish.sh            (run from anywhere; it works on the repository the script lives in)
# Needs: git, gh (logged in), curl, node 26 or newer (.nvmrc), and the tools installed once:
#   npm --prefix tools install && npm --prefix tools run test:install
set -euo pipefail

REPO="nambtit/betomau"
BRANCH="main"
SITE_URL="https://nambtit.github.io/betomau/"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

step() { printf '\n==> %s\n' "$1"; }
fail() { printf 'ERROR: %s\n' "$1" >&2; exit 1; }
# The version the live site serves (yyyymmddHHMM), past any cache; empty when it cannot be read.
live_version() {
  curl -fsS "${SITE_URL}assets/version.js?t=$(date +%s)" 2>/dev/null \
    | sed -n "s/.*BCB_VERSION = '\([0-9]\{12\}\)'.*/\1/p" || true
}

step "Checking tools and login"
command -v git >/dev/null || fail "git is not installed"
command -v gh >/dev/null || fail "GitHub CLI (gh) is not installed"
command -v curl >/dev/null || fail "curl is not installed"
command -v node >/dev/null || fail "node is not installed"
node_major="$(node -p 'process.versions.node.split(".")[0]')"
[ "$node_major" -ge 26 ] \
  || fail "node $(node --version) is too old; the tools need Node 26 or newer ($(cat "$ROOT/.nvmrc") in .nvmrc; run: nvm use)"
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
git -C "$ROOT" fetch --quiet origin "$BRANCH"
git -C "$ROOT" merge-base --is-ancestor "origin/$BRANCH" HEAD \
  || fail "GitHub has commits on $BRANCH that are not here (such as a merged pull request); run: git -C \"$ROOT\" pull --ff-only origin $BRANCH"

step "Validating pages, type-checking and rebuilding assets and generated files"
node "$ROOT/tools/validate.ts" | tail -1
npm --prefix "$ROOT/tools" run --silent typecheck || fail "type errors in src/ or tools/; fix them first"
npm --prefix "$ROOT/tools" run --silent build
[ -z "$(git -C "$ROOT" status --porcelain)" ] \
  || fail "the build changed assets/*.js or generated files; review and commit them, then run again"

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

step "Stamping the release version (newer than the live one)"
live="$(live_version)"
echo "live version: ${live:-unknown}"
version="$(node "$ROOT/tools/next-version.ts" "$live")" || fail "could not work out the next version"
node "$ROOT/tools/stamp-version.ts" "$version" >/dev/null
node "$ROOT/tools/build-site.ts" >/dev/null
git -C "$ROOT" add assets/version.js sw.js
if git -C "$ROOT" diff --cached --quiet; then
  echo "version $version is already committed"
else
  git -C "$ROOT" commit --quiet -m "Release $version"
fi
[ -z "$(git -C "$ROOT" status --porcelain)" ] \
  || fail "stamping the version changed files other than assets/version.js and sw.js; nothing was pushed"
echo "version $version"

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
  deployed="$(curl -fsS "${SITE_URL}assets/version.js?v=$version" 2>/dev/null || true)"
  if grep -q "Bé Tô Màu" <<<"$page" && grep -qF "'$version'" <<<"$deployed"; then
    printf '\nPublished version %s: %s\n' "$version" "$SITE_URL"
    exit 0
  fi
  sleep 5
done
fail "the build finished but $SITE_URL is not serving version $version yet; try it again in a minute"
