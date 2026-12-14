#!/usr/bin/env bash
# Build the site and put it on the server: upload as a new release, then switch `current` to it.
# The server comes from DEPLOY_HOST (user@host), set in the environment or in .deploy.env, which git ignores.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .deploy.env ] && . ./.deploy.env
: "${DEPLOY_HOST:?set DEPLOY_HOST, in the environment or in .deploy.env}"

site=/opt/sites/www/luchetti
release=releases/$(date -u +%Y%m%d-%H%M%S)

bun install --frozen-lockfile
bun run build

ssh "$DEPLOY_HOST" "mkdir -p $site/releases"
rsync -a --delete dist/ "$DEPLOY_HOST:$site/$release/"
# Switch in one step, then keep the five newest releases.
ssh "$DEPLOY_HOST" "cd $site && ln -sfn $release current.new && mv -T current.new current && ls -1d releases/* | head -n -5 | xargs -r rm -rf"
echo "deployed $release"
