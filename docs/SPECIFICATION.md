> Implementation correction — 7 December 2026: this document includes historical
> design proposals. Current runtime behavior and supported scope are in README.md
> and ADMIN_GUIDE.md. Dedicated AdminUser/AdminSession authentication replaces the
> proposed shared marketplace identity; role labels grant no authority. Granular
> StaffGrant permissions, MFA, assignment and personal-case exclusions still apply.
> Manual provider-evidence unhold/declare-paid operations are unavailable. Unsupported
> prototype workflows remain planned. The local QR component never sends MFA seeds
> to another service.

> Current implementation note (7 December 2026): this document is an architecture roadmap, not evidence that every proposed admin feature is live. See README.md, ADMIN_GUIDE.md and Backend docs/implementation/evidence/admin-review-repairs-2026-12-07.md for the implemented API-backed scope, removed prototype controls and current verification. No local/demo authentication or sample-data operating mode is shipped.

# MartsPlaza Admin Portal — Master Architecture, Functional & Engineering Specification

> [!NOTE]
> **Audit Scope & Verification Basis**  
> This specification was produced from a strictly **read-only** audit of all MartsPlaza repositories in `Kybern-Nexus` as of **2026-12-02**:
> - **Backend:** `Kybern-Nexus/Backend` (branch `development`) — FastAPI modular monolith (`api/modules/*`, `api/infrastructure/*`, `api/v1/app/*`), 89 SQLAlchemy models, Alembic migrations, `scripts/`, `ops/`, and 435 documentation files in `docs/`.
> - **Frontend:** `Kybern-Nexus/Frontend` (branch `development`) — Next.js `16.4.6` App Router + React `19.3.1` + TypeScript `6.0.3` + Tailwind CSS v4 + TanStack React Query v5 + Cloudflare Workers (`vinext`).
> - **Infrastructure:** `Kybern-Nexus/martsplaza-infra` (branch `main`) + `Backend/ops/` + CI/CD workflows (`deploy-worker.yaml`, `deploy-integration.yaml`).
>
> Every route, database table, status enum, environment variable, CLI script, and UI token referenced below is directly verified against the codebase.

---

## 1. Executive Summary & Architectural Verdict

MartsPlaza is a full-lifecycle Nigerian digital marketplace supporting **Storefronts & Catalog v2** (counted/measured variants & inventory), **Marts / PricePal AI Negotiation** (Gemini-backed bargaining with deterministic policy rules & offers), **Payluk Escrow Payments & Double-Entry Ledger** (10-account NGN minor-unit accounting, seller payouts, buyer refund wallet, seller refund funding, and same-store credit), **Shipbubble Courier & Strict-Hours Pickup Fulfilment**, **Item-Level Disputes, Returns & After-Sales**, **Verified Purchase Reviews**, **Elasticsearch Discovery**, and **Transactional Outbox / RabbitMQ Async Execution**.

### Critical Architectural Finding: Extend E-04, Do NOT Revive Legacy Admin

Two completely different privileged designs exist in `Kybern-Nexus/Backend` today:

1. **Legacy `api/v1/app/admin/*` (UNMOUNTED & UNSAFE — DO NOT REVIVE):**
   - Uses a disconnected `admin_users` table (`AdminType`: `supper_admin = "supper"`, `regular_admin = "admin"`), bearer JWTs (`jwt_handler.py`), zero MFA, unguarded `/api/v1/admin/auth/*` routes, and legacy `Product`/`Order` models that are retired (`410 Gone`).
   - Explicitly unmounted in `api/v1/app/router/routers.py` (`# Privileged workspace deferred to E-04; legacy bearer routes removed.`), and `api/v1/utils/auth2.py:is_admin` unconditionally raises `403`.
2. **Active E-04 Privileged Staff Foundation (`api/modules/support/*` + `Frontend/app/support/` — BUILD ON THIS):**
   - Already production-wired and tested (1,090 backend tests + 33 browser E2E journeys).
   - Uses ordinary `users` accounts paired with database-backed `StaffGrant` invitations, **mandatory session-bound TOTP MFA (`StaffElevation`)**, HTTP-only `__Host-*` cookies, exact-origin CSRF, granular `permissions[]`, conflict-of-interest checks (staff cannot act on their own store or purchases), optimistic concurrency (`expected_version`/`expected_revision`), idempotent `StaffCommand` receipts, and PostgreSQL-trigger-enforced immutable `StaffAudit` logs.
   - Currently powers `/support` for **5 narrow permissions** (`cases.read`, `cases.decide`, `cases.review`, `reviews.moderate`, `finance.reconcile`) on **already-assigned** items, while all higher-level admin/operator actions (inviting staff, assigning cases/work, suspending users/stores, importing waitlists, replaying outbox dead-letters, recovering notifications, reverifying Payluk captures) are either **CLI-only** or **unbuilt**.

> [!IMPORTANT]
> **Core Architectural Recommendation**  
> Build the **MartsPlaza Admin Portal** by **extending the existing E-04 `StaffGrant` + TOTP MFA + Immutable Audit security boundary** into a complete, modular platform administration workspace—never reviving legacy `admin_users` or bearer tokens, and never granting admin authority via `User.role` (`BUYER` | `MERCHANT` | `UNSET`).

### High-Level System & Admin Architecture

```mermaid
flowchart LR
    subgraph AdminUser["Admin / Staff Browser"]
        UI["Admin Portal UI\n(Next.js 16 + Direction A Tokens\n+ TOTP MFA Gate)"]
    end

    subgraph Edge["Same-Origin BFF Proxy"]
        BFF["/api/v1/[...path]/route.ts\n(Cookie Allowlist, CSRF,\nNo-Store Cache, SSR Gate)"]
    end

    subgraph API["FastAPI Modular Monolith (Backend)"]
        MW["DiagnosticMiddleware\n+ BrowserBoundary (CSRF/Limits)\n+ CORSMiddleware"]
        AUTH["Cookie Session + StaffGrant\n+ TOTP StaffElevation\n+ Conflict-of-Interest Guard"]
        E04["Existing E-04 Support API\n/api/v1/support/*"]
        ADM["New Admin API Surface\n/api/v1/admin/*"]
        DOM["Commerce / Catalog / Payluk /\nShipbubble / PricePal / Search /\nNotifications / Outbox Modules"]
    end

    subgraph Data["State, Messaging & External Providers"]
        PG[("PostgreSQL\n(89 Models + Triggers +\nImmutable Audits + Outbox)")]
        RD[("Redis\n(Lua Rate Limits / Cache)")]
        MQ[("RabbitMQ + Celery\n(4 Isolated Lanes)")]
        ES[("Elasticsearch\n(martsplaza-products-v1)")]
        EXT["External Providers\n(Payluk, Shipbubble,\nGemini, SMTP, WebPush)"]
        OBS["Observability\n(OTel -> Prometheus,\nLoki, Tempo, Grafana)"]
    end

    UI -->|"Same-origin HTTPS\n__Host-* cookies + X-CSRF-Token"| BFF
    BFF -->|"API_INTERNAL_URL"| MW
    MW --> AUTH
    AUTH --> E04
    AUTH --> ADM
    E04 --> DOM
    ADM --> DOM
    DOM --> PG
    DOM --> RD
    DOM --> MQ
    DOM --> ES
    DOM --> EXT
    API -.->|"Allowlisted Privacy-Safe OTLP"| OBS
```

---

## 2. Deployment, Hosting & Security Architecture

### 2.1 Current Deployment Topologies
MartsPlaza operates across three environments today:
1. **Hosted Development (Active):**
   - **Frontend:** Cloudflare Workers (`vinext` + auxiliary `martplaza-response-store` R2 worker) at `https://dev.martsplaza.com` pointing `API_INTERNAL_URL` to `https://api-dev.martsplaza.com`.
   - **Backend:** Single EC2 host (`/opt/martsplaza-integration`) running `compose.integration.yaml` (`migrate`, `api` on `127.0.0.1:8000`, 4 isolated solo Celery workers: `worker`, `worker-dialogue`, `worker-notifications`, `worker-search`, `dispatcher`, `indexer`, and `elasticsearch:8.19.5`).
2. **Shared Terraform Lab (`martsplaza-infra`):**
   - Local Mac Floci AWS emulator (`192.168.18.4:4566`) with 7 Terraform modules (`storage`, `registry`, `network`, `database`, `identity`, `runtime`, `ingress`) running ECS Fargate tasks behind an internal ALB forwarding port 80 to `frontend:3000`, plus container-backed Redis/RabbitMQ/Elasticsearch.
3. **Future AWS Staging & Production:**
   - Not provisioned yet (`martsplaza-infra/docs/AWS-TRANSITION.md`). Will use isolated AWS accounts/roots, Multi-AZ RDS with PITR/KMS, ElastiCache TLS, Amazon MQ, managed OpenSearch/Elasticsearch, and real TLS/WAF/CDN.

