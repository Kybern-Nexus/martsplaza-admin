import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";

function renderApp(initialPath = "/") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Separated Admin Sign-In and MFA Verification Flow", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows only the Sign-In screen (no TOTP controls or step tabs) when unauthenticated", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ detail: "Authentication required" }),
      }),
    );

    renderApp("/overview");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /sign in to admin portal/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/6-digit authentication code/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/1\. Staff Password/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2\. Local TOTP MFA/i)).not.toBeInTheDocument();
  });

  it("shows only the dedicated MFA verification screen after password sign-in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          user_id: "staff-1",
          staff_name: "Adaeze Ops",
          state: "active",
          permissions: ["orders.read"],
          mfa_enrolled: true,
          mfa_verified: false,
          mfa_expires_at: null,
        }),
      }),
    );

    renderApp("/overview");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /two-factor verification/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Adaeze Ops")).toBeInTheDocument();
    expect(screen.getByLabelText(/6-digit authentication code/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/work email/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^password$/i)).not.toBeInTheDocument();
  });

  it("shows first-time authenticator setup for invited staff before asking for a code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          user_id: "staff-2",
          staff_name: "New Operator",
          state: "invited",
          permissions: ["orders.read"],
          mfa_enrolled: false,
          mfa_verified: false,
          mfa_expires_at: null,
        }),
      }),
    );

    renderApp("/overview");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /set up two-factor authentication/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /generate authenticator qr/i }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/6-digit authentication code/i)).not.toBeInTheDocument();
  });
});
