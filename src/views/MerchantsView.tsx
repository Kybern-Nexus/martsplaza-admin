import { adminStoresApi, adminBenefitsApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  useResource,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
function Benefits() {
  const r = useResource(adminBenefitsApi.summary);
  return (
    <section className="mp-card p-5">
      <h2 className="font-bold">Launch benefits</h2>
      {r.loading ? (
        <p role="status">Loading benefit summary…</p>
      ) : r.error ? (
        <p role="alert">{r.error}</p>
      ) : (
        r.data && (
          <p>
            {r.data.total_waitlist} waitlist entries · {r.data.claimed_waitlist}{" "}
            linked merchant accounts. This does not confirm that a commission
            rebate has been paid.
          </p>
        )
      )}
    </section>
  );
}
export function MerchantsView() {
  const { hasPermission, globalSearch } = useAdmin();
  return (
    <div className="space-y-6">
      <PageTitle
        title="Merchants & Stores"
        description="Manage store availability. Benefit and payment confirmations remain separate."
      />
      {hasPermission("stores.read", "stores.manage") && (
        <ResourcePanel
          key={globalSearch}
          title="Stores"
          load={() => adminStoresApi.list(globalSearch)}
          name={(r) => r.store_name}
          columns={[
            { label: "Store", render: (r) => r.store_name },
            { label: "Location", render: (r) => r.location ?? "Not provided" },
            { label: "Status", render: (r) => r.store_status },
            {
              label: "Orders",
              render: (r) => (r.accepting_orders ? "Accepting" : "Paused"),
            },
            { label: "Created", render: (r) => date(r.created_at) },
          ]}
          actions={(r) =>
            hasPermission("stores.manage")
              ? [
                  {
                    label:
                      r.store_status === "SUSPENDED" ? "Unsuspend" : "Suspend",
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
      {hasPermission("benefits.manage", "stores.read") && <Benefits />}
    </div>
  );
}
