import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  isLocalDispatchBooking,
  isValidE164,
  maskPhoneLast4,
  minorToNairaInput,
  nairaToMinor,
} from "../components/LocalDispatchPartnersPanel";

function mockAuthenticatedFetch(
  routes: Record<string, unknown>,
  permissions: string[] = [
    "users.read",
    "users.manage",
    "stores.read",
    "stores.manage",
    "benefits.manage",
    "orders.read",
    "shipping.operate",
    "catalog.manage",
    "analytics.read",
  ],
) {
  const expires = new Date(Date.now() + 600_000).toISOString();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) => {
      if (
        url.includes("/api/v1/support/access") ||
        url.includes("/api/v1/admin/auth/session")
      ) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            user_id: "staff-admin",
            staff_name: "Ops Lead",
            state: "active",
            permissions,
            mfa_enrolled: true,
            mfa_verified: true,
            mfa_expires_at: expires,
          }),
        });
      }
      for (const [pattern, body] of Object.entries(routes)) {
        if (url.includes(pattern)) {
          if (
            body &&
            typeof body === "object" &&
            "__status" in (body as Record<string, unknown>)
          ) {
            const stub = body as { __status: number; json: unknown };
            return Promise.resolve({
              ok: stub.__status >= 200 && stub.__status < 300,
              status: stub.__status,
              json: async () => stub.json,
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => body,
          });
        }
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ items: [] }),
      });
    }),
  );
}

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Upgraded Marketplace & AI Views", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders BuyersView with masked contact details and status pills", async () => {
    mockAuthenticatedFetch({
      "/api/v1/admin/users": {
        items: [
          {
            id: "u-1",
            name: "Chidi Okafor",
            email_masked: "ch***@example.com",
            phone_masked: "080***4567",
            role: "BUYER",
            is_active: true,
            created_at: "2026-12-20T10:00:00Z",
          },
        ],
      },
    });
    renderAt("/buyers");
    await waitFor(() => {
      expect(screen.getByText("Chidi Okafor")).toBeInTheDocument();
    });
    expect(screen.getByText("ch***@example.com")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("renders MerchantsView with Waitlist KPI cards and store status pills", async () => {
    mockAuthenticatedFetch({
      "/api/v1/admin/benefits/summary": {
        total_waitlist: 250,
        claimed_waitlist: 100,
      },
      "/api/v1/admin/stores": {
        items: [
          {
            id: "s-1",
            store_name: "Akure Tech Hub",
            location: "Akure, Ondo",
            store_status: "ACTIVE",
            accepting_orders: true,
            created_at: "2026-12-18T09:00:00Z",
          },
        ],
      },
    });
    renderAt("/merchants");
    await waitFor(() => {
      expect(screen.getByText("Akure Tech Hub")).toBeInTheDocument();
    });
    expect(screen.getByText("250")).toBeInTheDocument();
    expect(screen.getByText("40%")).toBeInTheDocument();
    expect(screen.getByText("Accepting")).toBeInTheDocument();
  });

  it("renders OrdersView with formatted Naira total and status pills", async () => {
    mockAuthenticatedFetch({
      "/api/v1/admin/orders": {
        items: [
          {
            id: "o-1",
            reference: "MP-261230-ABCD",
            store_name: "Ifeoluwa Gadgets",
            status: "paid",
            known_total_minor: "2650000",
            method: "delivery",
            created_at: "2026-12-29T15:00:00Z",
          },
        ],
      },
      "/api/v1/admin/shipping/exceptions": { items: [] },
    });
    renderAt("/orders");
    await waitFor(() => {
      expect(screen.getByText("MP-261230-ABCD")).toBeInTheDocument();
    });
    expect(screen.getByText("₦26,500.00")).toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();
  });

  it("renders MartsAiView with telemetry KPI cards and comparison rules", async () => {
    mockAuthenticatedFetch({
      "/api/v1/admin/ai/overview": {
        today_invocations: 412,
        today_unavailable: 3,
        queued_turns: 1,
        rules: [
          {
            id: "r-1",
            canonical_key: "airbeat-pro-earbuds",
            condition_key: "brand_new",
            delivery_basis_key: "nationwide",
            expires_at: "2027-01-15T00:00:00Z",
            revoked_at: null,
          },
        ],
      },
    });
    renderAt("/marts");
    await waitFor(() => {
      expect(screen.getByText("airbeat-pro-earbuds")).toBeInTheDocument();
    });
    expect(screen.getByText("412")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("converts Naira and minor units accurately and validates E.164/masking", () => {
    expect(nairaToMinor("1500")).toBe(150000);
    expect(nairaToMinor("1,999.99")).toBe(199999);
    expect(nairaToMinor("0")).toBeNull();
    expect(nairaToMinor("abc")).toBeNull();
    expect(minorToNairaInput(150000)).toBe("1500");
    expect(minorToNairaInput(150050)).toBe("1500.50");
    expect(minorToNairaInput(null)).toBe("");
    expect(isValidE164("+2348091234567")).toBe(true);
    expect(isValidE164("08091234567")).toBe(false);
    expect(maskPhoneLast4("+2348091234567")).toBe("+•••••••••4567");
    expect(maskPhoneLast4(null)).toBe("Not configured");
    expect(
      isLocalDispatchBooking({
        id: "b-1",
        store_name: "Store",
        state: "verified",
        provider_id: "ONDO-MP-1",
        order_id: "o-1",
        created_at: "2026-12-30T10:00:00Z",
      }),
    ).toBe(true);
  });

  it("hides Local dispatch partners tab when staff lacks shipping.operate", async () => {
    mockAuthenticatedFetch(
      { "/api/v1/admin/orders": { items: [] } },
      ["orders.read"],
    );
    renderAt("/orders");
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Orders & Deliveries" })).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("tab", { name: "Local dispatch partners" }),
    ).not.toBeInTheDocument();
  });

  it("shows explicit degraded state and never shows ₦0 when local-partners fails", async () => {
    mockAuthenticatedFetch({
      "/api/v1/admin/orders": { items: [] },
      "/api/v1/admin/shipping/exceptions": { items: [] },
      "/api/v1/admin/shipping/local-partners": {
        __status: 503,
        json: { detail: "Partner directory temporarily unavailable" },
      },
    });
    renderAt("/orders");
    await waitFor(() => {
      expect(
        screen.getByRole("tab", { name: "Local dispatch partners" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("tab", { name: "Local dispatch partners" }),
    );
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Partner directory temporarily unavailable",
      );
    });
    expect(screen.queryByText(/₦0/)).not.toBeInTheDocument();
  });

  it("shows masked WhatsApp number, Reissue rider link, and escrow safeguard copy", async () => {
    mockAuthenticatedFetch({
      "/api/v1/admin/orders": { items: [] },
      "/api/v1/admin/shipping/exceptions": {
        items: [
          {
            id: "bk-local-1",
            store_name: "Akure Fresh Foods",
            state: "review",
            provider_id: "ONDO-MP-9901",
            order_id: "ord-1",
            created_at: "2026-12-30T10:00:00Z",
          },
        ],
      },
      "/api/v1/admin/shipping/local-partners": {
        items: [
          {
            partner_code: "simbi_logistics",
            display_name: "Simbi Logistics",
            enabled: false,
            routing_mode: "fallback",
            whatsapp_phone: "+2348091234567",
            support_phone: "+2348090001111",
            state: "Ondo",
            pricing_mode: "flat",
            flat_rate_minor: 150000,
            zones: [],
            default_eta: "Same day (2-5 hours)",
            updated_at: "2026-12-31T08:00:00Z",
          },
        ],
      },
    });
    renderAt("/orders");
    await waitFor(() => {
      expect(screen.getByText("Akure Fresh Foods")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Reissue rider link" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Mark delivered (support override)",
      }),
    );
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toHaveTextContent(
        "does not release payment — buyer receipt confirmation still applies",
      );
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(
      screen.getByRole("tab", { name: "Local dispatch partners" }),
    );
    await waitFor(() => {
      expect(screen.getByText("Simbi Logistics")).toBeInTheDocument();
    });
    expect(screen.getByText("+•••••••••4567")).toBeInTheDocument();
    expect(screen.queryByText("+2348091234567")).not.toBeInTheDocument();
    expect(screen.getByText("₦1,500.00 flat")).toBeInTheDocument();
  });
});
