const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(
    /\/$/,
    "",
  ) ?? "";

let cachedCsrf: string | null = null;
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function resetCsrf() {
  cachedCsrf = null;
}
async function getCsrfToken(): Promise<string> {
  if (cachedCsrf) return cachedCsrf;
  const res = await fetch(`${API_BASE}/api/v1/admin/auth/csrf`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Unable to obtain CSRF token");
  const data = (await res.json()) as { csrf_token: string };
  cachedCsrf = data.csrf_token;
  return cachedCsrf;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers.set("Content-Type", "application/json");
    headers.set("X-CSRF-Token", await getCsrfToken());
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
  });
  if (res.status === 401 && !path.endsWith("/auth/login")) {
    window.dispatchEvent(new Event("admin-session-expired"));
  }
  if (!res.ok) {
    if (res.status === 403) cachedCsrf = null;
    const payload = (await res.json().catch(() => null)) as {
      detail?: string;
    } | null;
    const detail =
      typeof payload?.detail === "string"
        ? payload.detail
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, detail);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export type BackendFinanceCase = {
  id: string;
  target_kind: "release" | "payout" | "settlement";
  target_id: string;
  store_id: string;
  store_name: string;
  provider: string;
  reason: string;
  state: "open" | "under_review" | "awaiting_provider" | "held" | "resolved";
  financial_hold: boolean;
  revision: number;
  created_at: string;
};

export type BackendReleaseIntent = {
  id: string;
  reference: string;
  order_reference: string;
  store_name: string;
  provider: string;
  state: string;
  reason: string | null;
  amount_minor: string;
  attempts: number;
  revision: number;
  created_at: string;
};

export type BackendPayout = {
  id: string;
  reference: string;
  store_id: string;
  store_name: string;
  provider: string;
  state: string;
  amount_minor: string;
  fee_minor: string;
  bank_net_minor: string;
  revision: number;
  created_at: string;
};

export const adminFinanceApi = {
  ledgerSummary: () =>
    request<{ accounts?: Record<string, string | number>; balances?: Record<string, string | number> }>(
      "/api/v1/admin/finance/ledger/summary",
    ),
  listCases: (holdOnly = false) =>
    request<{ items: BackendFinanceCase[] }>(
      `/api/v1/admin/finance/cases${holdOnly ? "?hold_only=true" : ""}`,
    ),
  resolveCase: (
    caseId: string,
    expectedRevision: number,
    reason: string,
    clientId: string,
  ) =>
    request<{
      id: string;
      state: string;
      financial_hold: boolean;
      revision: number;
    }>(`/api/v1/admin/finance/cases/${caseId}/resolve`, {
      method: "POST",
      body: JSON.stringify({
        client_id: clientId,
        expected_revision: expectedRevision,
        reason,
        acknowledged: true,
      }),
    }),
  reconcileReleaseCase: async (
    caseId: string,
    revision: number,
    reason: string,
    clientId: string,
  ) => {
    const result = await request<{
      status: string;
      changed: boolean;
      reason?: string;
    }>(`/api/v1/admin/finance/cases/${caseId}/reconcile-release`, {
      method: "POST",
      body: JSON.stringify({
        client_id: clientId,
        expected_revision: revision,
        reason,
        acknowledged: true,
      }),
    });
    if (result.status !== "resolved")
      throw new Error(
        "The payment provider or local release records still need review. The financial hold remains in place; no release or payout was sent. Refresh the case before another check.",
      );
    return result;
  },
  listReleases: () =>
    request<{ items: BackendReleaseIntent[] }>(
      "/api/v1/admin/finance/releases",
    ),
  resumeReleaseLookup: (
    intentId: string,
    reason: string,
    expectedRevision: number,
    clientId: string,
  ) =>
    request<{ id: string; reference: string; state: string }>(
      `/api/v1/admin/finance/releases/${intentId}/resume-lookup`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          expected_revision: expectedRevision,
          reason,
          acknowledged: true,
        }),
      },
    ),
  listPayouts: () =>
    request<{ items: BackendPayout[] }>("/api/v1/admin/finance/payouts"),
  resumePayoutLookup: (
    payoutId: string,
    reason: string,
    expectedRevision: number,
    clientId: string,
  ) =>
    request<{ id: string; reference: string; state: string }>(
      `/api/v1/admin/finance/payouts/${payoutId}/resume-lookup`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          expected_revision: expectedRevision,
          reason,
          acknowledged: true,
        }),
      },
    ),
};

