import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RefreshCw } from "lucide-react";
import {
  adminAiApi,
  adminAuditApi,
  adminBenefitsApi,
  adminOverviewApi,
} from "../api/client";
import { date, money } from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";

export function OverviewView() {
  const { setActiveSection, hasPermission } = useAdmin();

  const overviewQuery = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => adminOverviewApi.get(),
  });

  const canReadBenefits = hasPermission("benefits.manage", "stores.read");
  const benefitsQuery = useQuery({
    queryKey: ["admin-overview-benefits"],
    queryFn: () => adminBenefitsApi.summary(),
    enabled: canReadBenefits && !overviewQuery.isError,
  });

  const canReadAi = hasPermission("analytics.read", "catalog.read", "catalog.manage");
  const aiQuery = useQuery({
    queryKey: ["admin-overview-ai"],
    queryFn: () => adminAiApi.overview(),
    enabled: canReadAi && !overviewQuery.isError,
  });

  const canReadAudit = hasPermission("audit.read");
  const auditQuery = useQuery({
    queryKey: ["admin-overview-audit"],
    queryFn: () => adminAuditApi.list(),
    enabled: canReadAudit && !overviewQuery.isError,
  });

  const { data, isLoading, isError, error, refetch, isFetching, dataUpdatedAt } =
    overviewQuery;

  const avgOrderMinor =
    data?.gmv_minor != null && (data.paid_orders ?? 0) > 0
      ? (BigInt(data.gmv_minor) / BigInt(data.paid_orders)).toString()
      : null;

  const holdsCount = data?.attention?.open_finance_holds ?? 0;
  const disputesCount = data?.attention?.open_disputes ?? 0;
  const stuckReleases = data?.attention?.stuck_releases ?? 0;
  const stuckPayouts = data?.attention?.stuck_payouts ?? 0;

  const totalAttention = data?.attention
    ? holdsCount + disputesCount + stuckReleases + stuckPayouts
    : null;

  const lastSynced = dataUpdatedAt
    ? new Intl.DateTimeFormat("en-NG", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Lagos",
      }).format(new Date(dataUpdatedAt)) + " WAT"
    : null;

  const stuckTotal = stuckReleases + stuckPayouts;

  return (
    <div className="space-y-6">
      {/* Header Row matching Approved Design */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            className="text-2xl sm:text-3xl font-extrabold tracking-tight"
            style={{ color: "var(--ink)" }}
          >
            MartsPlaza Overview
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
            Live platform commerce pulse and items requiring verified staff action.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {lastSynced && (
            <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
              Last synced: {lastSynced}
            </span>
          )}
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mp-btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw size={13} className={isFetching ? "animate-spin" : ""} />
            <span>{isFetching ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </header>

      {isLoading ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="mp-card h-36 animate-pulse p-5"
              style={{ opacity: 0.7 }}
            />
          ))}
        </div>
      ) : isError ? (
        <div className="space-y-4">
          <div
            className="mp-card flex flex-wrap items-center justify-between gap-4 p-5"
            style={{
              borderColor: "var(--red)",
              backgroundColor: "var(--red-soft)",
            }}
          >
            <div className="space-y-1">
              <p className="text-sm font-bold" style={{ color: "var(--red)" }}>
                Live overview metrics are temporarily unavailable
              </p>
              <p role="alert" className="text-xs" style={{ color: "var(--muted)" }}>
                {error instanceof Error
                  ? error.message
                  : "Unable to load overview data. Never inferring zero balances."}
              </p>
            </div>
            <button
              type="button"
              className="mp-btn-secondary text-xs font-bold cursor-pointer"
              onClick={() => void refetch()}
            >
              Retry
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              "Paid order value",
              "Paid orders",
              "Active stores",
              "Registered buyers",
            ].map((label) => (
              <section key={label} className="mp-card p-5">
                <p
                  className="text-xs font-semibold"
                  style={{ color: "var(--muted)" }}
                >
                  {label}
                </p>
                <p
                  className="mt-2 text-xl font-extrabold"
                  style={{ color: "var(--muted)" }}
                >
                  — Unavailable
                </p>
              </section>
            ))}
          </div>
        </div>
      ) : (
        data && (
          <>
            {/* 4-Column Equal-Height KPI Row */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* 1. Featured Dark GMV Card */}
              <div
                className="mp-featured-card p-5 flex flex-col justify-between min-h-[148px]"
                style={{ boxShadow: "var(--card-shadow)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p
                    className="text-xs font-semibold leading-snug"
                    style={{ color: "var(--featured-muted)" }}
                  >
                    Paid Order Value (GMV)
                  </p>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                    style={{ backgroundColor: "#E1E28E", color: "#1A1A1A" }}
                  >
                    Live
                  </span>
                </div>

                <div className="mt-3">
                  <p className="text-2xl sm:text-[26px] font-extrabold tracking-tight tabular-nums leading-none">
                    {money(data.gmv_minor)}
                  </p>
                  <p
                    className="mt-2.5 text-xs"
                    style={{ color: "var(--featured-muted)" }}
                  >
                    <strong className="font-bold">
                      {(data.paid_orders ?? 0).toLocaleString("en-NG")}
                    </strong>{" "}
                    paid orders
                    {avgOrderMinor ? ` · ${money(avgOrderMinor)} avg` : ""}
                  </p>
                </div>
              </div>

              {/* 2. Active Stores */}
              <div
                className="mp-card p-5 flex flex-col justify-between min-h-[148px]"
                style={{ boxShadow: "var(--card-shadow)" }}
              >
                <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  Active Stores
                </p>
                <div>
                  <p className="text-3xl font-extrabold tracking-tight tabular-nums">
                    {(data.active_stores ?? 0).toLocaleString("en-NG")}
                  </p>
                  <p className="mt-2 text-xs font-medium" style={{ color: "var(--green)" }}>
                    Live marketplace storefronts
                  </p>
                </div>
              </div>

              {/* 3. Registered Buyers */}
              <div
                className="mp-card p-5 flex flex-col justify-between min-h-[148px]"
                style={{ boxShadow: "var(--card-shadow)" }}
              >
                <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  Registered Buyers
                </p>
                <div>
                  <p className="text-3xl font-extrabold tracking-tight tabular-nums">
                    {(data.total_buyers ?? 0).toLocaleString("en-NG")}
                  </p>
                  <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
                    Verified marketplace accounts
                  </p>
                </div>
              </div>

              {/* 4. Waitlist Waiver Cohort */}
              <div
                className="mp-card p-5 flex flex-col justify-between min-h-[148px]"
                style={{ boxShadow: "var(--card-shadow)" }}
              >
                <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  Waitlist Waiver Cohort
                </p>
                <div>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-extrabold tracking-tight tabular-nums">
                      {benefitsQuery.data?.claimed_waitlist != null
                        ? benefitsQuery.data.claimed_waitlist.toLocaleString("en-NG")
                        : "—"}
                    </p>
                    {benefitsQuery.data?.claimed_waitlist != null && (
                      <span
                        className="text-xs font-bold"
                        style={{ color: "var(--green)" }}
                      >
                        active 0%
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
                    {benefitsQuery.data?.total_waitlist != null
                      ? `30-day launch benefit · ${benefitsQuery.data.total_waitlist.toLocaleString("en-NG")} signups`
                      : "30-day launch benefit cohort"}
                  </p>
                </div>
              </div>
            </section>

            {/* 2-Column Main Operational Grid */}
            <section className="grid gap-6 lg:grid-cols-12 items-start">
              {/* Left (7 cols): Needs Staff Action */}
              <div
                className="lg:col-span-7 mp-card p-6 space-y-4"
                style={{ boxShadow: "var(--card-shadow)" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold" style={{ color: "var(--ink)" }}>
                      Needs Staff Action
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                      Prioritized operational queues — personal-case exclusions apply automatically.
                    </p>
                  </div>
                  {totalAttention !== null && (
                    <span
                      className="rounded-full px-3 py-1 text-xs font-bold tabular-nums"
                      style={{
                        backgroundColor:
                          totalAttention > 0 ? "var(--red-soft)" : "var(--green-soft)",
                        color: totalAttention > 0 ? "var(--red)" : "var(--green)",
                      }}
                    >
                      {totalAttention} open {totalAttention === 1 ? "item" : "items"}
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {/* Row 1: Financial Holds (highlighted red when > 0) */}
                  <div
                    className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
                    style={
                      holdsCount > 0
                        ? {
                            backgroundColor: "var(--red-soft)",
                            borderColor: "var(--red)",
                          }
                        : {
                            backgroundColor: "var(--paper)",
                            borderColor: "var(--line)",
                          }
                    }
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p
                        className="text-sm font-extrabold"
                        style={{
                          color: holdsCount > 0 ? "var(--red)" : "var(--ink)",
                        }}
                      >
                        {holdsCount} Provider-Evidence Financial{" "}
                        {holdsCount === 1 ? "Hold" : "Holds"}
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                        Requires fresh provider lookup via{" "}
                        <strong style={{ color: "var(--ink)" }}>
                          Recheck release evidence
                        </strong>{" "}
                        (no manual unhold).
                      </p>
                    </div>
                    {hasPermission("finance.read", "finance.operate") && (
                      <button
                        type="button"
                        onClick={() => setActiveSection("finance")}
                        className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer shrink-0 transition-colors"
                        style={
                          holdsCount > 0
                            ? {
                                backgroundColor: "var(--surface)",
                                borderColor: "var(--red)",
                                color: "var(--red)",
                              }
                            : {
                                backgroundColor: "var(--surface)",
                                borderColor: "var(--line-strong)",
                                color: "var(--ink)",
                              }
                        }
                      >
                        <span>Inspect hold</span>
                        <ArrowRight size={13} />
                      </button>
                    )}
                  </div>

                  {/* Row 2: Stuck Releases & Payouts */}
                  <div
                    className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      backgroundColor: "var(--paper)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                        {stuckTotal} Stuck Releases &amp; Payouts
                      </p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        {stuckReleases} release{" "}
                        {stuckReleases === 1 ? "intent" : "intents"} +{" "}
                        {stuckPayouts}{" "}
                        {stuckPayouts === 1 ? "payout" : "payouts"} awaiting
                        bounded provider lookup.
                      </p>
                    </div>
                    {hasPermission("finance.read", "finance.operate") && (
                      <button
                        type="button"
                        onClick={() => setActiveSection("finance")}
                        className="mp-btn-secondary text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Open Finance
                      </button>
                    )}
                  </div>

                  {/* Row 3: Open Disputes */}
                  <div
                    className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      backgroundColor: "var(--paper)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                        {disputesCount} Open Disputes &amp; Support Escalations
                      </p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        Active buyer and merchant claims awaiting adjudicator review.
                      </p>
                    </div>
                    {hasPermission("cases.read", "cases.triage", "cases.decide") && (
                      <button
                        type="button"
                        onClick={() => setActiveSection("disputes")}
                        className="mp-btn-secondary text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Triage queue
                      </button>
                    )}
                  </div>

                  {/* Row 4: Shipping & Order Operations */}
                  <div
                    className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      backgroundColor: "var(--paper)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                        Orders &amp; Shipping Exceptions
                      </p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        Refresh uncertain courier bookings or inspect paid order fulfilment.
                      </p>
                    </div>
                    {hasPermission("orders.read", "shipping.operate") && (
                      <button
                        type="button"
                        onClick={() => setActiveSection("orders")}
                        className="mp-btn-secondary text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        View shipping
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Right (5 cols): Marts AI & Platform Pulse + Recent Immutable Audit */}
              <div className="lg:col-span-5 space-y-6">
                {/* Marts AI & Platform Pulse */}
                <div
                  className="mp-card p-6 space-y-4"
                  style={{ boxShadow: "var(--card-shadow)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold" style={{ color: "var(--ink)" }}>
                      Marts AI &amp; Platform Pulse
                    </h2>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--green-soft)",
                        color: "var(--green)",
                      }}
                    >
                      Healthy
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className="rounded-xl border p-3.5"
                      style={{
                        backgroundColor: "var(--paper)",
                        borderColor: "var(--line)",
                      }}
                    >
                      <p className="text-[11px] font-semibold" style={{ color: "var(--muted)" }}>
                        Marts AI Turns (24h)
                      </p>
                      <p className="text-2xl font-extrabold mt-1.5 tabular-nums">
                        {aiQuery.data?.today_invocations != null
                          ? aiQuery.data.today_invocations.toLocaleString("en-NG")
                          : "—"}
                      </p>
                    </div>

                    <div
                      className="rounded-xl border p-3.5"
                      style={{
                        backgroundColor: "var(--paper)",
                        borderColor: "var(--line)",
                      }}
                    >
                      <p className="text-[11px] font-semibold" style={{ color: "var(--muted)" }}>
                        Waitlist Signups
                      </p>
                      <p className="text-2xl font-extrabold mt-1.5 tabular-nums">
                        {benefitsQuery.data?.total_waitlist != null
                          ? benefitsQuery.data.total_waitlist.toLocaleString("en-NG")
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recent Immutable Audit */}
                <div
                  className="mp-card p-6 space-y-4"
                  style={{ boxShadow: "var(--card-shadow)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold" style={{ color: "var(--ink)" }}>
                      Recent Immutable Audit
                    </h2>
                    {canReadAudit && (
                      <button
                        type="button"
                        onClick={() => setActiveSection("team")}
                        className="text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--orange)" }}
                      >
                        <span>View full log</span>
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </div>

                  {!canReadAudit ? (
                    <p className="text-xs" style={{ color: "var(--muted)" }}>
                      Audit log access requires <code>audit.read</code> permission.
                    </p>
                  ) : auditQuery.isLoading ? (
                    <div className="space-y-2.5">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="h-9 rounded-lg animate-pulse"
                          style={{ backgroundColor: "var(--paper)" }}
                        />
                      ))}
                    </div>
                  ) : auditQuery.data?.items?.length ? (
                    <ul className="divide-y" style={{ borderColor: "var(--line)" }}>
                      {auditQuery.data.items.slice(0, 4).map((entry) => (
                        <li
                          key={entry.id}
                          className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold" style={{ color: "var(--ink)" }}>
                              {entry.operator_ref}
                            </span>{" "}
                            <span style={{ color: "var(--muted)" }}>
                              {entry.event.replace(/\./g, " ")}
                            </span>
                          </div>
                          <span
                            className="shrink-0 text-[11px] tabular-nums"
                            style={{ color: "var(--muted)" }}
                          >
                            {date(entry.occurred_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs" style={{ color: "var(--muted)" }}>
                      No recent staff audit entries recorded yet.
                    </p>
                  )}
                </div>
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
