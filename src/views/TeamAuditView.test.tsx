import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProvider } from "../context/AdminContext";
import { TeamAuditView } from "./TeamAuditView";

describe("TeamAuditView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders Reset MFA, Edit permissions, Announcements composer, and Audit CSV export for staff.manage", async () => {
    const expires = new Date(Date.now() + 600_000).toISOString();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) => {
        if (url.includes("/admin/auth/session") || url.includes("/support/access")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              user_id: "super-1",
              staff_name: "Super Admin",
              state: "active",
              permissions: ["staff.read", "staff.manage", "audit.read"],
              mfa_enrolled: true,
              mfa_verified: true,
              mfa_expires_at: expires,
            }),
          });
        }
        if (url.includes("/admin/staff")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              items: [
                {
                  user_id: "staff-2",
                  name: "Support Agent",
                  email_masked: "s***@martsplaza.com",
                  state: "active",
                  permissions: ["orders.read"],
                  version: 1,
                },
              ],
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
        <MemoryRouter initialEntries={["/team"]}>
          <AdminProvider>
            <TeamAuditView />
          </AdminProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Support Agent/i)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: /Platform Announcements/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Export Audit CSV/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reset MFA/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Edit permissions/i }),
    ).toBeInTheDocument();
  });
});