export type SupportAccessStatus = {
  user_id: string;
  mfa_expires_at: string | null;
  staff_name: string;
  state: string;
  permissions: string[];
  mfa_verified: boolean;
};

export type BackendOverview = {
  paid_orders: number;
  gmv_minor: string;
  active_stores: number;
  total_buyers: number;
  attention: {
    open_finance_holds: number;
    stuck_releases: number;
    stuck_payouts: number;
    open_disputes: number;
  };
};

export type BackendUserRow = {
  id: string;
  name: string;
  email_masked: string;
  phone_masked: string;
  role: string;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
};

export type BackendStoreRow = {
  id: string;
  store_name: string;
  store_status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  accepting_orders: boolean;
  location: string | null;
  created_at: string;
};

export type BackendOrderRow = {
  id: string;
  reference: string;
  status: string;
  store_name: string;
  known_total_minor: string | null;
  method: string | null;
  created_at: string;
  booking_id?: string | null;
  is_local_dispatch?: boolean;
  local_dispatch?: {
    booking_id?: string | null;
    partner_code?: string | null;
    partner_name?: string | null;
    rider_status?: string | null;
  } | null;
};

export const supportAccessApi = {
  enroll: () =>
    request<{ secret: string; authenticator_uri: string }>(
      "/api/v1/admin/auth/mfa/enroll",
      { method: "POST", body: "{}" },
    ),
  status: () => request<SupportAccessStatus>("/api/v1/admin/auth/session"),
  verifyMfa: (code: string) =>
    request<{ mfa_verified: boolean }>("/api/v1/admin/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
};

export const adminOverviewApi = {
  get: () => request<BackendOverview>("/api/v1/admin/analytics/overview"),
};

export const adminUsersApi = {
  list: (q = "") =>
    request<{ items: BackendUserRow[] }>(
      `/api/v1/admin/users?q=${encodeURIComponent(q)}`,
    ),
  suspend: (userId: string, reason: string) =>
    request<{ id: string; is_active: boolean }>(
      `/api/v1/admin/users/${userId}/suspend`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
  reactivate: (userId: string, reason: string) =>
    request<{ id: string; is_active: boolean }>(
      `/api/v1/admin/users/${userId}/reactivate`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
};

export const adminStoresApi = {
  list: (q = "") =>
    request<{ items: BackendStoreRow[] }>(
      `/api/v1/admin/stores?q=${encodeURIComponent(q)}`,
    ),
  suspend: (storeId: string, reason: string) =>
    request<{ id: string; store_status: string }>(
      `/api/v1/admin/stores/${storeId}/suspend`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
  unsuspend: (storeId: string, reason: string) =>
    request<{ id: string; store_status: string }>(
      `/api/v1/admin/stores/${storeId}/unsuspend`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
  setAcceptingOrders: (
    storeId: string,
    accepting_orders: boolean,
    reason: string,
  ) =>
    request<{ id: string; accepting_orders: boolean }>(
      `/api/v1/admin/stores/${storeId}/accepting-orders`,
      {
        method: "PATCH",
        body: JSON.stringify({ accepting_orders, reason, acknowledged: true }),
      },
    ),
};

export const adminOrdersApi = {
  list: (q = "") =>
    request<{ items: BackendOrderRow[] }>(
      `/api/v1/admin/orders?q=${encodeURIComponent(q)}`,
    ),
};

export type BackendStaffRow = {
  user_id: string;
  name: string;
  email_masked: string;
  state: string;
  permissions: string[];
  version: number;
  created_at: string;
};

export type BackendAuditRow = {
  id: string;
  user_id: string;
  event: string;
  operator_ref: string;
  facts: Record<string, unknown>;
  occurred_at: string;
};

export const adminStaffApi = {
  list: () => request<{ items: BackendStaffRow[] }>("/api/v1/admin/staff"),
  invite: (
    email: string,
    permissions: string[],
    firstName = "Admin",
    lastName = "Staff",
    password?: string,
  ) =>
    request<{ user_id: string; state: string }>("/api/v1/admin/staff/invite", {
      method: "POST",
      body: JSON.stringify({
        email,
        permissions,
        first_name: firstName,
        last_name: lastName,
        ...(password ? { password } : {}),
        acknowledged: true,
      }),
    }),
  revoke: (userId: string, reason: string) =>
    request<{ user_id: string; state: string }>(
      `/api/v1/admin/staff/${userId}/revoke`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
};

export const adminAuditApi = {
  list: () => request<{ items: BackendAuditRow[] }>("/api/v1/admin/audit"),
};

export const authApi = {
  logout: () =>
    request("/api/v1/admin/auth/logout", { method: "POST", body: "{}" }),
  login: (email: string, password: string) =>
    request<{ message?: string }>("/api/v1/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};

export type BackendDisputeRow = {
  id: string;
  reference: string;
  order_reference: string;
  store_name: string;
  reason: string;
  financial_review_required: boolean;
  opened_at: string;
  escalation_due_at: string;
};

export type BackendCatalogProductRow = {
  id: string;
  name: string;
  category: string;
  store_name: string;
  state: string;
  asking_price_minor: string;
  created_at: string;
};

export type BackendReviewRow = {
  id: string;
  store_name: string;
  target_kind: string;
  rating: number;
  body: string;
  created_at: string;
};

export type BackendShippingExceptionRow = {
  id: string;
  store_name: string;
  state: string;
  provider_id: string | null;
  order_id: string | null;
  created_at: string;
  partner_code?: string | null;
  is_local_dispatch?: boolean;
  local_dispatch?: {
    partner_code?: string | null;
    partner_name?: string | null;
    rider_status?: string | null;
  } | null;
};

export type BackendCatalogCategoryRow = {
  name: string;
  total_products: number;
  published_products: number;
};

export type BackendEquivalenceRuleRow = {
  id: string;
  canonical_key: string;
  condition_key: string;
  delivery_basis_key: string;
  operator_ref: string;
  reviewed_at: string;
  expires_at: string;
  revoked_at: string | null;
};

export type BackendAiOverview = {
  today_invocations: number;
  today_reserved_microusd: number;
  today_unavailable: number;
  queued_turns: number;
  rules: BackendEquivalenceRuleRow[];
};

export type BackendBenefitsSummary = {
  total_waitlist: number;
  claimed_waitlist: number;
  merchant_activations: number;
  entries: Array<{
    email_digest_prefix: string;
    source_ref: string;
    joined_at: string;
    claimed: boolean;
  }>;
};

export type BackendPromotionRow = {
  store_id: string;
  store_name: string;
  revision: number;
  config: Record<string, unknown>;
};

export const adminDisputesApi = {
  list: () => request<{ items: BackendDisputeRow[] }>("/api/v1/admin/disputes"),
  assign: (caseId: string, staffUserId: string) =>
    request<{ case_id: string; staff_user_id: string }>(
      `/api/v1/admin/disputes/${caseId}/assign`,
      {
        method: "POST",
        body: JSON.stringify({
          staff_user_id: staffUserId,
          acknowledged: true,
        }),
      },
    ),
};

export const adminCatalogApi = {
  listProducts: (q = "") =>
    request<{ items: BackendCatalogProductRow[] }>(
      `/api/v1/admin/catalog/products?q=${encodeURIComponent(q)}`,
    ),
  listCategories: () =>
    request<{ items: BackendCatalogCategoryRow[] }>(
      "/api/v1/admin/catalog/categories",
    ),
  archiveProduct: (productId: string, reason: string) =>
    request<{ id: string; state: string }>(
      `/api/v1/admin/catalog/products/${productId}/archive`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
  restoreProduct: (productId: string, reason: string) =>
    request<{ id: string; state: string }>(
      `/api/v1/admin/catalog/products/${productId}/restore`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: crypto.randomUUID(),
          reason,
          acknowledged: true,
        }),
      },
    ),
};

export const adminReviewsApi = {
  list: () => request<{ items: BackendReviewRow[] }>("/api/v1/admin/reviews"),
};

export const adminShippingApi = {
  listExceptions: () =>
    request<{ items: BackendShippingExceptionRow[] }>(
      "/api/v1/admin/shipping/exceptions",
    ),
  refreshBooking: (
    bookingId: string,
    body: { client_id: string; reason: string; acknowledged: boolean },
  ) =>
    request<{ id: string; result: unknown }>(
      `/api/v1/admin/shipping/bookings/${bookingId}/refresh`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  cancelBooking: (
    bookingId: string,
    body: { client_id: string; reason: string; acknowledged: boolean },
  ) =>
    request<{ id: string; outcome: string }>(
      `/api/v1/admin/shipping/bookings/${bookingId}/cancel`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
};

export type LocalDispatchRoutingMode = "primary" | "fallback";
export type LocalDispatchPricingMode = "flat" | "zone";

export type LocalDispatchZone = {
  name: string;
  match_keywords: string[];
  rate_minor: number;
  eta: string;
};

export type BackendLocalDispatchPartner = {
  partner_code: string;
  display_name: string;
  enabled: boolean;
  routing_mode: LocalDispatchRoutingMode;
  whatsapp_phone: string | null;
  whatsapp_phone_masked?: string | null;
  support_phone: string | null;
  state: string;
  pricing_mode: LocalDispatchPricingMode;
  flat_rate_minor: number | string | null;
  zones: Array<{
    name: string;
    match_keywords: string[];
    rate_minor: number | string;
    eta: string;
  }>;
  default_eta: string;
  updated_at?: string | null;
};

export type UpdateLocalDispatchPartnerBody = {
  enabled: boolean;
  routing_mode: LocalDispatchRoutingMode;
  whatsapp_phone: string | null;
  support_phone: string | null;
  pricing_mode: LocalDispatchPricingMode;
  flat_rate_minor: number | null;
  zones: LocalDispatchZone[];
  default_eta: string;
};

export type ReissueRiderLinkResponse = {
  booking_id?: string;
  rider_link: string;
  expires_at?: string | null;
};

export type MarkLocalDeliveredResponse = {
  booking_id?: string;
  order_reference?: string | null;
  status?: string;
  source?: string;
  escrow_released?: boolean;
};

export const adminLocalDispatchApi = {
  listPartners: () =>
    request<{ items: BackendLocalDispatchPartner[] }>(
      "/api/v1/admin/shipping/local-partners",
    ),
  updatePartner: (
    code: string,
    body: UpdateLocalDispatchPartnerBody,
    reason: string,
    clientId: string,
  ) =>
    request<BackendLocalDispatchPartner>(
      `/api/v1/admin/shipping/local-partners/${encodeURIComponent(code)}`,
      {
        method: "PUT",
        body: JSON.stringify({
          ...body,
          client_id: clientId,
          reason,
          acknowledged: true,
        }),
      },
    ),
  reissueRiderLink: (bookingId: string, reason: string, clientId: string) =>
    request<ReissueRiderLinkResponse>(
      `/api/v1/admin/shipping/bookings/${encodeURIComponent(bookingId)}/rider-link`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          reason,
          acknowledged: true,
        }),
      },
    ),
  markLocalDelivered: (bookingId: string, reason: string, clientId: string) =>
    request<MarkLocalDeliveredResponse>(
      `/api/v1/admin/shipping/bookings/${encodeURIComponent(bookingId)}/local-delivered`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          reason,
          acknowledged: true,
        }),
      },
    ),
};

export const adminAiApi = {
  overview: () => request<BackendAiOverview>("/api/v1/admin/ai/overview"),
  revokeRule: (
    ruleId: string,
    body: { client_id: string; reason: string; acknowledged: boolean },
  ) =>
    request<{ id: string; revoked_at: string }>(
      `/api/v1/admin/ai/equivalence/${ruleId}/revoke`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
};

export const adminBenefitsApi = {
  summary: () =>
    request<BackendBenefitsSummary>("/api/v1/admin/benefits/summary"),
  listPromotions: () =>
    request<{ items: BackendPromotionRow[] }>("/api/v1/admin/promotions"),
};

export type BackendFinancialExceptions = {
  bank_reviews: {
    id: string;
    store_id: string;
    store_name: string;
    owner_type: string;
    state: string;
    attempts: number;
    reason: string | null;
    created_at: string;
  }[];
  capture_reviews: {
    attempt_id: string;
    order_reference: string;
    state: string;
    phase: string;
    attempts: number;
    reason: string | null;
    updated_at: string;
  }[];
};

export const adminControlsApi = {
  resetStaffMfa: (userId: string, reason: string) =>
    request<{ user_id: string; mfa_reset: boolean; version: number }>(
      `/api/v1/admin/staff/${userId}/reset-mfa`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
  editStaffPermissions: (
    userId: string,
    permissions: string[],
    reason: string,
  ) =>
    request<{ user_id: string; permissions: string[]; version: number }>(
      `/api/v1/admin/staff/${userId}/permissions`,
      {
        method: "PATCH",
        body: JSON.stringify({ permissions, reason, acknowledged: true }),
      },
    ),
  reassignDispute: (
    caseId: string,
    staffUserId: string | null,
    reason: string,
  ) =>
    request<{ case_id: string; staff_user_id: string | null }>(
      `/api/v1/admin/disputes/${caseId}/reassign`,
      {
        method: "POST",
        body: JSON.stringify({
          staff_user_id: staffUserId,
          reason,
          acknowledged: true,
        }),
      },
    ),
  markReturnDelivered: (
    caseId: string,
    body: {
      client_id: string;
      arrangement_id: string;
      provider: string;
      evidence_reference: string;
      delivered_at: string;
      reason: string;
      acknowledged: boolean;
    },
  ) =>
    request<{ case_id: string; event_id: string; due_at: string }>(
      `/api/v1/admin/disputes/${caseId}/return-delivered`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  revokeMediaAsset: (assetId: string, reason: string) =>
    request<{ asset_id: string; state: string }>(
      `/api/v1/admin/media/${assetId}/revoke`,
      {
        method: "POST",
        body: JSON.stringify({ reason, acknowledged: true }),
      },
    ),
  listFinancialExceptions: () =>
    request<BackendFinancialExceptions>("/api/v1/admin/finance/exceptions"),
  requeueSellerBankReview: (
    profileId: string,
    reason: string,
    clientId: string = crypto.randomUUID(),
  ) =>
    request<{ id: string; state: string; attempts: number }>(
      `/api/v1/admin/finance/bank-profiles/${profileId}/review`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          reason,
          acknowledged: true,
        }),
      },
    ),
  resumeCaptureLookup: (
    attemptId: string,
    reason: string,
    clientId: string = crypto.randomUUID(),
  ) =>
    request<{ attempt_id: string; state: string; next_at: string }>(
      `/api/v1/admin/finance/captures/${attemptId}/resume-lookup`,
      {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          reason,
          acknowledged: true,
        }),
      },
    ),
  normalizeCategory: (
    sourceCategory: string,
    targetCategory: string,
    reason: string,
  ) =>
    request<{
      source_category: string;
      target_category: string;
      updated_count: number;
    }>("/api/v1/admin/catalog/categories/normalize", {
      method: "POST",
      body: JSON.stringify({
        source_category: sourceCategory,
        target_category: targetCategory,
        reason,
        acknowledged: true,
      }),
    }),
  publishAnnouncement: (body: {
    title: string;
    body: string;
    audience: "all" | "buyers" | "merchants";
  }) =>
    request<{
      event_id: string;
      title: string;
      audience: string;
      published_at: string;
    }>("/api/v1/admin/announcements", {
      method: "POST",
      body: JSON.stringify({ ...body, acknowledged: true }),
    }),
  auditExportUrl: (limit = 1000) =>
    `${API_BASE}/api/v1/admin/audit/export?limit=${limit}`,
  ledgerExportUrl: (limit = 1000) =>
    `${API_BASE}/api/v1/admin/finance/ledger/export?limit=${limit}`,
};

