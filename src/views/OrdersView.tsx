import { adminOrdersApi, adminShippingApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
export function OrdersView() {
  const { hasPermission, globalSearch } = useAdmin();
  return (
    <div className="space-y-6">
      <PageTitle
        title="Orders & Deliveries"
        description="Current orders and shipping exceptions across the marketplace."
      />
      {hasPermission("orders.read") && (
        <ResourcePanel
          key={globalSearch}
          title="Orders"
          load={() => adminOrdersApi.list(globalSearch)}
          name={(r) => r.reference}
          columns={[
            { label: "Order", render: (r) => r.reference },
            { label: "Store", render: (r) => r.store_name },
            { label: "Status", render: (r) => r.status },
            { label: "Total", render: (r) => money(r.known_total_minor) },
            { label: "Fulfilment", render: (r) => r.method ?? "Not confirmed" },
            { label: "Created", render: (r) => date(r.created_at) },
          ]}
        />
      )}
      {hasPermission("shipping.operate", "orders.read") && (
        <ResourcePanel
          title="Shipping exceptions"
          load={adminShippingApi.listExceptions}
          name={(r) => `${r.store_name} shipment`}
          columns={[
            { label: "Store", render: (r) => r.store_name },
            { label: "Status", render: (r) => r.state },
            { label: "Created", render: (r) => date(r.created_at) },
          ]}
          actions={(r) =>
            hasPermission("shipping.operate")
              ? [
                  {
                    label: "Refresh tracking",
                    run: (_row, reason, client_id) =>
                      adminShippingApi.refreshBooking(r.id, {
                        client_id,
                        reason,
                        acknowledged: true,
                      }),
                  },
                  {
                    label: "Request cancellation",
                    destructive: true,
                    run: async (_row, reason, client_id) => {
                      const result = await adminShippingApi.cancelBooking(
                        r.id,
                        { client_id, reason, acknowledged: true },
                      );
                      if (!["confirmed", "waiting"].includes(result.outcome))
                        throw Error(
                          "Cancellation is not confirmed. The shipment remains subject to its current status.",
                        );
                    },
                  },
                ]
              : []
          }
        />
      )}
    </div>
  );
}
