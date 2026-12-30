import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";

function mockAuthenticatedFetch(routes: Record<string, unknown>) {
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
            permissions: [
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
            mfa_enrolled: true,
            mfa_verified: true,
            mfa_expires_at: expires,
          }),
        });
      }
      for (const [pattern, body] of Object.entries(routes)) {
        if (url.includes(pattern)) {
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
});
