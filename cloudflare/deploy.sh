#!/bin/sh
# Runs at the end of the build on Cloudflare and puts the web app online, so
# that every merge goes live even if the deploy command there only stores it.
set -eu

if [ "${WORKERS_CI:-}" != 1 ] || [ "${WORKERS_CI_BRANCH:-}" != master ]; then
  echo 'Not a build of master on Cloudflare, so nothing goes online.'
  exit 0
fi

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
  echo 'NOT ONLINE: the build step has no Cloudflare token. Set the deploy command to "pnpm dlx wrangler@4.177.0 deploy" under Settings > Build.'
  exit 0
fi

pnpm dlx wrangler@4.177.0 deploy