export type SupportCaseQueueItem = {
  id: string;
  reference: string;
  store_name: string;
  buyer_name: string;
  opened_at: string;
  escalation_due_at: string;
};

export type SupportCaseEntry = {
  id: string;
  sequence: number;
  actor_role: string;
  kind: string;
  body?: string | null;
  statement?: string | null;
  occurred_at: string;
  evidence?: Array<{ id: string; content_type?: string; label?: string }>;
};

export type SupportCaseItem = {
  item_id: string;
  product_name?: string;
  quantity: string | number;
  held_minor?: string | number;
};

export type SupportCaseDetail = {
  id: string;
  reference: string;
  status?: string;
  reason?: string;
  store_name?: string;
  case_version: string;
  requires_return_resolution?: boolean;
  items?: SupportCaseItem[];
  entries?: SupportCaseEntry[];
  returns?: Array<{ id: string; state?: string; provider?: string }>;
  reviews?: Array<{ id: string; state?: string; reason?: string }>;
};

export const supportCasesApi = {
  list: (q = "", page = 1) =>
    request<{ total: number; page: number; size: number; items: SupportCaseQueueItem[] }>(
      `/api/v1/support/cases?page=${page}&q=${encodeURIComponent(q)}`,
    ),
  read: (caseId: string, page = 1) =>
    request<SupportCaseDetail>(
      `/api/v1/support/cases/${caseId}?page=${page}`,
    ),
  submitDecision: (
    caseId: string,
    body: {
      command_id: string;
      expected_version: string;
      outcome: string;
      note: string;
      items?: Array<{ item_id: string; outcome: string; refund_minor?: number }>;
    },
  ) =>
    request<Record<string, unknown>>(
      `/api/v1/support/cases/${caseId}/decisions`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  submitReviewDecision: (
    caseId: string,
    reviewId: string,
    body: {
      command_id: string;
      expected_version: string;
      decision: string;
      note: string;
    },
  ) =>
    request<Record<string, unknown>>(
      `/api/v1/support/cases/${caseId}/reviews/${reviewId}`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  evidenceUrl: (caseId: string, evidenceId: string) =>
    `${API_BASE}/api/v1/support/cases/${caseId}/evidence/${evidenceId}`,
};

export type SupportWorkItem = {
  id: string;
  reference: string;
  kind: string;
  state: string;
  store_name?: string;
  created_at: string;
};

export type SupportWorkDetail = {
  id: string;
  reference: string;
  kind: string;
  version: string;
  review?: {
    id: string;
    rating: number;
    body: string;
    state: string;
    store_name?: string;
    photos?: Array<{ id: string }>;
    comments?: Array<{ id: string; body: string; state: string }>;
  };
};

export const supportWorkApi = {
  list: (page = 1) =>
    request<{ total: number; page: number; items: SupportWorkItem[] }>(
      `/api/v1/support/work?page=${page}`,
    ),
  read: (ident: string, commentsPage = 1) =>
    request<SupportWorkDetail>(
      `/api/v1/support/work/${ident}?comments_page=${commentsPage}`,
    ),
  moderate: (
    ident: string,
    body: {
      command_id: string;
      expected_version: string;
      comment_id?: string | null;
      action: "hide" | "restore" | "no_action";
      reason: "personal_information" | "spam" | "threats" | "abuse" | "no_violation";
    },
  ) =>
    request<Record<string, unknown>>(
      `/api/v1/support/work/${ident}/moderation`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  photoUrl: (ident: string, photoId: string) =>
    `${API_BASE}/api/v1/support/work/${ident}/photos/${photoId}`,
};
