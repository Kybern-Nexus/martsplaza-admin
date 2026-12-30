import { Gift, Store, UserCheck } from "lucide-react";
import { adminBenefitsApi, adminStoresApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  useResource,
} from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

function BenefitsSummary() {
  const r = useResource(adminBenefitsApi.summary);
  const claimRate =
    r.data && r.data.total_waitlist > 0
      ? Math.round((r.data.claimed_waitlist / r.data.total_waitlist) * 100)
      : 0;

  return (
    <section
      className="mp-card p-5 space-y-4"
      style={{ boxShadow: "var(--card-shadow)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="mp-eyebrow">Early-Adopter Waiver Program</p>
          <h2 className="text-base font-extrabold mt-0.5" style={{ color: "var(--ink)" }}>
            Waitlist &amp; Launch Benefits
          </h2>
        </div>
        <StatusPill label="Automatic webhook sync" tone="brand" />
      </div>

      {r.loading ? (
        <div role="status" className="grid gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-xl animate-pulse"
              style={{ backgroundColor: "var(--paper)" }}
            />
          ))}
        </div>
      ) : r.error ? (
        <p
          role="alert"
          className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: "var(--red-soft)",
            borderColor: "var(--red)",
            color: "var(--red)",
          }}
        >
          {r.error}
        </p>
      ) : (
        r.data && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div
                className="rounded-xl border p-4"
                style={{ backgroundColor: "var(--paper)", borderColor: "var(--line)" }}
              >
                <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  <span>Total waitlist entries</span>
                  <Gift size={15} style={{ color: "var(--orange)" }} />
                </div>
                <div className="text-2xl font-extrabold mt-1.5 tabular-nums" style={{ color: "var(--ink)" }}>
                  {r.data.total_waitlist.toLocaleString("en-NG")}
                </div>
              </div>

              <div
                className="rounded-xl border p-4"
                style={{ backgroundColor: "var(--paper)", borderColor: "var(--line)" }}
              >
                <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  <span>Linked merchant accounts</span>
                  <UserCheck size={15} style={{ color: "var(--green)" }} />
                </div>
                <div className="text-2xl font-extrabold mt-1.5 tabular-nums" style={{ color: "var(--ink)" }}>
                  {r.data.claimed_waitlist.toLocaleString("en-NG")}
                </div>
              </div>

              <div
                className="rounded-xl border p-4"
                style={{ backgroundColor: "var(--paper)", borderColor: "var(--line)" }}
              >
                <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  <span>Conversion rate</span>
                  <Store size={15} style={{ color: "var(--blue)" }} />
                </div>
                <div className="text-2xl font-extrabold mt-1.5 tabular-nums" style={{ color: "var(--ink)" }}>
                  {claimRate}%
                </div>
              </div>
            </div>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Waitlist linkage tracks 30-day fee waiver eligibility only; commission
              rebates are settled separately after verified payment capture.
            </p>
          </>
        )
      )}
    </section>
  );
}

function storeStatusTone(status: string): "green" | "red" | "amber" | "neutral" {
  const s = status.toUpperCase();
  if (s === "ACTIVE" || s === "LIVE") return "green";
  if (s === "SUSPENDED" || s === "CLOSED") return "red";
  if (s === "PENDING" || s === "DRAFT") return "amber";
  return "neutral";
}

export function MerchantsView() {
  const { hasPermission, globalSearch } = useAdmin();

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Merchant Governance"
        title="Merchants & Stores"
        description="Manage store availability, order intake pauses, and waitlist launch benefit eligibility."
      />

      {hasPermission("benefits.manage", "stores.read") && <BenefitsSummary />}

      {hasPermission("stores.read", "stores.manage") && (
        <ResourcePanel
          key={globalSearch}
          title="Stores"
          subtitle="Suspend non-compliant stores or temporarily pause incoming orders."
          load={() => adminStoresApi.list(globalSearch)}
          name={(r) => r.store_name}
          emptyMessage="No stores match your current search."
          columns={[
            {
              label: "Store",
              render: (r) => (
                <div className="min-w-0">
                  <div className="font-bold" style={{ color: "var(--ink)" }}>
                    {r.store_name}
                  </div>
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    {r.location ?? "Location not provided"}
                  </div>
                </div>
              ),
            },
            {
              label: "Store status",
              render: (r) => (
                <StatusPill
                  label={r.store_status}
                  tone={storeStatusTone(r.store_status)}
                />
              ),
            },
            {
              label: "Order intake",
              render: (r) => (
                <StatusPill
                  label={r.accepting_orders ? "Accepting" : "Paused"}
                  tone={r.accepting_orders ? "green" : "amber"}
                />
              ),
            },
            {
              label: "Created",
              render: (r) => (
                <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                  {date(r.created_at)}
                </span>
              ),
            },
          ]}
          actions={(r) =>
            hasPermission("stores.manage")
              ? [
                  {
                    label:
                      r.store_status === "SUSPENDED" ? "Unsuspend" : "Suspend",
                    destructive: r.store_status !== "SUSPENDED",
                    run: (_row, reason) =>
                      r.store_status === "SUSPENDED"
                        ? adminStoresApi.unsuspend(r.id, reason)
                        : adminStoresApi.suspend(r.id, reason),
                  },
                  {
                    label: r.accepting_orders
                      ? "Pause orders"
                      : "Resume orders",
                    run: (_row, reason) =>
                      adminStoresApi.setAcceptingOrders(
                        r.id,
                        !r.accepting_orders,
                        reason,
                      ),
                  },
                ]
              : []
          }
        />
      )}
    </div>
  );
}
