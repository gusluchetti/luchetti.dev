#!/usr/bin/env bash
# Ship the commit that is checked out: build it, put it on the server as a new release, switch `current` to it,
# check that the live site is serving it, and only then push it to main. So main is always what is live.
# If the check fails, the server goes back to the release it had, nothing is pushed, and this exits with an error.
# The server comes from DEPLOY_HOST (user@host), set in the environment or in .deploy.env, which git ignores.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .deploy.env ] && . ./.deploy.env
: "${DEPLOY_HOST:?set DEPLOY_HOST, in the environment or in .deploy.env}"

url=https://luchetti.dev
site=/opt/sites/www/luchetti
release=releases/$(date -u +%Y%m%d-%H%M%S)

# Only a commit can be shipped, and only one that main can move forward to.
[ -z "$(git status --porcelain)" ] || { echo "uncommitted changes: commit them first" >&2; exit 1; }
git fetch -q origin main
git merge-base --is-ancestor origin/main HEAD || { echo "main has commits this branch lacks: merge or rebase onto origin/main first" >&2; exit 1; }
commit=$(git rev-parse HEAD)

bun install --frozen-lockfile
bun run build
echo "$commit" > dist/release.txt

ssh "$DEPLOY_HOST" "mkdir -p $site/releases"
rsync -a --delete dist/ "$DEPLOY_HOST:$site/$release/"
before=$(ssh "$DEPLOY_HOST" "readlink $site/current || true")
switch() { ssh "$DEPLOY_HOST" "cd $site && ln -sfn $1 current.new && mv -T current.new current"; }
switch "$release"

# The live site has to answer with this very commit, and its main pages have to load.
live() {
  [ "$(curl -fsS -m 20 "$url/release.txt?$commit")" = "$commit" ] || { echo "$url is not serving this release" >&2; return 1; }
  local path
  for path in / /blog /now /cv /recs /cv.pdf /rss.xml; do
    curl -fsS -m 20 -o /dev/null "$url$path?$commit" || { echo "$url$path did not load" >&2; return 1; }
  done
}
if ! live; then
  if [ -n "$before" ]; then switch "$before"; echo "check failed: the server is back on $before, nothing pushed" >&2
  else echo "check failed: nothing pushed" >&2; fi
  exit 1
fi

# Keep the five newest releases.
ssh "$DEPLOY_HOST" "cd $site && ls -1d releases/* | head -n -5 | xargs -r rm -rf"
git push origin "$commit:main"
echo "deployed $release and pushed ${commit:0:7} to main"
