# MartsPlaza Admin

Private staff workspace for MartsPlaza. Authentication uses a dedicated AdminUser identity, an opaque HTTP-only admin
session cookie, explicit staff grants and server-verified TOTP. Marketplace
access/refresh tokens do not grant administrative access. There are
no seeded logins, local MFA shortcuts or operating-data fallbacks.

## Local setup

Use Node 24.22+ (24.x), npm 11, then `npm ci`, `npm run dev`.
The Vite server listens at `http://127.0.0.1:3050`. Set `VITE_API_BASE_URL` to your
backend origin, or use the Nginx/Docker same-origin `/api` proxy with the variable
empty. Add the **exact admin origin** to the backend's `CORS_ORIGINS`; `localhost`
and `127.0.0.1` are different origins. Use the same hostname for both apps in
local development, or the Docker same-origin proxy, so browser cookie site rules
also match. Never put provider keys or secrets in VITE
variables: they become public build output.

For the shared Backend Compose stack, `docker compose ... up --build -d admin`
uses this sibling repository and its `/api` proxy. Preserve the owner's ports.
Production cookies require HTTPS; configure secure cookies and trusted proxy
settings at the deployment boundary. Nginx history fallback supports navigation.

## Staff onboarding

A trusted operator first creates a dedicated staff account using Backend
`scripts/support_staff.py invite` (see its `--help`); the command prompts for the
initial password without echo. A staff administrator can then create/invite further
admin accounts through Team using names, email and an initial password. Deliver
that password through your approved private channel; no email is sent by this form.
Only permissions held by that administrator may be delegated. This records a
grant; the screen does not claim that an invitation email was sent.

Sign in using the staff account password. New invited staff choose **Set up
authenticator**, scan the locally rendered QR code or add the in-memory setup key to their TOTP app, then verify the
current code. Active staff use their existing authenticator. All navigation and
buttons follow actual granular backend permissions. Reverify above the workspace
before sensitive actions (five-minute freshness); expired MFA closes the workspace.
Sign out revokes the backend session. A failed sign-out remains visibly failed.

Only the theme is saved in browser storage. Old prototype identity/state keys are
removed on startup. No passwords, MFA seeds, tokens or operating data are saved
there. The original prototype is retained in Git history, not in runtime behavior.

## Supported workflows and boundaries

The workspace consumes real overview, user/store access, catalog archive/restore,
review queues, orders/shipping exceptions, finance review/recovery, staff and audit
APIs. Empty data, loading, denied and unavailable states are explicit and separate.
No fabricated charts/balances, local financial decisions or sample success states
are used. Case decisions and evidence still use MartsPlaza's assigned support
workspace. This admin app does not yet add business-verification, waiver approvals,
category editing, announcements or support phone changes; their former local-only
prototype buttons have been removed.

Staff cannot clear a provider-evidence financial hold, declare money paid or send
an unsubmitted release. Nonfinancial reviews can be closed with audit. Release
recovery queues a bounded lookup of an already-submitted operation; it preserves
attempt history and holds. Financial commands require a current revision, stable
client ID, reason, fresh MFA and explicit confirmation. A transport failure keeps
the same command ID when retried. Changing the command requires a new review.

## Verification

- `npm test`: permission boundaries.
- `npm run build`: TypeScript and production bundle.
- `npx playwright install chromium` then `npm run test:e2e`: desktop/mobile
  identity, permissions, logout, outage, restore and audited recovery UI checks.
  Tests use synthetic HTTP responses and never a real provider or user account.
- `npm audit --audit-level=moderate`: locked dependency audit.

Backend real PostgreSQL/cookie/MFA HTTP tests are in
`verification/test_admin_boundaries.py` and `verification/test_admin_recovery.py`.
Deploy the corresponding Backend API and migrations through `a01r20261207`
before rolling out this admin build; both authentication status and finance
controls use the updated contracts. See Backend
`docs/implementation/evidence/admin-review-repairs-2026-12-07.md` for issue status.

The existing marketplace `/support` page now has its own staff sign-in gate and
uses the same dedicated admin auth/session/CSRF endpoints for assigned case work.
Deploy the coordinated Frontend update too; ordinary marketplace login is separate.
Migration a02b/a04b preserves existing staff UUIDs and audit records, retires prior
browser elevations, and links marketplace identities only to exclude personal cases.
An email collision with conflicting legacy admin UUIDs stops migration for explicit
operator review; never bypass it by silently merging staff identities.

### Held seller release recovery

In Finance & Payouts, a held release case has **Recheck release evidence**. This
requires finance.operate, recent MFA, a recorded reason and server confirmation.
The backend performs fresh Payluk lookups, never another release/payout. It clears
only an evidence-matched case with a matching native cash booking. Inconclusive
results stay visibly held. Manual case closing cannot waive a financial hold.
Deploy Backend migration head `a01u20261208` (including `a01t20261208`) before using this action. The Backend
`docs/commerce/release-review-recovery.md` runbook covers both affected merchants
and the trusted-shell alternative.
