# Read by deploy.sh and deploy-staging.sh. A stack runs one commit of its own branch, named by whoever starts the deploy.

refuse() { echo "Not deploying: $*" >&2; exit 1; }

# take_commit <branch> <commit>: locks this checkout until the script ends, then moves it to that commit of the branch.
# With DEPLOY_AUTOMATIC set (GitHub Actions or the server's timer) it ends the script when there is nothing left to do.
take_commit() {
  local branch=$1 commit=${2:-} healthy
  [[ $commit =~ ^[0-9a-f]{7,40}$ ]] || refuse "name the commit, e.g. bash $0 \$(git rev-parse origin/$branch)"

  # one deploy of this stack at a time, however it was started
  exec 9>.git/deploy.lock
  flock -n 9 || { echo "Waiting for the deploy that is running"; flock 9; }

  git fetch --quiet origin "+refs/heads/$branch:refs/remotes/origin/$branch"
  commit=$(git rev-parse --verify --quiet "$commit^{commit}") || refuse "$2 is not on the $branch branch"
  git merge-base --is-ancestor "$commit" "origin/$branch" || refuse "${commit:0:7} is not on the $branch branch"

  # the last commit that became healthy; the checkout is already on a later one when that one failed
  healthy=$(cat .git/deployed 2>/dev/null || true)
  if [ -n "${DEPLOY_AUTOMATIC:-}" ] && [ "$healthy" = "$commit" ] && [ "$(git rev-parse HEAD)" = "$commit" ]; then
    echo "${commit:0:7} is already deployed"
    exit 0
  fi
  # a run that waited long in GitHub's queue must not undo a newer deploy
  if [ "$commit" != "$(git rev-parse HEAD)" ] && git merge-base --is-ancestor "$commit" HEAD; then
    [ -z "${DEPLOY_AUTOMATIC:-}" ] || { echo "The server is on a newer commit than ${commit:0:7} already"; exit 0; }
    [ "$commit" = "$healthy" ] \
      || refuse "${commit:0:7} is older than what was deployed last; to go back, revert on the $branch branch"
    # back to the last healthy commit after a failed deploy: the portal's timer must not start the failed one again
    git rev-parse "origin/$branch" > .git/deploy-skipped
  fi

  [ "$healthy" != "$commit" ] || rm -f .git/deployed
  git checkout --quiet --force -B "$branch" "$commit"
}

# once the containers are healthy: .git/deployed names the commit they run
record_deployed() { git rev-parse HEAD > .git/deployed; }
