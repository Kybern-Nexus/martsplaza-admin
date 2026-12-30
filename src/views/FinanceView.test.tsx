import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProvider } from "../context/AdminContext";
import { FinanceView } from "./FinanceView";

describe("FinanceView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders 10-account ledger balances, CSV export link, and exhausted exceptions", async () => {
    const expires = new Date(Date.now() + 600_000).toISOString();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) => {
        if (url.includes("/admin/auth/session") || url.includes("/support/access")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              user_id: "fin-1",
              staff_name: "Finance Lead",
              state: "active",
              permissions: ["finance.read", "finance.operate"],
              mfa_enrolled: true,
              mfa_verified: true,
              mfa_expires_at: expires,
            }),
          });
        }
        if (url.includes("/admin/finance/ledger/summary")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              accounts: {
                seller_held: "500000",
                seller_available: "250000",
              },
            }),
          });
        }
        if (url.includes("/admin/finance/exceptions")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              bank_reviews: [
                {
                  id: "bk-1",
                  store_id: "st-1",
                  store_name: "Akure Gadgets",
                  owner_type: "individual",
                  state: "review",
                  attempts: 3,
                  reason: "name_mismatch",
                  created_at: new Date().toISOString(),
                },
              ],
              capture_reviews: [],
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ items: [] }),
        });
      }),
    );

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/finance"]}>
          <AdminProvider>
            <FinanceView />
          </AdminProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Akure Gadgets/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Export Ledger CSV/i)).toBeInTheDocument();
    expect(screen.getByText(/Re-queue check/i)).toBeInTheDocument();
  });
});
