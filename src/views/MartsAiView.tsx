import { Activity, AlertTriangle, Clock, ShieldCheck } from "lucide-react";
import { adminAiApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  useResource,
} from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

export function MartsAiView() {
  const r = useResource(adminAiApi.overview);
  const { hasPermission } = useAdmin();

  const activeRules = r.data
    ? r.data.rules.filter((rule) => !rule.revoked_at).length
    : 0;

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="AI Operations & Safety"
        title="Marts AI Assistant"
        description="Monitor live assistant throughput, provider availability, queued turns, and reviewed comparison rules."
      />

      {/* Daily Telemetry KPI Strip */}
      {r.loading ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="mp-card h-24 animate-pulse p-5"
              style={{ opacity: 0.7 }}
            />
          ))}
        </div>
      ) : r.error ? (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: "var(--red-soft)",
            borderColor: "var(--red)",
            color: "var(--red)",
          }}
        >
          {r.error}
        </div>
      ) : (
        r.data && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="mp-card p-5" style={{ boxShadow: "var(--card-shadow)" }}>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                <span>Calls today (UTC)</span>
                <Activity size={16} style={{ color: "var(--orange)" }} />
              </div>
              <div className="text-2xl font-extrabold mt-2 tabular-nums" style={{ color: "var(--ink)" }}>
                {r.data.today_invocations.toLocaleString("en-NG")}
              </div>
            </div>

            <div className="mp-card p-5" style={{ boxShadow: "var(--card-shadow)" }}>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                <span>Unavailable responses</span>
                <AlertTriangle size={16} style={{ color: r.data.today_unavailable > 0 ? "var(--red)" : "var(--green)" }} />
              </div>
              <div className="text-2xl font-extrabold mt-2 tabular-nums" style={{ color: "var(--ink)" }}>
                {r.data.today_unavailable.toLocaleString("en-NG")}
              </div>
            </div>

            <div className="mp-card p-5" style={{ boxShadow: "var(--card-shadow)" }}>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                <span>Queued turns</span>
                <Clock size={16} style={{ color: "var(--blue)" }} />
              </div>
              <div className="text-2xl font-extrabold mt-2 tabular-nums" style={{ color: "var(--ink)" }}>
                {r.data.queued_turns.toLocaleString("en-NG")}
              </div>
            </div>

            <div className="mp-card p-5" style={{ boxShadow: "var(--card-shadow)" }}>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--muted)" }}>
                <span>Active comparison rules</span>
                <ShieldCheck size={16} style={{ color: "var(--green)" }} />
              </div>
              <div className="text-2xl font-extrabold mt-2 tabular-nums" style={{ color: "var(--ink)" }}>
                {activeRules.toLocaleString("en-NG")}
              </div>
            </div>
          </section>
        )
      )}

      <ResourcePanel
        title="Comparison rules"
        subtitle="Reviewed canonical matching rules governing Marts AI product comparisons."
        load={async () => ({ items: (await adminAiApi.overview()).rules })}
        name={(row) => row.canonical_key}
        emptyMessage="No comparison rules configured."
        columns={[
          {
            label: "Product group",
            render: (row) => (
              <span className="font-mono text-xs font-bold" style={{ color: "var(--ink)" }}>
                {row.canonical_key}
              </span>
            ),
          },
          {
            label: "Condition",
            render: (row) => (
              <StatusPill label={row.condition_key} tone="neutral" />
            ),
          },
          {
            label: "Delivery basis",
            render: (row) => (
              <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                {row.delivery_basis_key}
              </span>
            ),
          },
          {
            label: "Expires",
            render: (row) => (
              <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                {date(row.expires_at)}
              </span>
            ),
          },
          {
            label: "Status",
            render: (row) => (
              <StatusPill
                label={row.revoked_at ? "Revoked" : "Active"}
                tone={row.revoked_at ? "red" : "green"}
              />
            ),
          },
        ]}
        actions={(row) =>
          hasPermission("catalog.manage") && !row.revoked_at
            ? [
                {
                  label: "Revoke rule",
                  destructive: true,
                  run: (_row, reason, client_id) =>
                    adminAiApi.revokeRule(row.id, {
                      reason,
                      client_id,
                      acknowledged: true,
                    }),
                },
              ]
            : []
        }
      />
    </div>
  );
}
