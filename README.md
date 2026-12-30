# BlockCoop Guarantor Pool Admin

The admin portal for the BlockCoop Guarantor Pool (issue #142 in the backend repo), built from the approved wireframe. React 18, TypeScript, Vite, Tailwind and shadcn/ui. It calls the GP API directly from the browser.

## Run it

```sh
npm install
cp .env.example .env        # then edit if your backend isn't on localhost:8080
npm run dev                 # http://localhost:3001
```

The backend must allow the portal's address for CORS (`CORS_ALLOWED_ORIGINS`). The ports are `3001` (dev) and `3002` (`npm run preview`), the two origins the dev backend allows.

### Settings (`.env`)

| Setting | Default | Used for |
|---|---|---|
| `PORT` | `3001` | Dev server port |
| `PREVIEW_PORT` | `3002` | `npm run preview` port |
| `VITE_API_BASE_URL` | `http://localhost:8080/api` | The GP API. The browser calls it directly, and `api:types` reads the spec from it |
| `VITE_IDLE_LOCK_MINUTES` | `30` | Minutes without activity, across all tabs, before the portal locks; keep it equal to the backend's `app.jwt.admin-idle-minutes` ([D-001](docs/decisions/D-001-sessions-in-local-storage.md)) |
| `VITE_TIME_ZONE` | `Africa/Nairobi` | Time zone every date and time is shown in ([D-002](docs/decisions/D-002-nairobi-time-and-usdt-precision.md)) |
| `VITE_APP_ENV` | `local` | Shown in the header as a badge unless it is exactly `prod`; "Unknown" when unset |

`VITE_` values are built into the bundle and are not secret.

## A local backend with nothing kept

```sh
npm run stack
```

Starts Postgres in a container that keeps its data in memory and is removed when it stops, then the backend from `../BlockCoop` (build its jar first with `./mvnw -DskipTests package`). It prints the first admin's email and a password made up for the run, then every email the backend would have sent, with sign-in codes and links, since no mail server is set. Ctrl+C stops it and deletes the container and the log.

| Setting (for the script only) | Default | |
|---|---|---|
| `BLOCKCOOP_DIR` | `../BlockCoop` | The backend repo |
| `STACK_API_PORT` | `8080` | The backend's port; point `VITE_API_BASE_URL` at it |
| `STACK_ADMIN_EMAIL` | `admin-a@test.local` | The first admin |

On-chain reads, the KES rate and scheduled jobs are off (chain reads go to an address that refuses at once, so nothing leaves the machine), and so is the backend's rate limit. Uploads go to Cloudflare R2, which isn't set up, so uploading a profile image fails locally. The e2e tests stand in for a member's KYC and proof-of-address uploads by adding the upload's record straight into the throwaway database, and answer the signed link to open a file themselves.

Quotes and guarantees are seeded the same way. A real quote needs the member's headroom (backing and network), and a guarantee only exists once the Lipa API's payment passes the callback, Lipa's status check and the on-chain check of its transaction, none of which a local run reaches. So `seedQuote` and `seedGuarantee` in `tests/e2e/helpers.ts` write the quote, the guarantee and its Lipa payment as the backend would. Everything the screens do with them (filters, manual close, approve and reject) goes through the real API.

## Checks

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript, including the generated API types |
| `npm test` | Vitest: formatting, labels, permissions, the menu, the session store, the API client |
| `npm run e2e` | Playwright: the main flows against `npm run stack`'s backend, started and removed by the run. Members are signed up the way the member app does it, with a throwaway wallet (`ethers`, a dev dependency) |
| `npm run api:types` | Regenerates `src/api/schema.d.ts` from the backend's OpenAPI document (`SWAGGER_ENABLED=true`); `-- --file` uses the saved `openapi/gp-api.json` |

Run Playwright's browser install once: `npx playwright install chromium`.

## Hosting

The portal runs on the backend's server, deployed the same way ([D-003](docs/decisions/D-003-hosting-beside-the-backend.md)). [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs Vitest and a build on every push to `main`, then [`deploy/deploy.sh`](deploy/deploy.sh) runs on the server, started over SSH or by the server's timer: it moves to that commit, rebuilds the container and waits for it to be healthy. The image ([`Dockerfile`](Dockerfile)) builds the portal and serves it with Caddy ([`deploy/Caddyfile`](deploy/Caddyfile)), which adds the security headers. The backend's Caddy handles HTTPS on `ADMIN_DOMAIN` and passes requests to this container over the `blockcoop-edge` network, which the backend's compose project creates.

To set it up on the server, as root, once the backend is deployed with `ADMIN_DOMAIN` set (BlockCoop `docs/BACKEND_GUIDE.md`, Running with Docker):

1. Clone this repo beside the backend, e.g. `/root/projects/admin-ui`, the same way the backend was cloned.
2. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` (e.g. `https://blockcoop.duckdns.org/api`) and `VITE_APP_ENV` (e.g. `dev`). `docker compose` passes them to the build; the ports aren't used on the server. Run `docker compose up -d --build` once.
3. On the backend, set `ADMIN_WEB_URL` to the portal's address, e.g. `https://admin-blockcoop.duckdns.org`, so CORS allows it and admin emails link to it.
4. Choose how deploys start: the server's timer, or the workflow's SSH step.

**The server's timer (no repository secrets needed).** [`deploy/poll.sh`](deploy/poll.sh) runs every minute. When `main` has a new commit and GitHub's `test` job passed for it, it runs `deploy/deploy.sh`. It names the commit it deploys. A commit whose tests failed is skipped, and the workflow's deploy job does nothing while the secrets are missing. Install it with:

```sh
cp deploy/systemd/admin-ui-deploy.* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now admin-ui-deploy.timer
journalctl -u admin-ui-deploy -f      # what it deployed or skipped
```

**The workflow's SSH step (needs the repository secrets), as for the backend.**

1. `ssh-keygen -t ed25519 -N "" -f ~/.ssh/gh_actions_admin_ui` and add its public key to `~/.ssh/authorized_keys` as `restrict,command="bash /root/projects/admin-ui/deploy/deploy.sh" ssh-ed25519 AAAA…`, so it can run this deploy and nothing else. The backend's key runs only the backend's.
2. In this repo's Settings → Secrets and variables → Actions, add `DEPLOY_HOST`, `DEPLOY_SSH_KEY` (the whole private key `~/.ssh/gh_actions_admin_ui`) and `DEPLOY_KNOWN_HOSTS`, as for the backend. Change the addresses in the workflow if the domains differ.

Both can run together: `deploy/deploy.sh` takes a lock, so one deploy waits for the other, and the second finds nothing new to do.

### Releases

Work reaches staging first, and production only after it was checked there. A merge to `staging` deploys staging only; a merge to `main` deploys production only. The backend works the same way, and its `docs/BACKEND_GUIDE.md` ("Releases") explains it in full.

**A normal release**

1. Start the branch from `origin/staging`, open its pull request against `staging` and squash it. Staging deploys.
2. Check it on staging. `ssh blockcoop 'cat /root/projects/admin-ui-staging/.git/deployed'` names the commit it runs.
3. Open a pull request from `staging` to `main`, which lists what production will get, and wait for the go-ahead. If the portal needs a newer backend, release the backend first.
4. Move `main` to the commit that was checked: `git fetch origin && git push origin <checked commit>:refs/heads/main`. Production gets that very commit, and GitHub marks the pull request as merged once `main` has all of it. **Don't press the merge button:** it makes a new commit on `main` that staging never had. If the push is refused, `main` has a fix that `staging` lacks: bring it back first. Never force it.

**An urgent fix to production**

1. Start the branch from `origin/main`, open its pull request against `main` and squash it. Only production deploys.
2. Bring it back straight away: open a pull request from `main` to `staging` and merge it with a **merge commit, never a squash** (`gh pr merge <number> --merge`). Until then no release can be pushed. If they conflict, start a branch from `origin/staging`, run `git merge origin/main`, solve it there, and merge that branch into `staging`, also with a merge commit.

**When only some of staging is approved**

- What is approved came first, and staging was checked while it ran exactly that commit: release that commit.
- Otherwise `git revert` the rest in a pull request to `staging`, check staging again, and release. To bring it back later, revert the revert.

**By hand over SSH**, when GitHub has no runner free. Run `npm test` and `npm run build` yourself first. Merge as above, then name the commit:

```sh
ssh blockcoop 'bash /root/projects/admin-ui-staging/deploy/deploy-staging.sh <commit>'   # staging
ssh blockcoop 'bash /root/projects/admin-ui/deploy/deploy.sh <commit>'                   # production
```

The first takes only a commit on `staging`, the second only one on `main`; each refuses the other's checkout, and an older commit than the one deployed last. To go back, revert on the branch; only the last healthy commit can be put back by hand, after a failed deploy. Running the same commit again by hand rebuilds it, for example after a change in `.env`.

### Staging

A second copy of the portal, built from the `staging` branch, calls the staging API (backend `docs/BACKEND_GUIDE.md`, "Staging"). It runs from its own checkout, `/root/projects/admin-ui-staging`, with [`docker-compose.staging.yml`](docker-compose.staging.yml), and shows a **Staging** badge. Its `.env` (mode 600) holds `STAGING=true`, `VITE_API_BASE_URL=https://gp-api.loyalty.blockcoopsacco.com/api` and the other `VITE_` values. The backend's Caddy serves it at https://admin-blockcoop.duckdns.org. Its own timer deploys each tested commit on `staging`, as production's does for `main`:

```sh
cp deploy/systemd/admin-ui-staging-deploy.* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now admin-ui-staging-deploy.timer
```

## Decisions

The portal keeps its own [decisions](DECISIONS.md) and [risks](RISKS.md), numbered from D-001 and R-001. Backend decisions are cited by name, for example *BlockCoop D-009*.
