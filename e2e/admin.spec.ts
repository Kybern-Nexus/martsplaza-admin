import { test, expect, type Page } from "@playwright/test";
const expires = () => new Date(Date.now() + 600_000).toISOString();
async function backend(
  page: Page,
  permissions: string[],
  options: { authenticated?: boolean; outage?: boolean } = {},
) {
  const calls: {
    path: string;
    method: string;
    body: Record<string, unknown> | null;
  }[] = [];
  let authenticated = options.authenticated ?? false;
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    calls.push({ path, method: req.method(), body });
    if (path === "/api/v1/admin/auth/csrf")
      return route.fulfill({ json: { csrf_token: "a".repeat(64) } });
    if (path === "/api/v1/admin/auth/login") {
      authenticated = true;
      return route.fulfill({ json: { message: "Signed in" } });
    }
    if (path === "/api/v1/admin/auth/logout") {
      authenticated = false;
      return route.fulfill({ json: { message: "Signed out" } });
    }
    if (path === "/api/v1/admin/auth/refresh")
      return route.fulfill({
        status: 401,
        json: { detail: "Authentication required" },
      });
    if (path === "/api/v1/admin/auth/session")
      return authenticated
        ? route.fulfill({
            json: {
              user_id: "synthetic-staff",
              staff_name: "Synthetic Finance Reviewer",
              state: "active",
              permissions,
              mfa_verified: true,
              mfa_expires_at: expires(),
            },
          })
        : route.fulfill({
            status: 401,
            json: { detail: "Authentication required" },
          });
    if (path === "/api/v1/admin/analytics/overview")
      return options.outage
        ? route.fulfill({
            status: 503,
            json: { detail: "Service unavailable" },
          })
        : route.fulfill({
            json: {
              paid_orders: 2,
              gmv_minor: "123456",
              active_stores: 1,
              total_buyers: 2,
              attention: {
                open_finance_holds: 0,
                stuck_releases: 0,
                stuck_payouts: 0,
                open_disputes: 0,
              },
            },
          });
    if (path === "/api/v1/admin/catalog/products")
      return route.fulfill({
        json: {
          items: [
            {
              id: "product-secret-internal",
              name: "Daily Body Lotion",
              store_name: "Synthetic merchant",
              category: "Beauty",
              state: "archived",
              asking_price_minor: "750000",
              created_at: expires(),
            },
          ],
        },
      });
    if (path.endsWith("/restore"))
      return route.fulfill({ json: { state: "published" } });
    return route.fulfill({ json: { items: [] } });
  });
  return calls;
}

test("real finance reader retains identity and permissions, and logout reaches server", async ({
  page,
}) => {
  const calls = await backend(page, ["finance.read"]);
  await page.addInitScript(() => {
    localStorage.setItem(
      "martsplaza-admin-state-v2",
      JSON.stringify({
        staff: [{ id: "stf-1", role: "Super Admin", password: "prototype" }],
      }),
    );
    sessionStorage.setItem("martsplaza-admin-session-id-v2", "stf-1");
  });
  await page.goto("/");
  await page.getByLabel("Work email").fill("reviewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("SyntheticPassword!");
  await page
    .getByRole("button", { name: "Continue to verification", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "MartsPlaza Overview" }),
  ).toBeVisible();
  await expect(
    page.getByText("Synthetic Finance Reviewer").first(),
  ).toBeVisible();
  await expect(page.getByText("Seeded Super Admin")).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("button", { name: "Team & Activity Log" }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("button", { name: "Buyers (Users)" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("martsplaza-admin-state-v2"),
    ),
  ).toBeNull();
  await page.getByRole("button", { name: "Sign Out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Staff sign in" }),
  ).toBeVisible();
  expect(
    calls.some(
      (c) => c.path === "/api/v1/admin/auth/logout" && c.method === "POST",
    ),
  ).toBeTruthy();
});

test("failed overview is explicit and never falls back to fabricated balances", async ({
  page,
}) => {
  await backend(page, ["finance.read"], { authenticated: true, outage: true });
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText("Service unavailable");
  await expect(
    page.getByRole("heading", { name: "Paid order value" }),
  ).toHaveCount(0);
  await expect(page.getByText("Held in Escrow", { exact: true })).toHaveCount(
    0,
  );
});

