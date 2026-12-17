# D-001: Admin sessions are kept in localStorage, with a 30-minute lock

| Slice | Status | Replaces | Replaced by | Risks |
|---|---|---|---|---|
| 1 | Accepted | — | — | [R-001](../../RISKS.md) |

## Decision

The access and refresh tokens are stored in `localStorage`, so every tab shares one session and opening a new tab doesn't ask for a sign-in.

After 30 minutes without activity in any tab (`VITE_IDLE_LOCK_MINUTES`; 5 minutes until #34), the portal locks every tab: it ends the session on the backend and clears the tokens, but remembers the email. Each tab keeps its page. Unlocking means signing in again, with the password and a new code, and every tab carries on where it was. A tab opened after the 30 minutes have passed starts locked.

Activity is mouse, keyboard, scroll and touch input in any tab, and every change the admin makes through the GP API (a POST, PUT, PATCH or DELETE). Reads don't count, so the 60-second background refetches never keep a session open. Switching tabs alone doesn't lock anything.

The backend enforces the same limit (#34): an admin's refresh token stops working 30 minutes after it was issued (`app.jwt.admin-idle-minutes`), and each refresh issues a new one. While the admin is active, the portal refreshes once the refresh token is 5 minutes old and there was activity since it was issued, so the backend's limit always lands between 30 and 35 minutes after the last activity. A session left open in a closed browser ends on the backend on its own. An active admin is never asked to sign in again.

Only one tab refreshes the tokens at a time, using the browser's Web Locks: each refresh token works once, and the backend answers a second use with 401.

## Why

Agreed on 2 Nov 2026 before the build. Admins work across several tabs, such as a member in one and their guarantee in another, and a sign-in for each tab would be a code email each time (BlockCoop D-009). The lock limits how long an unattended screen stays open.

Raised to 30 minutes on 13 Nov 2026 (#34): admins were signed out after a few minutes reading in another tab. Enforcing it on the backend too means the limit holds even when the portal isn't open to lock.

## Impact

- `blockcoop-admin.session` holds the tokens, `blockcoop-admin.activity` the last activity time across tabs, and `blockcoop-admin.locked` the locked email. Tabs follow one another through storage events.
- On sign-in the activity time is written before the session, so another tab never sees the new session as already idle.
- "Sign out" ends this session in every tab. "Sign out everywhere" and changing the password end every session on every device, as the backend does.
- Pages read by one admin are cleared from memory when the session ends, so the next admin to sign in on that browser doesn't see them.

## Reviewed on 17 Dec 2026 (#255): kept

The sign-in review asked whether to move the tokens out of `localStorage` (access token in memory, refresh token in an
httpOnly cookie). **Kept as it is**, because:

- The Content Security Policy allows scripts from the portal only (`script-src 'self'`, D-003) and calls to the API
  only, so an injected script can't load more code or send the tokens to another site.
- Since #255, signing out and the idle lock refuse the session's access token at once (the backend bumps the account's
  token version), not up to 30 minutes later, so tokens left behind by a session that ended are useless.
- Moving to a cookie would mean rebuilding the backend's admin sign-in, refresh and CSRF handling, and the shared
  session across tabs (Web Locks refresh) with it.

The remaining risk is R-001: a script already running on the portal could use the tokens while the session lasts.

## Still open

- None.

<details>
<summary>Details</summary>

| Event | What happens |
|---|---|
| A request finds the access token within 30 seconds of expiry | The tab refreshes first, under the lock; a tab that waited finds the new tokens stored and uses them |
| A request is refused with 401 | The tab refreshes once and tries again |
| The refresh token is refused, or has expired | The session is cleared and every tab goes to sign-in, coming back to its page after |
| Activity since the refresh token was issued, and it is 5 minutes old | One tab refreshes it under the lock, to keep the session alive on the backend |
| No activity in any tab for the idle time | Every tab locks within 15 seconds, or as soon as a background tab comes back into view |
| The backend can't be reached when locking | The tokens are still cleared; the refresh token expires on its own within 35 minutes |

</details>
