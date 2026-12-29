#!/usr/bin/env bash
# Deploys the latest main to staging's portal (backend #316), from staging's own checkout. Started by the server's
# staging timer (deploy/poll.sh with DEPLOY_SCRIPT=deploy-staging.sh) or by hand. .env is left as it is.
# The braces make bash read the whole script before running it, so the git reset below can replace this file.
{
set -euo pipefail
cd "$(dirname "$0")/.."

grep -q '^STAGING=true$' .env 2>/dev/null || { echo "$(pwd) is not the staging checkout (no STAGING=true in .env)" >&2; exit 1; }

exec 9>.git/deploy.lock
flock 9

git fetch --quiet origin main
git reset --hard --quiet origin/main
echo "Deploying staging $(git log -1 --format='%h %s')"

compose() { docker compose -f docker-compose.staging.yml "$@"; }
compose up -d --build --remove-orphans

status=starting
for _ in $(seq 1 12); do
  sleep 5
  status=$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q staging-admin-web)" 2>/dev/null || echo missing)
  [ "$status" = healthy ] && break
done

if [ "$status" != healthy ]; then
  echo "Staging's portal is $status after the deploy; its last log lines:"
  compose logs staging-admin-web --no-color --tail 60
  exit 1
fi

docker image prune -f >/dev/null
echo "Staging deployed and healthy"
exit 0
}
