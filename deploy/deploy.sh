#!/usr/bin/env bash
# Deploys one commit of main to production:  bash deploy/deploy.sh <commit>
# The server's timer runs it (deploy/poll.sh). GitHub Actions can run it over SSH (.github/workflows/deploy.yml) with a
# key that can run nothing else, and sends "production <commit>" or "staging <commit>"; staging is then deployed from its
# own checkout beside this one. .env is left as it is.
# The braces make bash read the whole script before running it, so moving to the commit can replace this file.
{
set -euo pipefail
cd "$(dirname "$0")/.."
. deploy/stated-commit.sh

# never from staging's checkout, whose .env holds staging's settings
[ -f .env ] && ! grep -q '^STAGING=true$' .env || refuse "$(pwd) is not the production checkout"

if [ -n "${SSH_ORIGINAL_COMMAND:-}" ]; then
  [[ $SSH_ORIGINAL_COMMAND =~ ^(production|staging)\ ([0-9a-f]{40})$ ]] || refuse "send \"production <commit>\" or \"staging <commit>\""
  stack=${BASH_REMATCH[1]}
  set -- "${BASH_REMATCH[2]}"
  unset SSH_ORIGINAL_COMMAND
  export DEPLOY_AUTOMATIC=1
  if [ "$stack" = staging ]; then exec bash ../admin-ui-staging/deploy/deploy-staging.sh "$1"; fi
fi

take_commit main "${1:-}"
echo "Deploying $(git log -1 --format='%h %s')"

docker compose up -d --build --remove-orphans

# done when Caddy serves the portal inside the container (the Dockerfile's HEALTHCHECK)
status=starting
for _ in $(seq 1 12); do
  sleep 5
  status=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q web)" 2>/dev/null || echo missing)
  [ "$status" = healthy ] && break
done

if [ "$status" != healthy ]; then
  echo "The portal is $status after the deploy; its last log lines:"
  docker compose logs web --no-color --tail 60
  exit 1
fi

# images left untagged by the new build
docker image prune -f >/dev/null
record_deployed
echo "Deployed and healthy"
exit 0
}
