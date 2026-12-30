import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

describe("Admin Router & RBAC Guards", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows AuthView when staff session is unauthenticated", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ detail: "Authentication required" }),
      }),
    );
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/finance"]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /sign in to admin portal/i }),
      ).toBeInTheDocument();
    });
  });

  it("redirects unauthorized route (/finance) to the staff member's first allowed section", async () => {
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
              user_id: "staff-1",
              staff_name: "Order Ops",
              state: "active",
              permissions: ["orders.read"],
              mfa_enrolled: true,
              mfa_verified: true,
              mfa_expires_at: expires,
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
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText(/Orders & Deliveries/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Finance & Payouts/i)).not.toBeInTheDocument();
  });
});
