const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

let cachedCsrf: string | null = null;

async function getCsrfToken(): Promise<string> {
  if (cachedCsrf) return cachedCsrf;
  const res = await fetch(`${API_BASE}/api/v1/admin/auth/csrf`, { credentials: 'include' });
  if (!res.ok) throw new Error('Unable to obtain CSRF token');
  const data = (await res.json()) as { csrf_token: string };
  cachedCsrf = data.csrf_token;
  return cachedCsrf;
}

async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('Content-Type', 'application/json');
    headers.set('X-CSRF-Token', await getCsrfToken());
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    if (res.status === 403) {
      cachedCsrf = null;
      if (!retried && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        return request<T>(path, init, true);
      }
    }
    const payload = (await res.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(payload?.detail || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export type BackendFinanceCase = {
  id: string;
  target_kind: 'release' | 'payout' | 'settlement';
  target_id: string;
  store_id: string;
  store_name: string;
  provider: string;
  reason: string;
  state: 'open' | 'under_review' | 'awaiting_provider' | 'held' | 'resolved';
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
  created_at: string;
};

export const adminFinanceApi = {
  listCases: (holdOnly = false) =>
    request<{ items: BackendFinanceCase[] }>(
      `/api/v1/admin/finance/cases${holdOnly ? '?hold_only=true' : ''}`
    ),
  resolveCase: (caseId: string, expectedRevision: number, reason: string) =>
    request<{ id: string; state: string; financial_hold: boolean; revision: number }>(
      `/api/v1/admin/finance/cases/${caseId}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({
          client_id: crypto.randomUUID(),
          expected_revision: expectedRevision,
          reason,
          acknowledged: true,
        }),
      }
    ),
  listReleases: () => request<{ items: BackendReleaseIntent[] }>('/api/v1/admin/finance/releases'),
  resumeReleaseLookup: (intentId: string, reason: string) =>
    request<{ id: string; reference: string; state: string }>(
      `/api/v1/admin/finance/releases/${intentId}/resume-lookup`,
      {
        method: 'POST',
        body: JSON.stringify({
          client_id: crypto.randomUUID(),
          reason,
          acknowledged: true,
        }),
      }
    ),
  listPayouts: () => request<{ items: BackendPayout[] }>('/api/v1/admin/finance/payouts'),
  resumePayoutLookup: (payoutId: string, reason: string) =>
    request<{ id: string; reference: string; state: string }>(
      `/api/v1/admin/finance/payouts/${payoutId}/resume-lookup`,
      {
        method: 'POST',
        body: JSON.stringify({
          client_id: crypto.randomUUID(),
          reason,
          acknowledged: true,
        }),
      }
    ),
};

export type SupportAccessStatus = {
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
  store_status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  accepting_orders: boolean;
  location: string | null;
  created_at: string;
};

export type BackendOrderRow = {
  id: string;
  reference: string;
  status: string;
  store_name: string;
  known_total_minor: string;
  method: string | null;
  created_at: string;
};

export const supportAccessApi = {
  status: () => request<SupportAccessStatus>('/api/v1/admin/auth/session'),
  enrollMfa: () =>
    request<{ secret: string; authenticator_uri: string; expires_in_seconds: number }>(
      '/api/v1/admin/auth/mfa/enroll',
      { method: 'POST', body: JSON.stringify({}) }
    ),
  verifyMfa: (code: string) =>
    request<{ mfa_verified: boolean }>('/api/v1/admin/auth/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
};

export const adminOverviewApi = {
  get: () => request<BackendOverview>('/api/v1/admin/analytics/overview'),
};

export const adminUsersApi = {
  list: (q = '') =>
    request<{ items: BackendUserRow[] }>(`/api/v1/admin/users?q=${encodeURIComponent(q)}`),
  suspend: (userId: string, reason: string) =>
    request<{ id: string; is_active: boolean }>(`/api/v1/admin/users/${userId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
  reactivate: (userId: string, reason: string) =>
    request<{ id: string; is_active: boolean }>(`/api/v1/admin/users/${userId}/reactivate`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
};

export const adminStoresApi = {
  list: (q = '') =>
    request<{ items: BackendStoreRow[] }>(`/api/v1/admin/stores?q=${encodeURIComponent(q)}`),
  suspend: (storeId: string, reason: string) =>
    request<{ id: string; store_status: string }>(`/api/v1/admin/stores/${storeId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
  unsuspend: (storeId: string, reason: string) =>
    request<{ id: string; store_status: string }>(`/api/v1/admin/stores/${storeId}/unsuspend`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
  setAcceptingOrders: (storeId: string, accepting_orders: boolean, reason: string) =>
    request<{ id: string; accepting_orders: boolean }>(
      `/api/v1/admin/stores/${storeId}/accepting-orders`,
      {
        method: 'PATCH',
        body: JSON.stringify({ accepting_orders, reason, acknowledged: true }),
      }
    ),
};

export const adminOrdersApi = {
  list: (q = '') =>
    request<{ items: BackendOrderRow[] }>(`/api/v1/admin/orders?q=${encodeURIComponent(q)}`),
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
  list: () => request<{ items: BackendStaffRow[] }>('/api/v1/admin/staff'),
  invite: (email: string, permissions: string[]) =>
    request<{ user_id: string; state: string }>('/api/v1/admin/staff/invite', {
      method: 'POST',
      body: JSON.stringify({ email, permissions, acknowledged: true }),
    }),
  revoke: (userId: string, reason: string) =>
    request<{ user_id: string; state: string }>(`/api/v1/admin/staff/${userId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
};

export const adminAuditApi = {
  list: () => request<{ items: BackendAuditRow[] }>('/api/v1/admin/audit'),
};

export const authApi = {
  login: async (email: string, password: string) => {
    const res = await request<{ csrf_token?: string; user?: { id: string; email: string; role: string } }>(
      '/api/v1/admin/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    if (res.csrf_token) cachedCsrf = res.csrf_token;
    return res;
  },
  logout: async () => {
    const res = await request<{ logged_out: boolean }>('/api/v1/admin/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    cachedCsrf = null;
    return res;
  },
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
  list: () => request<{ items: BackendDisputeRow[] }>('/api/v1/admin/disputes'),
  assign: (caseId: string, staffUserId: string) =>
    request<{ case_id: string; staff_user_id: string }>(`/api/v1/admin/disputes/${caseId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ staff_user_id: staffUserId, acknowledged: true }),
    }),
};

export const adminCatalogApi = {
  listProducts: (q = '') =>
    request<{ items: BackendCatalogProductRow[] }>(
      `/api/v1/admin/catalog/products?q=${encodeURIComponent(q)}`
    ),
  listCategories: () =>
    request<{ items: BackendCatalogCategoryRow[] }>('/api/v1/admin/catalog/categories'),
  archiveProduct: (productId: string, reason: string) =>
    request<{ id: string; state: string }>(`/api/v1/admin/catalog/products/${productId}/archive`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
  restoreProduct: (productId: string, reason: string) =>
    request<{ id: string; state: string }>(`/api/v1/admin/catalog/products/${productId}/restore`, {
      method: 'POST',
      body: JSON.stringify({ reason, acknowledged: true }),
    }),
};

export const adminReviewsApi = {
  list: () => request<{ items: BackendReviewRow[] }>('/api/v1/admin/reviews'),
};

export const adminShippingApi = {
  listExceptions: () =>
    request<{ items: BackendShippingExceptionRow[] }>('/api/v1/admin/shipping/exceptions'),
  refreshBooking: (bookingId: string, body: { client_id: string; reason: string; acknowledged: boolean }) =>
    request<{ id: string; result: unknown }>(`/api/v1/admin/shipping/bookings/${bookingId}/refresh`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  cancelBooking: (bookingId: string, body: { client_id: string; reason: string; acknowledged: boolean }) =>
    request<{ id: string; outcome: string }>(`/api/v1/admin/shipping/bookings/${bookingId}/cancel`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const adminAiApi = {
  overview: () => request<BackendAiOverview>('/api/v1/admin/ai/overview'),
  revokeRule: (ruleId: string, body: { client_id: string; reason: string; acknowledged: boolean }) =>
    request<{ id: string; revoked_at: string }>(`/api/v1/admin/ai/equivalence/${ruleId}/revoke`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const adminBenefitsApi = {
  summary: () => request<BackendBenefitsSummary>('/api/v1/admin/benefits/summary'),
  listPromotions: () => request<{ items: BackendPromotionRow[] }>('/api/v1/admin/promotions'),
};
