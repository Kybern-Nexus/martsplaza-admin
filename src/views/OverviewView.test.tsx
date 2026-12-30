import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProvider } from "../context/AdminContext";
import { OverviewView } from "./OverviewView";

function renderOverview(fetchImpl: ReturnType<typeof vi.fn>) {
  vi.stubGlobal("fetch", fetchImpl);
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/overview"]}>
        <AdminProvider>
          <OverviewView />
        </AdminProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("OverviewView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders live GMV, orders, stores, buyers, and attention metrics", async () => {
    const expires = new Date(Date.now() + 600_000).toISOString();
    renderOverview(
      vi.fn().mockImplementation((url: string) => {
        if (url.includes("/admin/auth/session") || url.includes("/support/access")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              user_id: "u1",
              staff_name: "Exec Admin",
              state: "active",
              permissions: ["analytics.read", "finance.read", "cases.read"],
              mfa_enrolled: true,
              mfa_verified: true,
              mfa_expires_at: expires,
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            paid_orders: 42,
            gmv_minor: "125000000",
            active_stores: 12,
            total_buyers: 340,
            attention: {
              open_finance_holds: 2,
              open_disputes: 1,
              stuck_releases: 0,
              stuck_payouts: 0,
            },
          }),
        });
      }),
    );

    await waitFor(() => {
      expect(screen.getByText(/₦1,250,000/)).toBeInTheDocument();
    });
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("340")).toBeInTheDocument();
    expect(screen.getByText(/3 active items awaiting staff attention/i)).toBeInTheDocument();
  });

  it("shows — Unavailable (and never ₦0) when overview API fails", async () => {
    renderOverview(
      vi.fn().mockImplementation((url: string) => {
        if (url.includes("/admin/analytics/overview")) {
          return Promise.resolve({
            ok: false,
            status: 503,
            json: async () => ({ detail: "Analytics temporarily offline" }),
          });
        }
        return Promise.resolve({
          ok: false,
          status: 401,
          json: async () => ({ detail: "Unauthenticated" }),
        });
      }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getAllByText("— Unavailable").length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByText(/₦0/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});
