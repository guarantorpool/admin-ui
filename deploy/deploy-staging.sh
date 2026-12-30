#!/usr/bin/env bash
# Deploys one commit of the staging branch to staging's portal (backend #316):  bash deploy/deploy-staging.sh <commit>
# It runs from staging's own checkout, where the server's staging timer starts it (deploy/poll.sh). .env is left as it is.
# The braces make bash read the whole script before running it, so moving to the commit can replace this file.
{
set -euo pipefail
cd "$(dirname "$0")/.."
. deploy/stated-commit.sh

grep -q '^STAGING=true$' .env 2>/dev/null || refuse "$(pwd) is not the staging checkout (no STAGING=true in .env)"

take_commit staging "${1:-}"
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
record_deployed
echo "Staging deployed and healthy"
exit 0
}
