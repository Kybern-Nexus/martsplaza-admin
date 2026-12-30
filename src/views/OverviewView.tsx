import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Landmark,
  Package,
  RefreshCw,
  Scale,
  ShieldAlert,
  Store,
  Users,
} from "lucide-react";
import { adminOverviewApi } from "../api/client";
import { PageTitle, money } from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";

export function OverviewView() {
  const { setActiveSection, hasPermission } = useAdmin();
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => adminOverviewApi.get(),
  });

  const attentionItems = [
    {
      label: "Provider-evidence holds",
      value: data?.attention.open_finance_holds,
      icon: <ShieldAlert size={18} />,
      action: () => setActiveSection("finance"),
      allowed: hasPermission("finance.read", "finance.operate"),
    },
    {
      label: "Open disputes",
      value: data?.attention.open_disputes,
      icon: <Scale size={18} />,
      action: () => setActiveSection("disputes"),
      allowed: hasPermission("cases.read", "cases.triage", "cases.decide"),
    },
    {
      label: "Releases needing review",
      value: data?.attention.stuck_releases,
      icon: <Landmark size={18} />,
      action: () => setActiveSection("finance"),
      allowed: hasPermission("finance.read", "finance.operate"),
    },
    {
      label: "Payouts needing review",
      value: data?.attention.stuck_payouts,
      icon: <AlertTriangle size={18} />,
      action: () => setActiveSection("finance"),
      allowed: hasPermission("finance.read", "finance.operate"),
    },
  ];

  const totalAttention = data
    ? data.attention.open_finance_holds +
      data.attention.open_disputes +
      data.attention.stuck_releases +
      data.attention.stuck_payouts
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle
          title="Executive Overview"
          description="Live marketplace GMV, active store pulse, and operational items requiring human judgment."
        />
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="mp-btn-secondary inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          {isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {isLoading ? (
        <div
          role="status"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="mp-card h-28 animate-pulse p-5"
              style={{ opacity: 0.7 }}
            />
          ))}
        </div>
      ) : isError ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="mp-card flex flex-wrap items-center justify-between gap-4 p-5"
            style={{
              borderColor: "var(--red)",
              backgroundColor: "var(--red-soft)",
            }}
          >
            <div className="space-y-1">
              <p
                className="text-sm font-bold"
                style={{ color: "var(--red)" }}
              >
                Live overview metrics are temporarily unavailable
              </p>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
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
            {/* Featured Hero GMV + Marketplace Pulse */}
            <div className="grid gap-4 lg:grid-cols-3">
              <section
                className="mp-featured-card p-6 lg:col-span-2 flex flex-col justify-between gap-4"
                aria-label="Paid order value summary"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: "#e1e28e" }}
                  >
                    Gross Merchandise Volume
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "rgba(149, 215, 175, 0.16)",
                      color: "#95d7af",
                    }}
                  >
                    Live Ledger-Backed
                  </span>
                </div>
                <div>
                  <p className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                    {money(data.gmv_minor)}
                  </p>
                  <p
                    className="mt-1.5 text-sm"
                    style={{ color: "var(--featured-muted)" }}
                  >
                    Across{" "}
                    <strong className="text-white tabular-nums">
                      {data.paid_orders.toLocaleString()}
                    </strong>{" "}
                    confirmed paid orders
                  </p>
                </div>
              </section>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <section className="mp-card p-5 flex items-center justify-between">
                  <div>
                    <p
                      className="text-xs font-semibold"
                      style={{ color: "var(--muted)" }}
                    >
                      Active stores
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">
                      {data.active_stores.toLocaleString()}
                    </p>
                  </div>
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: "var(--peach)",
                      color: "var(--orange)",
                    }}
                  >
                    <Store size={20} />
                  </div>
                </section>
                <section className="mp-card p-5 flex items-center justify-between">
                  <div>
                    <p
                      className="text-xs font-semibold"
                      style={{ color: "var(--muted)" }}
                    >
                      Registered buyers
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">
                      {data.total_buyers.toLocaleString()}
                    </p>
                  </div>
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: "var(--blue-soft)",
                      color: "var(--blue)",
                    }}
                  >
                    <Users size={20} />
                  </div>
                </section>
              </div>
            </div>

            {/* Operational Attention Queue */}
            <section className="space-y-3" aria-label="Operational attention">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold">
                    Items requiring human review
                  </h2>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    {totalAttention === 0
                      ? "All automated queues are clear."
                      : `${totalAttention} active item${totalAttention === 1 ? "" : "s"} awaiting staff attention.`}
                  </p>
                </div>
                <Package size={16} style={{ color: "var(--muted)" }} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {attentionItems.map((item) => {
                  const hasCount = (item.value ?? 0) > 0;
                  return (
                    <div
                      key={item.label}
                      className="mp-card p-5 flex flex-col justify-between gap-3"
                      style={{
                        borderColor: hasCount ? "var(--orange)" : "var(--line)",
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="text-xs font-bold"
                          style={{ color: "var(--muted)" }}
                        >
                          {item.label}
                        </span>
                        <span
                          style={{
                            color: hasCount ? "var(--orange)" : "var(--muted)",
                          }}
                        >
                          {item.icon}
                        </span>
                      </div>
                      <div className="flex items-end justify-between">
                        <p className="text-2xl font-extrabold tabular-nums">
                          {item.value ?? "—"}
                        </p>
                        {item.allowed && (
                          <button
                            type="button"
                            onClick={item.action}
                            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
                            style={{ color: "var(--orange)" }}
                          >
                            Review <ArrowRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