test("restore sends a command ID only after reason and confirmation", async ({
  page,
}) => {
  const calls = await backend(page, ["catalog.read", "catalog.manage"], {
    authenticated: true,
  });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Admin sections" })
    .getByRole("button", { name: "Products & Reviews" })
    .click();
  await expect(page.getByText("Daily Body Lotion")).toBeVisible();
  await expect(
    page.getByText("product-secret-internal", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Restore", exact: true }),
  ).toBeDisabled();
  await dialog.getByRole("textbox").fill("Corrected catalog listing verified");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const request = calls.find((c) => c.path.endsWith("/restore"));
  expect(request?.body?.client_id).toMatch(/^[a-f0-9-]{36}$/);
  expect(request?.body?.acknowledged).toBe(true);
});

test("financial holds have no manual release control; recovery command retries keep their ID", async ({
  page,
}) => {
  await backend(page, ["finance.read", "finance.operate"], {
    authenticated: true,
  });
  let attempts = 0;
  const ids: string[] = [];
  await page.route("**/api/v1/admin/finance/cases", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "internal-case",
            store_name: "Care Store",
            target_kind: "payout",
            reason: "provider_conflict",
            state: "held",
            financial_hold: true,
            revision: 0,
            created_at: expires(),
          },
        ],
      },
    }),
  );
  await page.route("**/api/v1/admin/finance/releases", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "internal-release",
            order_reference: "MP-TEST-1",
            store_name: "Care Store",
            amount_minor: "980000",
            state: "needs_review",
            reason: "lookup_budget_exhausted",
            revision: 3,
          },
        ],
      },
    }),
  );
  await page.route(
    "**/api/v1/admin/finance/releases/*/resume-lookup",
    (route) => {
      ids.push(route.request().postDataJSON().client_id);
      attempts++;
      return attempts === 1
        ? route.fulfill({
            status: 503,
            json: { detail: "Please retry verification" },
          })
        : route.fulfill({ json: { state: "pending" } });
    },
  );
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Admin sections" })
    .getByRole("button", { name: "Finance & Payouts" })
    .click();
  await expect(
    page.getByText("Held — reconcile provider evidence"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close review case" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Resume verification", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("Provider lookup reviewed for retry");
  await dialog.getByRole("checkbox").check();
  await dialog
    .getByRole("button", { name: "Resume verification", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Please retry verification",
  );
  await dialog
    .getByRole("button", { name: "Resume verification", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

test("invited staff enroll and pass real MFA contract before entering workspace", async ({
  page,
}) => {
  await backend(page, ["finance.read"], { authenticated: true });
  let verified = false;
  await page.route("**/api/v1/admin/auth/session", (route) =>
    route.fulfill({
      json: {
        user_id: "synthetic-staff",
        staff_name: "Invited Staff",
        state: verified ? "active" : "invited",
        permissions: ["finance.read"],
        mfa_verified: verified,
        mfa_expires_at: verified ? expires() : null,
      },
    }),
  );
  await page.route("**/api/v1/admin/auth/mfa/enroll", (route) =>
    route.fulfill({
      json: {
        secret: "JBSWY3DPEHPK3PXP",
        authenticator_uri: "otpauth://totp/Synthetic?secret=JBSWY3DPEHPK3PXP",
      },
    }),
  );
  await page.route("**/api/v1/admin/auth/mfa/verify", (route) => {
    if (route.request().postDataJSON().code !== "123456")
      return route.fulfill({
        status: 403,
        json: { detail: "Invalid authenticator code" },
      });
    verified = true;
    return route.fulfill({ json: { mfa_verified: true } });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Verify staff access" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "MartsPlaza Overview" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Set up authenticator", exact: true })
    .click();
  await expect(page.getByText("JBSWY3DPEHPK3PXP")).toBeVisible();
  await page
    .getByLabel("6-digit authenticator code", { exact: true })
    .fill("000000");
  await page.getByRole("button", { name: "Verify and open dashboard" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Invalid authenticator code",
  );
  await page
    .getByLabel("6-digit authenticator code", { exact: true })
    .fill("123456");
  await page.getByRole("button", { name: "Verify and open dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "MartsPlaza Overview" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("JBSWY3DPEHPK3PXP");
});

test("failed server logout remains explicit and keeps the staff session visible", async ({
  page,
}) => {
  await backend(page, ["finance.read"], { authenticated: true });
  await page.route("**/api/v1/admin/auth/logout", (route) =>
    route.fulfill({
      status: 503,
      json: { detail: "Sign-out temporarily unavailable. Retry." },
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "MartsPlaza Overview" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign Out", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Sign-out temporarily unavailable. Retry.",
  );
  await expect(
    page.getByRole("heading", { name: "MartsPlaza Overview" }),
  ).toBeVisible();
});

test("held release recheck preserves the hold on inconclusive evidence and resolves only from the server", async ({
  page,
}) => {
  await backend(page, ["finance.read", "finance.operate"], {
    authenticated: true,
  });
  let held = true;
  let checks = 0;
  await page.route("**/api/v1/admin/finance/cases", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "private-case",
            store_name: "Care Store",
            target_kind: "release",
            reason: "release_booking_blocked",
            state: held ? "open" : "resolved",
            financial_hold: held,
            revision: held ? 2 : 3,
            created_at: expires(),
          },
        ],
      },
    }),
  );
  await page.route(
    "**/api/v1/admin/finance/cases/*/reconcile-release",
    (route) => {
      expect(route.request().postDataJSON().expected_revision).toBe(2);
      checks++;
      if (checks === 1)
        return route.fulfill({
          json: { status: "review_required", changed: false },
        });
      held = false;
      return route.fulfill({
        json: { status: "resolved", changed: true, outcome: "already_booked" },
      });
    },
  );
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Admin sections" })
    .getByRole("button", { name: "Finance & Payouts" })
    .click();
  await page
    .getByRole("button", { name: "Recheck release evidence", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await dialog
    .getByRole("textbox")
    .fill("Verify the already booked provider credit");
  await dialog.getByRole("checkbox").check();
  await dialog
    .getByRole("button", { name: "Recheck release evidence", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "The financial hold remains in place",
  );
  await expect(
    page.getByText("Held — reconcile provider evidence"),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await page
    .getByRole("button", { name: "Recheck release evidence", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByRole("textbox")
    .fill("Provider evidence now available for recheck");
  await dialog.getByRole("checkbox").check();
  await dialog
    .getByRole("button", { name: "Recheck release evidence", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("No hold", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Recheck release evidence", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("private-case");
});
