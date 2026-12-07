import { adminAiApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  useResource,
  date,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
export function MartsAiView() {
  const r = useResource(adminAiApi.overview),
    { hasPermission } = useAdmin();
  return (
    <div className="space-y-6">
      <PageTitle
        title="Marts AI Assistant"
        description="Current usage and reviewed product comparison rules."
      />
      {r.loading ? (
        <p role="status">Loading Marts usage…</p>
      ) : r.error ? (
        <p role="alert">{r.error}</p>
      ) : (
        r.data && (
          <section className="mp-card p-5">
            <p>
              Today (UTC): {r.data.today_invocations} calls ·{" "}
              {r.data.today_unavailable} unavailable · {r.data.queued_turns}{" "}
              queued turns.
            </p>
          </section>
        )
      )}
      <ResourcePanel
        title="Comparison rules"
        load={async () => ({ items: (await adminAiApi.overview()).rules })}
        name={(r) => r.canonical_key}
        columns={[
          { label: "Product group", render: (r) => r.canonical_key },
          { label: "Condition", render: (r) => r.condition_key },
          { label: "Delivery basis", render: (r) => r.delivery_basis_key },
          { label: "Expires", render: (r) => date(r.expires_at) },
          {
            label: "Status",
            render: (r) => (r.revoked_at ? "Revoked" : "Active"),
          },
        ]}
        actions={(r) =>
          hasPermission("catalog.manage") && !r.revoked_at
            ? [
                {
                  label: "Revoke rule",
                  run: (_row, reason, client_id) =>
                    adminAiApi.revokeRule(r.id, {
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
