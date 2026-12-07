import { adminOverviewApi } from "../api/client";
import { PageTitle, useResource, money } from "../components/ResourcePanel";
export function OverviewView() {
  const r = useResource(adminOverviewApi.get);
  return (
    <div className="space-y-6">
      <PageTitle
        title="MartsPlaza Overview"
        description="Current marketplace activity and items requiring attention."
      />
      {r.loading ? (
        <p role="status">Loading overview…</p>
      ) : r.error ? (
        <div className="mp-card p-5">
          <p role="alert">{r.error}</p>
          <button className="mp-btn-secondary" onClick={() => void r.reload()}>
            Try again
          </button>
        </div>
      ) : (
        r.data && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              ["Paid orders", r.data.paid_orders],
              ["Paid order value", money(r.data.gmv_minor)],
              ["Active stores", r.data.active_stores],
              ["Registered buyers", r.data.total_buyers],
              ["Provider-evidence holds", r.data.attention.open_finance_holds],
              ["Open disputes", r.data.attention.open_disputes],
              ["Releases needing review", r.data.attention.stuck_releases],
              ["Payouts needing review", r.data.attention.stuck_payouts],
            ].map(([label, value]) => (
              <section className="mp-card p-5" key={label}>
                <h2 className="text-sm font-bold">{label}</h2>
                <p className="text-2xl font-extrabold mt-2">{value}</p>
              </section>
            ))}
          </div>
        )
      )}
    </div>
  );
}
