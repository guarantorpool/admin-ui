#!/usr/bin/env bash
# Deploys from the server's side, for when the repository has no deploy secrets: a systemd timer in each checkout runs
# this every minute (deploy/systemd). When the checkout's branch has a new commit whose "test" job passed on GitHub, it
# deploys it: main to production, or the staging branch where .env says STAGING=true.
# A commit whose tests failed is skipped; one still being tested is looked at again on the next run.
{
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "$(pwd) has no .env, so which stack it is isn't known" >&2; exit 1; }
if grep -q '^STAGING=true$' .env; then branch=staging script=deploy-staging.sh; else branch=main script=deploy.sh; fi

git fetch --quiet origin "+refs/heads/$branch:refs/remotes/origin/$branch"
target=$(git rev-parse "origin/$branch")
[ "$(git rev-parse HEAD)" = "$target" ] && exit 0
skipped=.git/deploy-skipped
[ "$(cat "$skipped" 2>/dev/null)" = "$target" ] && exit 0

# the same GitHub credential git fetches with; passed to curl on stdin so it never shows in the process list
token=$(printf 'protocol=https\nhost=github.com\n\n' | git credential fill | sed -n 's/^password=//p')
# a released commit was tested on staging already, and one passed run of it is enough
conclusion=$(printf 'Authorization: Bearer %s\n' "$token" \
  | curl -fsS -H @- -H 'Accept: application/vnd.github+json' \
      "https://api.github.com/repos/guarantorpool/admin-ui/commits/$target/check-runs?check_name=test" \
  | jq -r '[.check_runs[].conclusion]
      | if any(. == "success") then "success" elif length == 0 or any(. == null) then "pending" else .[0] end')

case "$conclusion" in
  success) DEPLOY_AUTOMATIC=1 bash "deploy/$script" "$target" ;;
  pending) exit 0 ;;
  *)
    echo "Not deploying $(git log -1 --format='%h %s' "$target"): its tests ended with $conclusion"
    echo "$target" > "$skipped"
    ;;
esac
exit 0
}
