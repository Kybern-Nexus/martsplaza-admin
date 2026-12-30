import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminControlsApi, resetCsrf } from "./client";

describe("adminControlsApi (Section 2B endpoints)", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetCsrf();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("attaches X-CSRF-Token and cache: no-store on staff MFA reset", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ csrf_token: "csrf-test-token" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ user_id: "u1", mfa_reset: true, version: 2 }),
      });

    const result = await adminControlsApi.resetStaffMfa(
      "u1",
      "Lost phone verified out-of-band",
    );

    expect(result).toEqual({ user_id: "u1", mfa_reset: true, version: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain("/api/v1/admin/staff/u1/reset-mfa");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.cache).toBe("no-store");
    expect((init.headers as Headers).get("X-CSRF-Token")).toBe(
      "csrf-test-token",
    );
  });

  it("sends PATCH with permissions payload on editStaffPermissions", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ csrf_token: "csrf-2" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user_id: "u2",
          permissions: ["orders.read"],
          version: 3,
        }),
      });

    const res = await adminControlsApi.editStaffPermissions(
      "u2",
      ["orders.read"],
      "Narrow scope",
    );
    expect(res.permissions).toEqual(["orders.read"]);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain("/api/v1/admin/staff/u2/permissions");
    expect(init.method).toBe("PATCH");
  });

  it("supports unassigning a dispute with null staff_user_id", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ csrf_token: "csrf-3" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ case_id: "c1", staff_user_id: null }),
      });

    const res = await adminControlsApi.reassignDispute(
      "c1",
      null,
      "Return to queue",
    );
    expect(res.staff_user_id).toBeNull();
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({
      staff_user_id: null,
      acknowledged: true,
    });
  });

  it("builds bounded audit and ledger CSV export URLs", () => {
    expect(adminControlsApi.auditExportUrl(500)).toContain(
      "/api/v1/admin/audit/export?limit=500",
    );
    expect(adminControlsApi.ledgerExportUrl(250)).toContain(
      "/api/v1/admin/finance/ledger/export?limit=250",
    );
  });
});
