import { adminOrdersApi, adminShippingApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

function orderStatusTone(status: string): "green" | "amber" | "red" | "blue" | "neutral" {
  const s = status.toLowerCase();
  if (s === "paid" || s === "completed" || s === "delivered") return "green";
  if (s === "payment_pending" || s === "unpaid" || s === "in_transit") return "amber";
  if (s === "refund_required" || s === "cancelled" || s === "expired") return "red";
  if (s === "refunded") return "blue";
  return "neutral";
}

function shippingTone(state: string): "green" | "amber" | "red" | "blue" | "neutral" {
  const s = state.toLowerCase();
  if (s.includes("deliver") || s.includes("confirm")) return "green";
  if (s.includes("fail") || s.includes("cancel") || s.includes("error")) return "red";
  if (s.includes("pending") || s.includes("wait") || s.includes("hold")) return "amber";
  return "blue";
}

export function OrdersView() {
  const { hasPermission, globalSearch } = useAdmin();

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Order & Fulfilment Operations"
        title="Orders & Deliveries"
        description="Monitor marketplace orders, fulfilment methods, and courier shipping exceptions."
      />

      {hasPermission("orders.read") && (
        <ResourcePanel
          key={globalSearch}
          title="Orders"
          subtitle="Live checkout and paid orders across all stores."
          load={() => adminOrdersApi.list(globalSearch)}
          name={(r) => r.reference}
          emptyMessage="No orders match your current search."
          columns={[
            {
              label: "Order Ref",
              render: (r) => (
                <span className="font-mono text-xs font-bold" style={{ color: "var(--ink)" }}>
                  {r.reference}
                </span>
              ),
            },
            {
              label: "Store",
              render: (r) => (
                <span className="font-semibold" style={{ color: "var(--ink)" }}>
                  {r.store_name}
                </span>
              ),
            },
            {
              label: "Status",
              render: (r) => (
                <StatusPill
                  label={r.status.replace(/_/g, " ")}
                  tone={orderStatusTone(r.status)}
                />
              ),
            },
            {
              label: "Total",
              align: "right",
              render: (r) => (
                <span className="font-bold tabular-nums" style={{ color: "var(--ink)" }}>
                  {money(r.known_total_minor)}
                </span>
              ),
            },
            {
              label: "Fulfilment",
              render: (r) => (
                <StatusPill
                  label={r.method ? r.method.replace(/_/g, " ") : "Not confirmed"}
                  tone={r.method ? "neutral" : "amber"}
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
        />
      )}

      {hasPermission("shipping.operate", "orders.read") && (
        <ResourcePanel
          title="Shipping exceptions"
          subtitle="Refresh live courier tracking or request carrier booking cancellation."
          load={adminShippingApi.listExceptions}
          name={(r) => `${r.store_name} shipment`}
          emptyMessage="No active shipping exceptions right now."
          columns={[
            {
              label: "Store",
              render: (r) => (
                <span className="font-bold" style={{ color: "var(--ink)" }}>
                  {r.store_name}
                </span>
              ),
            },
            {
              label: "Shipment state",
              render: (r) => (
                <StatusPill
                  label={r.state.replace(/_/g, " ")}
                  tone={shippingTone(r.state)}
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
