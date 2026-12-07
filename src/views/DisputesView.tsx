import { adminDisputesApi } from "../api/client";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
export function DisputesView() {
  return (
    <div className="space-y-6">
      <PageTitle
        title="Disputes & Returns"
        description="Cases available to your staff permissions. Decisions and evidence review use the assigned support workspace."
      />
      <ResourcePanel
        title="Dispute queue"
        load={adminDisputesApi.list}
        name={(r) => r.reference}
        columns={[
          { label: "Case", render: (r) => r.reference },
          { label: "Order", render: (r) => r.order_reference },
          { label: "Store", render: (r) => r.store_name },
          { label: "Reason", render: (r) => r.reason },
          {
            label: "Financial review",
            render: (r) =>
              r.financial_review_required ? "Required" : "Not flagged",
          },
          { label: "Opened", render: (r) => date(r.opened_at) },
        ]}
      />
    </div>
  );
}
