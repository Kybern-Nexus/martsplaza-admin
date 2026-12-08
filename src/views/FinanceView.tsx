import { adminFinanceApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
export function FinanceView() {
  const { hasPermission } = useAdmin();
  return (
    <div className="space-y-6">
      <PageTitle
        title="Finance, Payouts & Refunds"
        description="Provider-backed release and payout records. Staff actions cannot declare money paid or clear provider-evidence holds."
      />
      <ResourcePanel
        title="Finance cases"
        load={() => adminFinanceApi.listCases(false)}
        name={(r) => `${r.store_name} ${r.target_kind} case`}
        columns={[
          { label: "Store", render: (r) => r.store_name },
          { label: "Type", render: (r) => r.target_kind },
          { label: "Reason", render: (r) => r.reason },
          { label: "State", render: (r) => r.state },
          {
            label: "Provider hold",
            render: (r) =>
              r.financial_hold
                ? "Held — reconcile provider evidence"
                : "No hold",
          },
          { label: "Opened", render: (r) => date(r.created_at) },
        ]}
        actions={(r) => {
          if (r.state === "resolved") return [];
          if (r.financial_hold && hasPermission("finance.reconcile")) {
            return [
              {
                label: "Reconcile & clear hold",
                run: (_row, reason, id) =>
                  adminFinanceApi.resolveCase(r.id, r.revision, reason, id),
              },
            ];
          }
          if (!r.financial_hold && hasPermission("finance.operate")) {
            return [
              {
                label: "Close review case",
                run: (_row, reason, id) =>
                  adminFinanceApi.resolveCase(r.id, r.revision, reason, id),
              },
            ];
          }
          return [];
        }}
      />
      {hasPermission("finance.read", "finance.operate") && (
        <>
          <ResourcePanel
            title="Seller releases"
            load={adminFinanceApi.listReleases}
            name={(r) => `${r.order_reference} at ${r.store_name}`}
            columns={[
              { label: "Order", render: (r) => r.order_reference },
              { label: "Store", render: (r) => r.store_name },
              { label: "Amount", render: (r) => money(r.amount_minor) },
              { label: "State", render: (r) => r.state },
              { label: "Reason", render: (r) => r.reason ?? "None" },
            ]}
            actions={(r) =>
              hasPermission("finance.operate") &&
              ["needs_review", "pending"].includes(r.state)
                ? [
                    {
                      label: "Resume verification",
                      run: (_row, reason, id) =>
                        adminFinanceApi.resumeReleaseLookup(
                          r.id,
                          reason,
                          r.revision,
                          id,
                        ),
                    },
                  ]
                : []
            }
          />
          <ResourcePanel
            title="Bank payouts"
            load={adminFinanceApi.listPayouts}
            name={(r) =>
              `${r.store_name} payout requested ${date(r.created_at)}`
            }
            columns={[
              { label: "Store", render: (r) => r.store_name },
              { label: "Requested", render: (r) => money(r.amount_minor) },
              { label: "Fee", render: (r) => money(r.fee_minor) },
              { label: "Bank amount", render: (r) => money(r.bank_net_minor) },
              { label: "State", render: (r) => r.state },
              { label: "Requested at", render: (r) => date(r.created_at) },
            ]}
            actions={(r) =>
              hasPermission("finance.operate") &&
              ["unknown", "pending", "needs_review"].includes(r.state)
                ? [
                    {
                      label: "Resume verification",
                      run: (_row, reason, id) =>
                        adminFinanceApi.resumePayoutLookup(
                          r.id,
                          reason,
                          r.revision,
                          id,
                        ),
                    },
                  ]
                : []
            }
          />
        </>
      )}
    </div>
  );
}