### 2.2 Hosting the Admin UI: `/admin` Inside `Frontend` vs. Dedicated `admin.martsplaza.com`

Because production cookies use the `__Host-` prefix (`Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, **no `Domain` attribute**), the hosting choice directly governs cookie isolation and infrastructure work:

| Dimension | Option A: Protected Route Group in `Frontend` (`/admin`, unifying `/support`) | Option B: Standalone App on `admin.martsplaza.com` |
| :--- | :--- | :--- |
| **Session & Cookie Model** | Shares `__Host-*` cookies and existing `/api/v1/*` BFF proxy seamlessly. | Dedicated `__Host-*` cookie jar scoped strictly to `admin.martsplaza.com` (requires its own same-origin `/api/v1/*` BFF proxy and separate staff login). |
| **Backend CORS / CSRF** | Zero backend config changes (`FRONTEND_URL` already allowed). | Already supported: add `https://admin.martsplaza.com` to `CORS_ORIGINS` (`csrf.origin_allowed()` checks `CORS_ORIGINS ∪ {FRONTEND_URL}`). Use password + TOTP MFA (not single-origin Google OAuth). |
| **Infrastructure Impact** | Zero infra changes on Cloudflare Workers, EC2, or Terraform ALB. | Requires a second Cloudflare Worker + domain (or new ECS service, ECR repo, and ALB host-header rule in `martsplaza-infra`). |
| **Security Isolation** | Shares DOM/origin with public storefront (mitigated by HttpOnly cookies, short-TTL TOTP MFA, and strict RBAC, but still same origin). | Strongest isolation: independent strict CSP, independent Cloudflare Access / VPN / IP allowlist / mTLS gate, smaller bundle, independent releases. |
| **Recommended Strategy** | **Phase 1 (MVP):** Build `app/(admin)/admin/*` (with `/support` redirecting or nested inside) for fast delivery on existing infrastructure. | **Phase 2 (Pre-Production / Gate G-03):** Extract or deploy the Admin app onto `admin.martsplaza.com` behind Cloudflare Access / edge IP allowlist before real production launch. |

### 2.3 Non-Negotiable Security & Financial Invariants (E-04 & R-03)

Every endpoint and screen in the MartsPlaza Admin Portal **must** uphold these existing platform guarantees:

1. **Authentication & Elevation:**
   - HTTP-only cookies only (`Authorization` headers stripped by `Frontend/config/axiosConfig.ts`; zero tokens in `localStorage`/`sessionStorage`).
   - Exact-origin `Origin`/`Referer` + 64-hex `X-CSRF-Token` on all mutating requests (`BrowserBoundary`).
   - Server-side `BrowserSession` + `User` eligibility (`is_active && email_verified && deleted_at IS NULL`) checked on every request.
   - **Mandatory TOTP MFA (`StaffElevation`)** for all admin reads and writes (default 15-minute TTL `SUPPORT_MFA_TTL_SECONDS=900`, DB CHECK capped at `<= 1 hour`; 5 failed attempts = 15-minute lockout; persisted replay counter).
   - **Step-up freshness (`<= 5 minutes` since login/MFA):** Required for initial MFA enrollment, staff permission/revocation changes, user/store suspension, and financial/ops overrides.
2. **Conflict-of-Interest Enforcement:**
   - No staff/admin user may inspect evidence, adjudicate disputes, moderate reviews, approve verification, or resolve financial cases for a `Store` they own (`store.owner_id == staff.user_id`) or an `Order` where they are the buyer (`order.buyer_id == staff.user_id`).
3. **Financial Custody & Finality Boundary:**
   - **No Admin UI button may fabricate bank finality, directly mutate ledger balances, or move money outside verified provider contracts (Payluk).**
   - Review actions (`FinanceCase`, `PaylukReverificationAudit`, `RefundReview`) may record evidence, trigger provider re-queries/lookups, or hold/flag items—never bypass `guard_payout_request()` or Payluk webhook/read verification.
4. **Concurrency, Idempotency & Auditability:**
   - Every consequential mutation must require optimistic concurrency (`expected_version` / `expected_revision`), an idempotency key (`client_id` / `command_id` + SHA-256 `fingerprint`), and an explicit operator confirmation checkbox.
   - Every admin read of sensitive PII/evidence and every admin mutation must commit an immutable audit record protected by PostgreSQL triggers (`UPDATE`/`DELETE` blocked).
5. **Privacy, Data Minimization & Anti-Enumeration:**
   - Never expose raw bank account numbers, MFA seeds, encryption keys, or raw provider tokens in admin responses.
   - Never display raw internal UUIDs as user-facing labels (use public references like `MP-YYMMDD-XXXX`, `SW-...`, store names, and masked emails/phones).
   - Return uniform `403` responses for missing vs. unauthorized sensitive records to prevent UUID probing (`R03-S08`).
   - Set `robots: { index: false, follow: false }` (`privateMetadata`), `dynamic = 'force-dynamic'`, `Cache-Control: no-store, private`, and add `/admin` to `Frontend/app/robots.ts` `disallow`.
   - Private evidence/photo downloads must keep `Content-Security-Policy: default-src 'none'; sandbox`, `Content-Disposition: attachment`, and `X-Content-Type-Options: nosniff`.

> [!WARNING]
> **Pre-Production Infrastructure Security Gaps to Close**
> 1. **Global CSP Missing:** `Frontend/next.config.mjs` currently sets `Referrer-Policy`, `X-Content-Type-Options`, and `X-Frame-Options: DENY`, but has no global `Content-Security-Policy` yet.
> 2. **Missing Lab ECS Secrets:** `martsplaza-infra/environments/lab/secrets.tf` does not yet wire `SUPPORT_MFA_ENCRYPTION_KEYS` or `WEB_PUSH_*` secrets.
> 3. **Missing Health Probes:** Backend has no dedicated `/healthz` or `/readyz` endpoint checking DB/Redis/RabbitMQ (all stacks currently probe `GET /openapi.json`).
> 4. **Open Governance Decision (`DEC-07`):** Production operational owners, Alertmanager paging receivers (currently dev capture sink only), SLOs, and independent security assessment of the privileged surface remain open.

---

## 3. RBAC Model: Roles, Permissions & Migration Plan

### 3.1 Current Limitation (Database CHECK Constraint)
In `Backend/api/modules/support/access.py` and Alembic migration `e04a20261104a_support_access.py`, `support_staff_grants.permissions` is strictly constrained at the PostgreSQL level to `1..5` values exclusively from:
- `cases.read`
- `cases.decide`
- `cases.review`
- `reviews.moderate`
- `finance.reconcile`

Expanding MartsPlaza into a full Admin Portal requires **one clean Alembic migration** updating the `support_staff_grants` permission CHECK constraint (or moving permission validation to a dedicated `admin_permissions` lookup table / expanded CHECK list) while remaining 100% backward-compatible with existing `StaffGrant` rows.

### 3.2 Expanded Granular Permission Vocabulary

| Domain | Permission Key | Status | Scope / Capabilities |
| :--- | :--- | :--- | :--- |
| **Disputes (Support)** | `cases.read` | **Exists** | Read assigned dispute cases, decrypted discussion, and evidence photos |
| | `cases.decide` | **Exists** | Record per-item dispute decisions & return-resolution revisions |
| | `cases.review` | **Exists** | Accept or reject 48h participant review/appeal requests |
| | `cases.triage` | **New** | View global/unassigned dispute queue, SLA breaches, and assign/unassign cases |
| **Reviews & Trust** | `reviews.moderate` | **Exists** | Moderate assigned reported reviews/comments (`hide`/`restore`/`no_action`) & view hidden photos |
| | `reviews.triage` | **New** | Sync/view global review reports, assign moderation work, look up unreported reviews |
| **Finance & Payluk** | `finance.reconcile` | **Exists** | Non-financial review on assigned `FinanceCase` items (acknowledge/evidence/hold) |
| | `finance.read` | **New** | View global ledger trial balance, payouts, refunds, wallets, store credits, Payluk tables |
| | `finance.operate` | **New** | Assign `FinanceCase` work, resolve `FinanceCase` holds (`resolve` with verified provider evidence), trigger Payluk capture reverification (max 3), run `RefundReview` (`resume_lookup`/`confirm_paid`/`close_unpaid`), trigger `ReleaseIntent`/`PayoutRequest` `resume_lookup` recovery |
| **Staff & RBAC** | `staff.read` | **New** | View staff directory, grant states, permissions, and active assignments |
| | `staff.manage` | **New** | Invite/reinvite staff, update permissions, reset MFA, revoke access (requires fresh MFA; cannot self-escalate or self-revoke last super admin) |
| **Users** | `users.read` | **New** | Search users, view profile/auth/session/order/dispute summary (masked PII) |
| | `users.manage` | **New** | Suspend/reactivate users (`is_active`), force-revoke sessions, execute audited support phone updates |
| **Stores & Growth** | `stores.read` | **New** | View all stores, status, verification state, bank setup status, promotions, launch benefits |
| | `stores.manage` | **New** | Suspend/unsuspend stores (`SUSPENDED`), force-pause `accepting_orders`, disable promotions, manage `verification_state` |
| | `benefits.manage` | **New** | Import merchant waitlist entries, resolve checkout-blocking `eligibility_requires_review` / `activation_history_requires_review` |
| **Catalog & Logistics** | `catalog.read` | **New** | Search all products/variants/stock movements/reservations across stores |
| | `catalog.manage` | **New** | Category tree CRUD, compliance product archival, `MediaAsset` revocation, unstick leaked `StockReservation`s |
| | `orders.read` | **New** | Global Order 360° read across orders, fulfilments, shipments, and tracking |
| | `shipping.operate` | **New** | Inspect Shipbubble failures/unmatched webhooks, trigger booking refresh/cancellation, record return `delivery_verified` |
| **AI & Platform Ops** | `pricepal.operate` | **New** | View Gemini AI budget/invocations/turns; create/revoke `CatalogEquivalenceReview` entries |
| | `ops.read` | **New** | View read-only feature flags, Elasticsearch lag, outbox dead-letters, notification failure stats |
| | `ops.recover` | **New** | Replay dead-letter `OutboxEvent`s (`WorkReplayAudit`), recover failed/uncertain notifications (`RecoveryAudit`), trigger ES reindex |
| | `announcements.send` | **New** | Send verified platform-wide or targeted system notifications |
| **Analytics & Audit** | `analytics.read` | **New** | Access platform-wide executive KPIs and operational reports |
| | `audit.read` | **New** | Search, filter, and export unified immutable audit logs |

### 3.3 Recommended Role Templates (UI Presets)
Permissions remain stored as granular arrays in `StaffGrant.permissions`, while the Admin UI offers role templates when inviting or editing staff:

| Role Template | Included Permissions | Primary Responsibility |
| :--- | :--- | :--- |
| **Super Admin** | All permissions (except optional self-exclusion from adjudicating own cases) | Full governance, staff lifecycle, emergency overrides |
| **Operations Lead** | `analytics.read`, `cases.triage`, `reviews.triage`, `users.read/manage`, `stores.read/manage`, `orders.read`, `shipping.operate`, `catalog.read/manage`, `benefits.manage`, `audit.read` | Daily marketplace operations, escalations, store/user governance, queue assignment |
| **Support Adjudicator** | `cases.read`, `cases.decide`, `cases.review`, `orders.read` (scoped) | Resolving assigned buyer/seller disputes and appeals |
| **Trust & Safety Moderator** | `reviews.moderate`, `reviews.triage`, `catalog.read/manage`, `users.read`, `stores.read` | Review abuse moderation, prohibited product/media takedowns |
| **Finance & Reconciliation** | `finance.reconcile`, `finance.read`, `finance.operate`, `orders.read`, `stores.read`, `benefits.manage`, `analytics.read`, `audit.read` | Payluk verification, ledger health, payout/refund/wallet exceptions |
| **Platform / SRE Ops** | `ops.read`, `ops.recover`, `pricepal.operate`, `shipping.operate`, `audit.read`, `analytics.read` | Outbox replays, notification recovery, ES reindexing, AI budget & equivalence |
| **Read-Only Auditor** | `*.read`, `analytics.read`, `audit.read` | Compliance, finance/security audit, zero write permissions |

---

## 4. Complete Functional Blueprint (12 Admin Modules)

---

### Module 1: Executive Overview Dashboard (`/admin`)
- **Permissions:** `analytics.read` (degrades gracefully per widget based on granted permissions).
- **Purpose:** Single-screen operational pulse answering *"Is MartsPlaza healthy, what needs human action right now, and how is commerce performing?"*
- **Key Widgets & Metrics:**
  1. **KPI Strip (4-card grid matching `MerchantDashboard` pattern, featured dark-olive primary card):**
     - Gross Paid Merchandise (GMV) & Order Count (24h / 7d / 30d / All-time, NGN minor units formatted strictly in ₦).
     - Platform Commission Accrued (`commission_pending` + `CommissionCollection`) & Active Launch Waivers (`waitlist-30days-first-open-v1`).
     - Funds Currently Held / Disputed (`seller_held` + `seller_disputed` + `provider_clearing` from 10-account ledger).
     - Active Stores (`ACTIVE` vs `INACTIVE` vs `SUSPENDED`) & Active Verified Users (`BUYER` vs `MERCHANT`).
  2. **Urgent Action Queues (Live Counts with Direct Links):**
     - Unassigned Escalated Disputes & 48h SLA-Overdue Disputes.
     - Open `PaymentRecovery` (`refund_required` / `manual_review`) & `FinanceCase` items.
     - Rows in `review` / `dead` / `unknown` across Payluk (`PaylukVerification`, `PaylukCaptureCheckpoint`, `PaylukSellerBank`) and Buyer Wallet / Seller `RefundFunding`.
     - Overdue Order Fulfilments (`action_due_at < now`) & Stuck Shipbubble Bookings.
     - Unassigned Reported Reviews (`ReviewReport`) & Checkout-Blocked Merchants (`eligibility_requires_review`).
  3. **System & AI Health Strip:**
     - Dead-letter `OutboxEvent` count, Elasticsearch indexing lag (`indexed_revision < requested_revision`), Failed/Uncertain Notifications, and PricePal Gemini daily micro-USD budget utilization (`%` of `PRICEPAL_MODEL_DAILY_BUDGET_MICROUSD`) + circuit-breaker state.
- **Backend Status:** **New** — needs aggregated read-only `GET /api/v1/admin/analytics/overview` and `GET /api/v1/admin/analytics/attention`.

---

### Module 2: Staff, RBAC & Queue Orchestration (`/admin/staff`)
- **Permissions:** `staff.read`, `staff.manage`, `cases.triage`, `reviews.triage`, `finance.operate`.
- **What Already Exists:**
  - Backend DB models: `StaffGrant`, `StaffElevation`, `StaffAssignment`, `StaffWork`, `StaffCommand`, `StaffAudit`.
  - Backend HTTP: Self-service `GET /api/v1/support/access`, `POST /api/v1/support/mfa/{enroll,verify}`.
  - CLI-only today (`scripts/support_staff.py`): `invite`, `reinvite`, `permissions`, `revoke`, `reset-mfa`, `cases`, `assign`, `unassign`, `sync`, `queue`, `assign-work`, `unassign-work`, `audit`.
- **What Must Be Built:**
  - **Staff Directory & Lifecycle UI:** Search existing verified `User` by email → Invite to `StaffGrant` with role template / granular permission checkboxes → View MFA enrollment state (`invited` / `active` / `revoked`, locked status, `grant.version`) → Edit Permissions → Reset MFA (invalidates current `StaffElevation` & forces re-enrollment) → Reinvite or Revoke (immediately terminates active sessions/elevations).
  - **Guardrails:** Require fresh MFA (`<= 5 min`), forbid self-escalation, forbid revoking the last active `staff.manage` admin, log every action to `StaffAudit` with `operator_ref = admin.user_id`.
  - **Unified Triage & Assignment Board:**
    - Sync `StaffWork` (`work.sync()`) to pull newly reported reviews and newly opened `FinanceCase`s.
    - View unassigned vs. assigned queues across Disputes (`DisputeCase`), Review Moderation (`StaffWork.review_id`), and Finance Reviews (`StaffWork.finance_id`).
    - Assign / reassign / unassign staff with automatic server-side conflict-of-interest filtering (hide or reject staff who own the store or placed the order).

---

### Module 3: Users & Account Support (`/admin/users`)
- **Permissions:** `users.read`, `users.manage`.
- **Backing Models:** `User` (`users`), `BrowserSession` (`browser_sessions`), `RefreshCredential`, `SecurityAction`, `Store`, `PaylukCustomerBinding`, `DiscoveryPreferences`.
- **What Already Exists:**
  - PostgreSQL trigger `users_revoke_browser_sessions` automatically revokes all active `BrowserSession`s the instant `is_active = False`, `email_verified = False`, or `deleted_at` is set.
  - **Zero** active HTTP admin endpoints (legacy `/api/v1/admin/users/*` is unmounted).
- **What Must Be Built:**
  - **User Directory:** Filter by role (`BUYER`, `MERCHANT`, `UNSET`), `is_active`, `email_verified`, `auth_provider` (`email_password`, `google`), `deleted_at`, `has_store`, `is_staff`, signup date; search by name, email, or phone.
  - **User 360° Detail View:**
    - Identity summary, auth provider, verification status, active `BrowserSession` list (device/last-active/expiry), owned store link, Payluk customer binding state (`claimed` | `verified` | `review`), order count/GMV, dispute count, buyer wallet summary.
  - **Account Actions (All Audited with Mandatory Reason):**
    - **Suspend / Reactivate User:** Toggles `User.is_active` (DB trigger auto-revokes sessions); store mandatory reason & actor in an immutable `UserAdminAudit` / `StaffAudit` record.
    - **Force Sign-Out All Sessions:** Revokes all active `BrowserSession` rows for the user without suspending the account.
    - **Support Phone Number Update (Closes Existing Gap):** `payluk_checkout_http.py:107` explicitly instructs users *"Update your existing phone through account support"*, yet no endpoint exists. Build an audited, MFA-gated endpoint (`POST /api/v1/admin/users/{user_id}/phone`) that validates Nigerian phone format, records reason/verification note, and checks Payluk binding implications.
  - **Explicit Non-Feature:** **No user impersonation / "Login As User"** (explicitly prohibited by `docs/security/browser-auth-v0.3.0.md`).

---

### Module 4: Stores, Merchants, Verification & Launch Benefits (`/admin/stores`)
- **Permissions:** `stores.read`, `stores.manage`, `benefits.manage`.
- **Backing Models:** `Store` (`stores`), `FulfilmentSettings`, `ReturnPolicyVersion`, `ShippingStoreSettings`, `PromotionSettings`, `WaitlistEntry` (`commerce_waitlist_entries`), `MerchantActivation` (`commerce_merchant_activations`), `PaylukSellerBank`, `EligibilityAttestation`.
- **What Already Exists:**
  - `StoreStatus` enum (`ACTIVE`, `INACTIVE`, `SUSPENDED`); setting `SUSPENDED` already blocks merchant writes, fulfilment, catalog updates, search results, SEO, and public storefront access.
  - `Store.verification_state` column (`default="unverified"`); launch policy (`merchant-verification-launch-policy.md`) intentionally uses Payluk bank-only resolution (`payluk_bank_resolution_v1`, `bank_verified=true`, `kyc_verified=false`) with full business/CAC KYC deferred post-launch.
  - CLI-only waitlist import (`scripts/import_merchant_waitlist.py`).
- **What Must Be Built:**
  - **Store Directory:** Search/filter by `store_name`, owner email, `store_status` (`ACTIVE`/`INACTIVE`/`SUSPENDED`), `verification_state`, `accepting_orders`, `merchant_presence` (`available`/`away`), `discovery_state`, Payluk bank state (`resolving`/`resolved`/`confirmed`/`review`), launch benefit status, open dispute count, and soft-deleted stores.
  - **Store 360° Detail View:**
    - Store profile, logo, business hours, location/coords, active catalog summary, order/dispute/return metrics, ledger balances (`seller_held`, `seller_disputed`, `seller_available`, `seller_processing`), Payluk bank confirmation status & audit history (masked—never raw account number), fulfilment & return policies, active promotion, and launch waiver status.
  - **Governance Actions (Audited + Mandatory Reason):**
    - **Suspend / Unsuspend Store:** Transitions `Store.store_status` to/from `SUSPENDED`, automatically enqueueing Elasticsearch de-indexing/re-indexing for all store products.
    - **Force Pause Orders:** Toggles `accepting_orders = False` during investigation without hiding the storefront.
    - **Disable Abusive Promotion:** Turns off `PromotionSettings.config.enabled` with reason.
    - **Store Verification State Workflow (Post-Launch Ready):** Controlled transition of `Store.verification_state` (`unverified` → `pending_review` → `verified` | `rejected` | `revoked`) once business/CAC verification policy is activated; at launch, clearly displays *"Launch Policy: Bank-only verification via Payluk (`payluk_bank_resolution_v1`)"*.
  - **Launch Waitlist & Commission Waiver Manager (`/admin/stores/waitlist`):**
    - **Critical Checkout Unblocker:** Merchants whose `MerchantActivation` evaluates to `eligibility_requires_review` or `activation_history_requires_review` are **blocked from checkout** (`payments.py:101-107`). Admin needs a dedicated review queue to inspect these merchants and resolve/approve or reject their eligibility cleanly.
    - **Waitlist Import & Lookup:** Upload JSON/CSV or add individual waitlist entries (hashed as SHA-256 `email_digest` with `source_ref` and `joined_at`) via HTTP instead of `scripts/import_merchant_waitlist.py`.

---

### Module 5: Catalog, Categories, Inventory & Media Moderation (`/admin/catalog`)
- **Permissions:** `catalog.read`, `catalog.manage`.
- **Backing Models:** `Category` (`categories`), `CatalogProduct` (`catalog_products`), `CatalogVariant` (`catalog_variants`), `CatalogUnit` (`catalog_units`), `StockMovement` (`catalog_stock_movements`), `StockReservation` (`commerce_stock_reservations`), `StockReservationEvent`, `StockAllocation`, `MediaAsset` (`catalog_media_assets`), `ProductPhoto` (`catalog_product_photos`).
- **What Already Exists:** Public/merchant catalog CRUD; read-only `GET /api/v1/category/`. Legacy `Category` write routes are unmounted.
- **What Must Be Built:**
  - **Category Taxonomy Manager (`/admin/catalog/categories`):**
    - Full hierarchical CRUD (`name`, `slug`, `description`, `image_url`, `parent_id`).
    - *Architecture Note:* Modern `CatalogProduct.category` is currently a free-text `String(100)` with no FK to `categories.id`. Admin Category UI should surface distinct free-text categories currently in use and support normalizing/mapping them to canonical `Category` records.
  - **Global Catalog Moderation (`/admin/catalog/products`):**
    - Search/filter across all stores by `state` (`draft` | `published` | `archived`), `store_id`, `category`, `negotiable`, `quantity_kind` (`count` | `measure`), asking price, or out-of-stock/low-stock.
    - **Compliance Takedown (`Archive Product`):** Force-transitions `CatalogProduct.state = 'archived'` with mandatory policy reason, triggering search tombstone projection and notifying the merchant.
    - Note: Keep `private_minimum_minor` masked by default; reveal only on audited click for dispute/fraud investigation.
  - **Inventory & Stuck Stock Reservation Inspector (`/admin/catalog/reservations`):**
    - View immutable `StockMovement` logs (`restock`, `external_sale`, `damage`, `correction`) and `StockAllocation`s for any variant.
    - Filter active/expired `StockReservation`s (`active` | `released` | `expired` | `consumed`); manually release leaked holds (`POST /api/v1/admin/inventory/reservations/{id}/release`) or trigger reservation sweep.
  - **Media Moderation (`/admin/catalog/media`):**
    - Inspect store logos and `ProductPhoto`s (`MediaAsset.state`: `public` | `revoked`) and **Revoke** policy-violating images (blocks `/api/v1/media/public/{uuid}/*` serving immediately).

---

### Module 6: Orders 360°, Fulfilment & Shipbubble Logistics (`/admin/orders`, `/admin/shipping`)
- **Permissions:** `orders.read`, `shipping.operate`.
- **Backing Models:** `CheckoutOrder` (`commerce_checkout_orders`), `CheckoutReview`, `CheckoutFinancialTerms`, `OrderAgreement`, `StockAllocation`, `OrderFulfilment` (`commerce_order_fulfilments`), `FulfilmentItem`, `FulfilmentEvent`, `FulfilmentControl`, `LifecycleEvent`, `PackingScope`, `ReceiptConfirmation`, `ReleaseReview`, `ReceiptReminder`, `ShippingBooking`, `ShippingOperation`, `ShippingBookingRead`, `ShippingTrackingCursor`, `ShippingWebhookIntake`, `ShippingCancellation`, `ShippingBudget`.

#### Order State Machine Reference (`CheckoutOrder.status`)
```mermaid
stateDiagram-v2
    [*] --> unpaid: Checkout submitted
    unpaid --> cancelled: Buyer cancels
    unpaid --> expired: TTL elapsed
    unpaid --> payment_pending: Payluk attempt created
    payment_pending --> unpaid: Attempt failed / expired
    payment_pending --> paid: Verified capture + stock allocated
    payment_pending --> refund_required: Captured but stock/deadline shortfall
    refund_required --> refunded: Provider confirms recovery refund
    paid --> [*]: Fulfilment -> Receipt/Dispute -> Completion
```

- **What Must Be Built:**
  - **Global Order Directory (`/admin/orders`):**
    - Search by public `reference` (`MP-YYMMDD-XXXX`), buyer email/name, store name; filter by `status` (`unpaid`, `cancelled`, `expired`, `payment_pending`, `paid`, `refund_required`, `refunded`), fulfilment method (`pickup` | `delivery`), fulfilment state (`preparing` | `packed` | `dispatched`), overdue SLA (`action_due_at < now`), has open dispute, or has payment recovery.
  - **Order 360° Inspector (`/admin/orders/{orderId}`):**
    - Tabbed single-pane timeline combining:
      1. **Commercial Snapshot & Financial Terms:** Line items, quantities, discounts/promotions, store credit applied (`StoreCreditUse`), delivery fee, commission terms, linked `NegotiationAgreement`.
      2. **Payments & Ledger:** All `PaymentAttempt`s, `PaymentReceipt`s, `PaymentRecovery`, `PaylukOrderBinding` / `PaylukCaptureCheckpoint` / `PaylukSettlementPoll`, and exact `LedgerJournal` / `LedgerEntry` postings.
      3. **Fulfilment & Handover:** `OrderFulfilment` state, `PackingScope` revisions, `LifecycleEvent`s (`ready`, `notice`, `extension_*`, `cancel_requested`, `code_issued`, `handover_verified`), handover OTP lockout state (`FulfilmentControl.verify_locked_until`), `ReceiptConfirmation`, and `ReleaseReview` blockers.
      4. **Shipping / Shipbubble:** Linked `ShippingBooking`, tracking updates, waybill access, and `ShippingCancellation` status.
      5. **After-Sales:** `RequestCancellation`, `RetentionProposal`, `DisputeCase`s, `ReturnEvent`s, `RefundOperation`s, `WalletRefund`s, and `AfterSaleSettlement`.
  - **Fulfilment SLA & Overdue Queue (`/admin/orders/fulfilment`):**
    - Highlights paid orders past `action_due_at`, stalled `ReleaseReview` rows (displaying `blockers` JSONB), and locked buyer/merchant pickup handover codes.
  - **Shipbubble Operations Console (`/admin/shipping`):**
    - Exception queues for `ShippingBooking` (`review` | `unknown` | `rejected`), `ShippingOperation` (`review` | `unknown`), `ShippingCancellation` (`review` | `unknown`), **unmatched `ShippingWebhookIntake`**, and high-failure `ShippingTrackingCursor` rows.
    - Actions: Trigger manual courier refresh (`POST /api/v1/admin/shipping/bookings/{id}/refresh`), inspect rate-limit `ShippingBudget` and allowed cities/states (`SHIPPING_ALLOWED_CITIES`, `SHIPPING_ALLOWED_STATES`), and download private waybill PDFs for support troubleshooting.

---

### Module 7: Disputes, Returns & After-Sales Adjudication (`/admin/disputes`)
- **Permissions:** `cases.triage` (global queue & assignment), `cases.read`, `cases.decide`, `cases.review`, `shipping.operate` (return delivery verification).
- **Backing Models:** `DisputeCase`, `DisputeItem`, `DisputeEntry`, `DisputeEvidence`, `ResolutionProposal`, `ResolutionAcceptance`, `DisputeHumanEvent`, `ReturnEvent`, `ReturnCompletion`, `RequestCancellation`, `RetentionProposal`, `RetentionAcceptance`, `StaffAssignment`, `StaffCommand`.
- **What Already Exists (Reuse Immediately):**
  - Full E-04 assigned dispute workflow on `/api/v1/support/cases/*` and `Frontend/components/support/{SupportWorkspace,CaseActions}.tsx`:
    - Assigned queue search/pagination, case detail + decrypted discussion messages + private evidence downloads (`/evidence/{id}`), recording per-item decisions (`refund_without_return`, `return_for_refund`, `keep_without_refund`) + revised `return_resolution` (`accept_received_return`, `waive_return`, `replace_arrangements`) + 48h appeal reviews (`review_accepted`, `review_rejected`), all with `expected_version` pinning and `client_id` idempotency.
- **What Must Be Built:**
  - **Global Dispute Triage & SLA Dashboard (`/admin/disputes/triage`):**
    - View **all** disputes (unassigned, assigned, `support_requested`, `auto_escalated`, `financial_review_required = True`, approaching/past 48h `escalation_due_at`, open 48h appeal windows, and `seller_problem` return escalations).
    - One-click **Assign / Reassign Staff** (enforcing `cases.read`/`cases.decide` permissions and conflict-of-interest checks).
  - **Return Delivery Verification Action:**
    - When a buyer returns an item via courier and tracking confirms delivery, expose an audited admin action to record `ReturnEvent(kind="delivery_verified")` (starting the seller's 3-day inspection window).
  - **Cancellations & Retention Monitor:**
    - Read-only view of paid cancellations (`cancel_now` vs 24h `wait_for_seller`) and seller `RetentionProposal` deals.
  - **General Support Ticketing (Post-MVP / Phase 3):**
    - Currently `/seller/help` is a static placeholder (*"Platform support requests are not available yet"*), and no general helpdesk model exists. Adding a lightweight `SupportTicket` module later will plug directly into this Admin section.

---

### Module 8: Finance, Ledger, Payluk Escrow, Payouts, Refunds & Wallets (`/admin/finance`)
- **Permissions:** `finance.read`, `finance.reconcile`, `finance.operate`.
- **Backing Models:**
  - **Ledger (10 Accounts):** `LedgerJournal`, `LedgerItem`, `LedgerEntry`, `LedgerReconciliation` across `provider_clearing`, `provider_unallocated`, `seller_held`, `seller_disputed`, `seller_available`, `seller_processing`, `commission_pending`, `fulfilment_pending`, `provider_fees_payable`, `taxes_payable`.
  - **Payluk (14+ Tables):** `PaylukCustomerBinding`, `PaylukWebhookIntake`, `PaylukVerification`, `PaylukAPIBudget`, `PaylukOrderBinding`, `PaylukOrderCheckout`, `PaylukEscrowDispatch`, `PaylukSessionDispatch`, `PaylukCaptureCheckpoint`, `PaylukCaptureRead`, `PaylukCaptureApplication`, `PaylukReverificationAudit`, `PaylukSettlementPoll`, `PaylukBankDirectory`, `PaylukSellerBank`, `PaylukSellerBankAudit`, `PaylukPayoutQuote`, `PaylukCommissionObservation`, `PaylukCommissionPoll`.
  - **Escrow Release, Payouts & Reconciliation:** `PaymentRecovery`, `ReleaseIntent`, `ItemRelease`, `PayoutRequest`, `PayoutAllocation`, `PayoutReceipt`, `PayoutConflict`, `PayoutDispatch`, `PayoutStatementAudit`, `CommissionCollection`, `FinanceCase`, `FinanceCaseEvent`.
  - **Refunds, Buyer Wallet & Store Credit:** `RefundOperation`, `RefundReceipt`, `RefundReview`, `RefundPreparation`, `RefundSupplement`, `RefundBank`, `WalletRefund`, `WalletCredit`, `WalletBank`, `WalletWithdrawal`, `WalletObservation`, `RefundFunding`, `FundingObservation`, `StoreCredit`, `StoreCreditUse`, `StoreCreditEvent`.
- **What Already Exists (Reuse Immediately):**
  - Assigned `FinanceCase` non-financial review UI & API (`GET/POST /api/v1/support/work/{id}/reconciliation`, `Frontend/components/support/WorkPanel.tsx`) supporting `acknowledge`, `request_evidence`, `record_evidence`, `keep_held` (`money_moved: false`).
  - CLI scripts: `reverify_payluk_capture.py`, `reconcile_payluk_commission.py`, `backfill_payluk_settlements.py`, `check_payluk_staging.py`.
- **What Must Be Built (Sub-Views Inside `/admin/finance`):**
  1. **Platform Ledger & Trial Balance (`/admin/finance/ledger`):**
     - Live balances across all 10 `ACCOUNTS`, double-entry conservation invariant check, searchable `LedgerJournal` explorer, `CommissionCollection` summary, and `LedgerReconciliation` / `PayoutStatementAudit` viewer.
  2. **Financial Review & Recovery Queue (`/admin/finance/cases`):**
     - Global view + staff assignment for all `FinanceCase` items (`target_kind`: `release` | `payout` | `settlement`; `state`: `open` | `under_review` | `awaiting_provider` | `held` | `resolved`), linked directly into the existing `WorkPanel` review actions.
     - **Audited Hold Resolution (`resolve`):** Requires an Alembic migration updating PostgreSQL trigger `guard_finance_case()` so `financial_hold` may transition `True → False` **only** when `state` becomes `'resolved'` alongside an audited `FinanceCaseEvent(action='resolve', evidence_id=..., actor_id=...)` from a fresh-MFA `finance.operate` admin (preserving conflict-of-interest checks).
     - Global queue of open `PaymentRecovery` rows (`refund_required`, `manual_review` — showing exact reason: `charge_conflict`, `amount_or_currency_mismatch`, `unexpected_refund`, `duplicate_charge`, `funding_outside_deadline`, `stock_or_commercial_shortfall`, `payment_result_overdue`, `binding_profile_changed`).
  3. **Payluk Operations & Review Console (`/admin/finance/payluk`):**
     - Unified exception dashboard surfacing any row in `review`, `dead`, `unknown`, or `recovery` across `PaylukWebhookIntake`, `PaylukVerification`, `PaylukCaptureCheckpoint`, `PaylukCaptureApplication`, `PaylukSettlementPoll`, `PaylukCommissionObservation`, `PaylukSellerBank`, and `PaylukCustomerBinding`.
     - **Audited Capture Reverification Action:** Exposes `api/infrastructure/payluk_review.py` over MFA-gated HTTP (capped at `PAYLUK_REVIEW_MAX_REVERIFICATIONS=3`, writes `PaylukReverificationAudit`).
     - Live `PaylukAPIBudget` spacing monitor and read-only view of all 13 `PAYLUK_*` feature flags.
  4. **Payouts & Escrow Releases (`/admin/finance/payouts`):**
     - Monitor `ReleaseIntent` (`prepared` → `submitting` → `waiting_provider` → `approved`/`needs_review`/`failed`), `PayoutRequest` (`requested` → `submitting` → `pending` → `succeeded`/`failed`/`reversed`), `PayoutDispatch` phases, and `PayoutConflict` alerts.
     - **Audited Release & Payout Recovery (`resume_lookup`):** Allow `finance.operate` admins (fresh MFA) to trigger `resume_lookup` on `needs_review` / `lookup_budget_exhausted` `ReleaseIntent`s and `unknown` / `needs_review` `PayoutRequest`s, re-querying Payluk authoritatively without fabricating bank finality.
     - Monitor merchant bank setups in `PaylukSellerBank.state == 'review'` (without ever exposing raw account numbers).
  5. **Refunds, Buyer Wallets, Seller Funding & Store Credit (`/admin/finance/refunds`):**
     - **`RefundOperation` & `RefundReview` Console:** Filter operations in `needs_review`, `failed`, `unknown`, `awaiting_confirmation`; execute audited `RefundReview` actions (`resume_lookup`, `confirm_paid`, `close_unpaid` with verified provider evidence).
     - **Buyer Wallet Exceptions:** Inspect `WalletRefund` (`partial` | `review` | `unknown`), `WalletWithdrawal` (`review` | `failed` | `reversed` | `unknown`), `WalletBank` (`review`), and `WalletObservation` timelines.
     - **Seller Refund Funding Obligations:** Track `RefundFunding` (`original_fee` | `post_release`), flagging overdue or `reconciliation_required_at IS NOT NULL` rows.
     - **Same-Store Credit Debt Ledger:** Track outstanding `StoreCredit` (`same-seller-refund-debt-v1`) per store—essential for handling store-closure or ownership-change redemption reviews documented in `/refund-policy`.

---

### Module 9: Reviews & Trust/Safety Moderation (`/admin/moderation`)
- **Permissions:** `reviews.triage`, `reviews.moderate`.
- **Backing Models:** `Review` (`purchase_reviews`), `ReviewComment` (`purchase_review_comments`), `ReviewReport` (`purchase_review_reports`), `ReviewModeration` (`purchase_review_moderation`), `ReviewPhoto` (`purchase_review_photos`, stored in private `MEDIA_REVIEW_PRIVATE_BUCKET`), `StaffWork`.
- **What Already Exists (Reuse Immediately):**
  - Assigned moderation queue, private review photo viewer, and immutable moderation actions (`hide` | `restore` | `no_action` on permitted grounds: `personal_information`, `spam`, `threats`, `abuse`, `no_violation`) via `/api/v1/support/work/*` and `WorkPanel.tsx`.
- **What Must Be Built:**
  - **Global Reports Queue & Assignment:** Trigger `work.sync()`, list all `ReviewReport` counts/reasons (`personal_information`, `abuse`, `spam`, `other`), assign/reassign moderators.
  - **Proactive Review Lookup:** Search verified reviews by store, product, or order reference to moderate unreported reviews flagged through legal or external complaints (preserving the immutable original review invariant).

---

### Module 10: Marts (PricePal AI) Operations & Equivalence Reviews (`/admin/marts`)
- **Permissions:** `pricepal.operate`, `analytics.read`.
- **Backing Models:** `CatalogEquivalenceReview` (`catalog_equivalence_reviews`), `Invocation` (`pricepal_model_invocations`), `Turn` (`pricepal_conversation_turns`), `DecisionRecord` (`pricepal_decisions`), `NegotiationSession`, `PolicyVersion`, `Offer`, `Agreement`.
- **What Already Exists:** CLI usage reporter (`scripts/pricepal_usage.py`), merchant-scoped single decision audit (`GET /api/v1/conversations/negotiations/{id}/decisions/{did}/audit`), and database table `catalog_equivalence_reviews` explicitly designed for operator review.
- **What Must Be Built:**
  - **Catalog Equivalence Review Manager (`/admin/marts/equivalence`):**
    - Create, inspect, filter (active / expiring soon / expired / revoked), and revoke `CatalogEquivalenceReview` records (`variant_id`, `unit_id`, `canonical_key`, `condition_key`, `delivery_basis_key`, `facts_hash`, `operator_ref`, `evidence_ref`, `expires_at`) that govern Marts price-comparison accuracy.
  - **Gemini AI Budget, Token & Circuit-Breaker Dashboard (`/admin/marts/usage`):**
    - Daily spend in micro-USD vs `PRICEPAL_MODEL_DAILY_BUDGET_MICROUSD` (default `1,000,000`), call count vs `PRICEPAL_MODEL_DAILY_CALLS`, `input_tokens` / `output_tokens` / `thinking_tokens`, circuit-breaker `unavailable` spikes (`FAILURE_LIMIT=5`), and stuck `Turn(state='queued')` monitor.
  - **Audited Negotiation Decision Inspector:**
    - Read-only inspection of `NegotiationSession`, `DecisionRecord`, `Offer`, and `Agreement` for dispute/abuse investigation (keeping encrypted `ConversationMessage` contents inaccessible by default unless a strict break-glass audited flow is explicitly approved).

---

### Module 11: System Operations, Outbox, Notifications, Search & Config (`/admin/ops`)
- **Permissions:** `ops.read`, `ops.recover`, `announcements.send`.
- **Backing Models & CLIs:** `OutboxEvent`, `PersistedDeadline`, `WorkReplayAudit` (`api/infrastructure/jobs/admin.py`); `EmailDelivery`, `PushDelivery`, `RecoveryAudit` (`api/modules/notifications/operations.py`); `SearchState`, `SearchGeneration` (`api/modules/search/*`); Prometheus/Grafana/Loki/Tempo (`ops/observability/*`).
- **What Must Be Built:**
  - **Durable Outbox & Dead-Letter Console (`/admin/ops/outbox`):**
    - Filter `OutboxEvent` by lane (`critical`, `dialogue`, `notifications`, `search`) and status (`pending`, `dead`); inspect `PersistedDeadline` backlog.
    - **Audited Replay Action:** Replays a quarantined dead-letter event (`reason_code` required, dry-run preview first, writes `WorkReplayAudit`).
  - **Notification Delivery Recovery (`/admin/ops/notifications`):**
    - Summary & list of `EmailDelivery` and `PushDelivery` failures/uncertain outcomes; execute audited recovery (`retry_failed` or `suppress_uncertain`, writes `RecoveryAudit`).
  - **Platform Announcements / Broadcasts (`/admin/ops/announcements`):**
    - Safe, audited admin publishing endpoint to send in-app system announcements to all users, all merchants, or targeted store owners (replacing the deliberately blocked `POST /api/v1/notifications/send` which returns 403 for ordinary users).
  - **Elasticsearch Search Health & Reindex (`/admin/ops/search`):**
    - Display active `SearchGeneration` (`martsplaza-products-v1-g<hex>`), indexing lag count (`indexed_revision < requested_revision`), rows with `last_error` / high `attempts`, and audited actions to re-queue a store/product or initiate a blue-green generation rebuild.
  - **Read-Only Runtime Configuration & Observability Links (`/admin/ops/config`):**
    - Safe read-only matrix of active feature flags (`PAYLUK_*`, `SHIPPING_*`, `PRICEPAL_*`, `WEB_PUSH_*`, `DISPUTE_*`, `COMMERCE_RETENTION_*`) — **strictly boolean/non-secret metadata only**.
    - Status links to Grafana dashboards (`foundation`, `outbox lanes`, `finance`, `notifications`, `PricePal`, `Payluk`) and summary of the 31 Prometheus alert rules.

---

### Module 12: Unified Audit & Compliance Log Explorer (`/admin/audit`)
- **Permissions:** `audit.read`.
- **Backing Tables Aggregated:**
  1. `support_staff_audit` (`StaffAudit` — staff invites, MFA events, queue/case/work reads, permission changes, revocations, admin actions)
  2. `support_case_commands` (`StaffCommand` — idempotent dispute decisions/reviews)
  3. `commerce_dispute_human_events` (`DisputeHumanEvent`)
  4. `commerce_finance_case_events` (`FinanceCaseEvent`)
  5. `purchase_review_moderation` (`ReviewModeration`)
  6. `work_replay_audit` (`WorkReplayAudit`)
  7. `notification_recovery_audit` (`RecoveryAudit`)
  8. `payluk_reverification_audit` (`PaylukReverificationAudit`)
  9. `payluk_seller_bank_audit` (`PaylukSellerBankAudit`)
- **Capabilities:** Unified chronological timeline with filters by actor (`user_id`/`operator_ref`), event category, target entity/reference (`MP-...`, `SW-...`, `store_id`), and date range, plus CSV/JSON compliance export (all exports themselves audited).

---

## 5. Backend API Contract Blueprint

### 5.1 Existing Active Endpoints to Reuse Immediately (`/api/v1/support/*`)

| Method | Path | Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/support/access` | `StaffGrant` (non-revoked) | Staff profile, state (`invited`/`active`), `permissions[]`, `mfa_verified` |
| `POST` | `/api/v1/support/mfa/enroll` | `invited` + login `<= 5m` | Generate 160-bit TOTP seed + `otpauth://` URI (5m TTL) |
| `POST` | `/api/v1/support/mfa/verify` | Non-locked `StaffGrant` | Verify 6-digit TOTP code → activate grant & create `StaffElevation` |
| `GET` | `/api/v1/support/cases` | MFA + `cases.read` | Paginated assigned dispute queue (`page`, `q`) |
| `GET` | `/api/v1/support/cases/{case_id}` | MFA + `cases.read` + assigned | Case detail, messages, return flow, `case_version` |
| `POST` | `/api/v1/support/cases/{case_id}/decisions` | MFA + `cases.decide` + assigned | Record per-item dispute decision (`client_id`, `expected_version`) |
| `POST` | `/api/v1/support/cases/{case_id}/reviews/{review_id}` | MFA + `cases.review` + assigned | Accept/reject 48h review request (`client_id`, `expected_version`) |
| `GET` | `/api/v1/support/cases/{case_id}/evidence/{evidence_id}` | MFA + `cases.read` + assigned | Sandboxed binary download of encrypted dispute evidence WebP |
| `GET` | `/api/v1/support/work` | MFA + `reviews.moderate` or `finance.reconcile` | Paginated assigned moderation & finance work queue |
| `GET` | `/api/v1/support/work/{ident}` | MFA + matching perm + assigned | Moderation or `FinanceCase` detail |
| `POST` | `/api/v1/support/work/{ident}/moderation` | MFA + `reviews.moderate` + assigned | `hide` / `restore` / `no_action` (`command_id`, `expected_version`) |
| `POST` | `/api/v1/support/work/{ident}/reconciliation` | MFA + `finance.reconcile` + assigned | `acknowledge` / `request_evidence` / `record_evidence` / `keep_held` |
| `GET` | `/api/v1/support/work/{ident}/photos/{photo_id}` | MFA + `reviews.moderate` + assigned | Sandboxed binary download of private review photo |

*(Also clean up / remove dead legacy `api/v1/app/admin/*` files and default-denied `/api/v1/commerce/support/disputes/*` shims once verified unneeded by tests.)*

### 5.2 New Admin API Endpoints to Build (`/api/v1/admin/*`)

All `/api/v1/admin/*` endpoints must be mounted in a dedicated module `api/modules/admin/` using the shared `support/access.py` MFA + `StaffGrant` dependency, CSRF enforcement, uniform error contracts, `client_id` idempotency + `expected_version` on state changes, and mandatory `StaffAudit` commits.

#### Priority P0 — Core Governance, Triage & Financial Recovery
| Domain | Endpoints | Permission(s) |
| :--- | :--- | :--- |
| **Analytics & Pulse** | `GET /admin/analytics/overview`, `GET /admin/analytics/attention` | `analytics.read` |
| **Staff & RBAC** | `GET /admin/staff`, `POST /admin/staff/invite`, `PATCH /admin/staff/{user_id}/permissions`, `POST /admin/staff/{user_id}/reset-mfa`, `POST /admin/staff/{user_id}/revoke`, `POST /admin/staff/{user_id}/reinvite` | `staff.read`, `staff.manage` (fresh MFA) |
| **Queue Orchestration** | `GET /admin/disputes` (global/unassigned), `POST /admin/disputes/{case_id}/assign`, `DELETE /admin/disputes/{case_id}/assign/{staff_id}`, `POST /admin/work/sync`, `GET /admin/work` (global), `POST /admin/work/{ident}/assign`, `DELETE /admin/work/{ident}/assign` | `cases.triage`, `reviews.triage`, `finance.operate` |
| **Users** | `GET /admin/users`, `GET /admin/users/{user_id}`, `POST /admin/users/{user_id}/suspend`, `POST /admin/users/{user_id}/reactivate`, `POST /admin/users/{user_id}/revoke-sessions`, `POST /admin/users/{user_id}/phone` | `users.read`, `users.manage` (fresh MFA on writes) |
| **Stores** | `GET /admin/stores`, `GET /admin/stores/{store_id}`, `POST /admin/stores/{store_id}/suspend`, `POST /admin/stores/{store_id}/unsuspend`, `PATCH /admin/stores/{store_id}/accepting-orders`, `POST /admin/stores/{store_id}/verification` | `stores.read`, `stores.manage` (fresh MFA on writes) |
| **Orders 360°** | `GET /admin/orders`, `GET /admin/orders/{order_id}`, `GET /admin/fulfilments` | `orders.read` |
| **Finance & Payluk** | `GET /admin/finance/ledger/summary`, `GET /admin/finance/ledger/journals`, `GET /admin/finance/recoveries`, `GET /admin/finance/payluk/exceptions`, `POST /admin/finance/payluk/captures/{id}/reverify`, `GET /admin/finance/payouts`, `POST /admin/finance/payouts/{payout_id}/resume-lookup`, `GET /admin/finance/releases`, `POST /admin/finance/releases/{intent_id}/resume-lookup`, `GET /admin/finance/cases`, `POST /admin/finance/cases/{case_id}/resolve`, `GET /admin/finance/refunds`, `POST /admin/finance/refunds/{op_id}/review`, `GET /admin/finance/wallets/{refunds,withdrawals,funding}`, `GET /admin/finance/store-credits` | `finance.read`, `finance.operate` (fresh MFA on writes) |
| **Audit Logs** | `GET /admin/audit`, `GET /admin/audit/export` | `audit.read` |

#### Priority P1 — Catalog, Logistics, Moderation & Launch Benefits
| Domain | Endpoints | Permission(s) |
| :--- | :--- | :--- |
| **Categories & Catalog** | `GET/POST /admin/categories`, `PATCH/DELETE /admin/categories/{id}`, `GET /admin/catalog/products`, `POST /admin/catalog/products/{id}/archive`, `GET /admin/catalog/variants/{id}/movements`, `GET /admin/inventory/reservations`, `POST /admin/inventory/reservations/{id}/release`, `POST /admin/media/{asset_id}/revoke` | `catalog.read`, `catalog.manage` |
| **Shipping / Shipbubble** | `GET /admin/shipping/{bookings,operations,cancellations,webhooks,cursors}`, `POST /admin/shipping/bookings/{id}/refresh`, `POST /admin/shipping/bookings/{id}/cancel`, `POST /admin/disputes/{case_id}/returns/verify-delivery` | `shipping.operate` |
| **Waitlist & Promos** | `GET/POST /admin/waitlist/entries`, `GET /admin/merchant-benefits`, `POST /admin/merchant-benefits/{merchant_id}/resolve`, `GET /admin/promotions`, `POST /admin/promotions/{store_id}/disable` | `benefits.manage`, `stores.manage` |
| **Proactive Reviews** | `GET /admin/reviews`, `POST /admin/reviews/{review_id}/ensure-work` | `reviews.triage` |

#### Priority P2 — PricePal AI, Infrastructure Ops & Communications
| Domain | Endpoints | Permission(s) |
| :--- | :--- | :--- |
| **PricePal / Marts** | `GET/POST /admin/pricepal/equivalence-reviews`, `POST /admin/pricepal/equivalence-reviews/{id}/revoke`, `GET /admin/pricepal/usage`, `GET /admin/pricepal/turns` | `pricepal.operate` |
| **Outbox, Notifs & Search** | `GET /admin/ops/outbox`, `POST /admin/ops/outbox/{event_id}/replay`, `GET /admin/ops/deadlines`, `GET /admin/ops/notifications`, `POST /admin/ops/notifications/{id}/recover`, `GET /admin/ops/search/health`, `POST /admin/ops/search/reindex`, `GET /admin/ops/config` | `ops.read`, `ops.recover` |
| **Announcements** | `GET/POST /admin/announcements` | `announcements.send` |

### 5.3 Operations Boundary: What Must Remain CLI / Infra-Only
Even with a complete Admin UI, **keep these strictly outside HTTP**:
- Database schema migrations (`alembic upgrade head`) and PostgreSQL backups/restores (`pg_dump`/`pg_restore`).
- Secret/keyring rotation (`SECRET_KEY`, `SUPPORT_MFA_ENCRYPTION_KEYS`, `CONVERSATION_ENCRYPTION_KEYS`, `PAYLUK_*`, `SHIPPING_*`).
- Bootstrapping the **very first** Super Admin `StaffGrant` (continue using `scripts/support_staff.py invite` so initial privilege creation always requires host/DB trust boundary).
- Changing production feature flags and Terraform infrastructure state (`martsplaza-infra`).

---

## 6. Frontend Architecture, UX & Design System Specification

### 6.1 Route Structure & Guards (`Frontend/app/(admin)/`)
Follow the proven `app/(seller)/layout.tsx` + `app/support/page.tsx` pattern:
- **Layout (`app/(admin)/layout.tsx`):**
  - Exports `metadata = privateMetadata` (`noindex, nofollow, nocache`) and `dynamic = 'force-dynamic'`.
  - Runs SSR `serverSession()` — renders `<SessionGate />` if unauthenticated.
  - Mounts `<AdminWorkspaceShell>` which queries `GET /api/v1/support/access` (30s refetch interval):
    - If `403` / not staff → renders uniform unavailable screen (no leak of admin structure).
    - If `state === 'invited'` or `!mfa_verified` → renders the existing **TOTP MFA Enrollment / Verification Gate** (reusing `SupportWorkspace.tsx` MFA components) before rendering any admin route content.
- **Navigation Sidebar (`AdminSidebar.tsx`, `205px` left rail matching `MerchantSidebar`):**
  - Renders **only** sections matching the staff member's `permissions[]`:
    - **Overview** (`/admin`)
    - **Operations:** Disputes (`/admin/disputes`), Moderation (`/admin/moderation`), Orders (`/admin/orders`), Shipping (`/admin/shipping`)
    - **Finance:** Ledger & Overview (`/admin/finance`), Financial Cases (`/admin/finance/cases`), Payluk Console (`/admin/finance/payluk`), Payouts & Refunds (`/admin/finance/refunds`)
    - **Marketplace:** Users (`/admin/users`), Stores & Verification (`/admin/stores`), Waitlist & Benefits (`/admin/stores/waitlist`), Catalog & Categories (`/admin/catalog`)
    - **Platform:** Marts AI (`/admin/marts`), System Ops (`/admin/ops`), Staff & RBAC (`/admin/staff`), Audit Logs (`/admin/audit`)
  - Keep `/support` working as a clean alias/redirect to `/admin/disputes` (or preserve `/support` for support-only agents so existing links/tests do not break).
  - Add `/admin` to `Frontend/app/robots.ts` `disallow`.

### 6.2 Design System & Component Standards (Direction A Alignment)
Per `Frontend/docs/design/approved-ui.md`, **no custom per-route blue/grey admin theme is permitted**. Reuse MartsPlaza's semantic tokens (`app/globals.css`), **Plus Jakarta Sans** (`--font-jakarta`), **Lucide React** icons (`24px` line icons), Tailwind v4 + CSS Modules, and full Light/Dark theme support:
- **Core Tokens:** `--paper` (`#faf8f5` / `#141916`), `--surface` (`#ffffff` / `#1d2420`), `--ink` (`#1a1a1a` / `#f0f1e9`), `--muted`, `--line`, `--orange` (`#ad5000` / `#ffb36d`), `--action-bg`, `--peach`, `--green`/`--green-soft`, `--red`/`--red-soft`, `--featured-surface` (`#25261f` / `#313c24`) with `--lime` (`#e1e28e`), and `--blue` focus ring (`3px solid var(--blue)`).
- **Mandatory Shared Primitives (do NOT introduce MUI or PrimeReact):**
  - `components/modal/modal.tsx` (`<dialog>.showModal()`)
  - `components/ui/confirmation-dialog.tsx` (default focus on Cancel, blocks double-submit, `destructive` variant for suspend/revoke/archive)
  - `components/ui/inline-alert.tsx` (mandatory for all financial, concurrency, and critical action errors)
  - `components/ui/select.tsx`, `components/ui/dropdown.tsx`, `lib/feedback.ts` (`notify.*` via `toast-viewport.tsx` for non-critical confirmations only)
- **Strict UX & Engineering Rules:**
  - **Same-origin API calls only:** All requests through `config/axiosConfig.ts` (`/api/v1/...`), automatic CSRF + `navigator.locks` 401 refresh.
  - **Polling (no WebSockets):** Use TanStack React Query `refetchInterval` (`10s` for active queues/disputes, `30s` for dashboards/staff access, `refetchIntervalInBackground: false`).
  - **Optimistic Concurrency & Frozen Retry UX:** Replicate `CaseActions.tsx` pattern on every admin mutation—generate stable `client_id` (`crypto.randomUUID()`), pin `expected_version`, disable competing controls while pending/uncertain, provide **Retry same action** on ambiguous network errors, and reset the explicit confirmation checkbox if the record version changes.
  - **Truthful Unavailable States:** On failed reads, clear stale numbers/balances and display explicit `InlineAlert` errors; never show `₦0` as a fallback for a failed finance query.
  - **Responsive & Accessible:** Zero horizontal overflow at `320px`, `390px`, and `1440px` (ledger rows stack vertically on mobile like `MerchantOrdersQueue.module.css`), `>= 44px` touch targets, full keyboard navigation, and `axe-core` WCAG 2.1 AA compliance in Playwright E2E tests.

---

## 7. Phased Implementation Roadmap & Open Decisions

### Phased Rollout Plan

```mermaid
flowchart LR
    P0["Phase 0: Foundations\n- Remove legacy admin_users routes\n- Migrate StaffGrant permissions CHECK\n- Add /healthz + ECS MFA secrets\n- Resolve DEC-07 + Global CSP"]
    P1["Phase 1: MVP Admin (P0)\n- Admin Shell + MFA Gate (/admin)\n- Staff RBAC & Queue Assignment\n- User & Store Governance\n- Order 360 & Dispute Triage\n- Finance/Payluk/Refund Recovery\n- Unified Audit Explorer"]
    P2["Phase 2: Marketplace Ops (P1)\n- Category CRUD & Catalog Moderation\n- Media & Stock Reservation Tools\n- Shipbubble Ops Console\n- Waitlist/Benefits & Promo Controls\n- Proactive Review Lookup"]
    P3["Phase 3: Scale & Isolation (P2)\n- PricePal Equivalence & Budget UI\n- Outbox/Notif/Search Ops Console\n- Executive Analytics & Exports\n- Extract to admin.martsplaza.com\n- Post-Launch KYC/CAC & Helpdesk"]

    P0 --> P1 --> P2 --> P3
```

### Open Decisions to Confirm Before Building

1. **Hosting Option for V1 vs. Production:** Confirm whether V1 ships inside `Frontend` at `/admin` (fastest, zero infra change) with a planned move to isolated `admin.martsplaza.com` + Cloudflare Access before production launch.
2. **Operational & Security Owners (`DEC-07`):** Designate initial Super Admins, Finance/Support leads, Alertmanager paging destination (Slack/Email/PagerDuty), and dispute/finance SLA targets.
3. **Dual-Control Approval Policy:** Decide whether high-impact actions (e.g., `RefundReview.confirm_paid`, revoking a Super Admin, or suspending high-volume stores) require single Super Admin + fresh MFA or two-person approval.
4. **Category Normalization Strategy:** Decide whether `CatalogProduct.category` (currently free-text `String(100)`) should be migrated to a foreign key on `categories.id` when Admin Category CRUD is built.
5. **Post-Launch KYC / General Helpdesk Timing:** Confirm whether merchant CAC/identity verification and general buyer/merchant support tickets (`/seller/help`) stay in Phase 3 or need earlier scheduling.
