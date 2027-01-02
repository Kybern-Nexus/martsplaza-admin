import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminLocalDispatchApi, resetCsrf } from "./client";

describe("adminLocalDispatchApi (PROD-002 Simbi Logistics)", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetCsrf();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("lists local dispatch partners via GET with credentials and no-store", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            partner_code: "simbi_logistics",
            display_name: "Simbi Logistics",
            enabled: false,
            routing_mode: "fallback",
            whatsapp_phone: null,
            support_phone: null,
            state: "Ondo",
            pricing_mode: "flat",
            flat_rate_minor: 150000,
            zones: [],
            default_eta: "Same day (2-5 hours)",
          },
        ],
      }),
    });

    const res = await adminLocalDispatchApi.listPartners();
    expect(res.items).toHaveLength(1);
    expect(res.items[0].partner_code).toBe("simbi_logistics");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/admin/shipping/local-partners");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("include");
    expect(init.cache).toBe("no-store");
  });

  it("updates a partner via PUT with CSRF token, reason, client_id, and acknowledged", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ csrf_token: "csrf-local-1" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          partner_code: "simbi_logistics",
          display_name: "Simbi Logistics",
          enabled: true,
          routing_mode: "primary",
          pricing_mode: "zone",
        }),
      });

    await adminLocalDispatchApi.updatePartner(
      "simbi_logistics",
      {
        enabled: true,
        routing_mode: "primary",
        whatsapp_phone: "+2348091234567",
        support_phone: "+2348090000001",
        pricing_mode: "zone",
        flat_rate_minor: null,
        zones: [
          {
            name: "Akure Central",
            match_keywords: ["alagbaka", "oba ile"],
            rate_minor: 120000,
            eta: "2-4 hours",
          },
        ],
        default_eta: "Same day",
      },
      "Approved Simbi rate sheet received",
      "11111111-1111-4111-8111-111111111111",
    );

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain(
      "/api/v1/admin/shipping/local-partners/simbi_logistics",
    );
    expect(init.method).toBe("PUT");
    expect((init.headers as Headers).get("X-CSRF-Token")).toBe("csrf-local-1");
    expect(JSON.parse(String(init.body))).toMatchObject({
      enabled: true,
      routing_mode: "primary",
      pricing_mode: "zone",
      flat_rate_minor: null,
      client_id: "11111111-1111-4111-8111-111111111111",
      reason: "Approved Simbi rate sheet received",
      acknowledged: true,
    });
  });

  it("reissues rider links via POST with CSRF token and audit payload", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ csrf_token: "csrf-local-2" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          booking_id: "b-1",
          rider_link: "https://martsplaza.com/dispatch/tok-new",
          expires_at: "2027-01-08T10:00:00Z",
        }),
      });

    const res = await adminLocalDispatchApi.reissueRiderLink(
      "b-1",
      "Merchant misplaced previous link",
      "22222222-2222-4222-8222-222222222222",
    );
    expect(res.rider_link).toBe("https://martsplaza.com/dispatch/tok-new");
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain("/api/v1/admin/shipping/bookings/b-1/rider-link");
    expect(init.method).toBe("POST");
    expect((init.headers as Headers).get("X-CSRF-Token")).toBe("csrf-local-2");
    expect(JSON.parse(String(init.body))).toEqual({
      client_id: "22222222-2222-4222-8222-222222222222",
      reason: "Merchant misplaced previous link",
      acknowledged: true,
    });
  });

  it("marks local shipment delivered via POST with CSRF token and audit payload", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ csrf_token: "csrf-local-3" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          booking_id: "b-2",
          status: "delivered",
          source: "admin_verified",
          escrow_released: false,
        }),
      });

    const res = await adminLocalDispatchApi.markLocalDelivered(
      "b-2",
      "Phone-verified delivery drop-off with store and buyer",
      "33333333-3333-4333-8333-333333333333",
    );
    expect(res.escrow_released).toBe(false);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain(
      "/api/v1/admin/shipping/bookings/b-2/local-delivered",
    );
    expect(init.method).toBe("POST");
    expect((init.headers as Headers).get("X-CSRF-Token")).toBe("csrf-local-3");
    expect(JSON.parse(String(init.body))).toEqual({
      client_id: "33333333-3333-4333-8333-333333333333",
      reason: "Phone-verified delivery drop-off with store and buyer",
      acknowledged: true,
    });
  });
});
