import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { adminControlsApi, adminFinanceApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";

const LEDGER_LABELS: Record<string, string> = {
  provider_clearing: "Provider Clearing",
  provider_unallocated: "Provider Unallocated",
  seller_held: "Seller Held",
  seller_disputed: "Seller Disputed",
  seller_available: "Seller Available",
  seller_processing: "Seller Processing",
  commission_pending: "Commission Pending",
  fulfilment_pending: "Fulfilment Pending",
  provider_fees_payable: "Provider Fees Payable",
  taxes_payable: "Taxes Payable",
};

export function FinanceView() {
  const { hasPermission } = useAdmin();
  const queryClient = useQueryClient();
  const [actionMsg, setActionMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const ledgerQuery = useQuery({
    queryKey: ["admin-ledger-summary"],
    queryFn: () => adminFinanceApi.ledgerSummary(),
    enabled: hasPermission("finance.read", "finance.operate"),
  });

  const exceptionsQuery = useQuery({
    queryKey: ["admin-finance-exceptions"],
    queryFn: () => adminControlsApi.listFinancialExceptions(),
    enabled: hasPermission("finance.read", "finance.operate"),
  });

  const rawAccounts =
    ledgerQuery.data?.accounts ?? ledgerQuery.data?.balances ?? null;

  async function handleRequeueBank(profileId: string) {
    const reason = window.prompt(
      "Enter audit reason to re-queue seller bank verification (min 5 chars):",
    );
    if (!reason || reason.trim().length < 5) return;
    setBusyId(profileId);
    setActionMsg("");
    try {
      await adminControlsApi.requeueSellerBankReview(profileId, reason.trim());
      setActionMsg("Seller bank profile re-queued for provider verification.");
      await queryClient.invalidateQueries({
        queryKey: ["admin-finance-exceptions"],
      });
    } catch (err) {
      setActionMsg(
        err instanceof Error ? err.message : "Unable to re-queue bank review.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleResumeCapture(attemptId: string) {
    const reason = window.prompt(
      "Enter audit reason to resume capture verification lookup (min 5 chars):",
    );
    if (!reason || reason.trim().length < 5) return;
    setBusyId(attemptId);
    setActionMsg("");
    try {
      await adminControlsApi.resumeCaptureLookup(attemptId, reason.trim());
      setActionMsg("Capture checkpoint re-queued for provider lookup.");
      await queryClient.invalidateQueries({
        queryKey: ["admin-finance-exceptions"],
      });
    } catch (err) {
      setActionMsg(
        err instanceof Error
          ? err.message
          : "Unable to resume capture verification.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle
          title="Finance, Ledger & Holds"
          description="10-account double-entry ledger, provider-evidence holds, and exhausted exceptions. Staff actions never declare money paid or waive a hold."
        />
        {hasPermission("finance.read", "finance.operate") && (
          <a
            href={adminControlsApi.ledgerExportUrl(2000)}
            className="mp-btn-secondary inline-flex items-center gap-2 text-xs font-semibold"
          >
            <Download size={14} /> Export Ledger CSV
          </a>
        )}
      </div>

      {actionMsg && (
        <p
          role="status"
          className="mp-card p-3.5 text-sm font-semibold"
          style={{ color: "var(--orange)" }}
        >
          {actionMsg}
        </p>
      )}

      {/* 10-Account Ledger Summary */}
      {hasPermission("finance.read", "finance.operate") && (
        <section className="space-y-3" aria-label="10-Account Ledger Summary">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">
              10-Account Ledger Summary
            </h2>
            <button
              type="button"
              onClick={() => void ledgerQuery.refetch()}
              className="mp-btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={ledgerQuery.isFetching ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
          {ledgerQuery.isError ? (
            <div
              role="alert"
              className="mp-card p-4 flex items-center justify-between gap-3"
              style={{
                borderColor: "var(--red)",
                backgroundColor: "var(--red-soft)",
              }}
            >
              <span className="text-sm font-bold" style={{ color: "var(--red)" }}>
                Ledger summary unavailable — Unavailable (never showing ₦0)
              </span>
              <button
                type="button"
                className="mp-btn-secondary text-xs font-bold cursor-pointer"
                onClick={() => void ledgerQuery.refetch()}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Object.entries(LEDGER_LABELS).map(([key, label]) => {
                const val = rawAccounts ? rawAccounts[key] : undefined;
                return (
                  <div key={key} className="mp-card p-4">
                    <p
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--muted)" }}
                    >
                      {label}
                    </p>
                    <p className="mt-1.5 text-lg font-extrabold tabular-nums">
                      {ledgerQuery.isLoading
                        ? "…"
                        : val !== undefined
                          ? money(String(val))
                          : "— Unavailable"}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Exhausted Financial Exceptions (Section 2B #6) */}
      {hasPermission("finance.read", "finance.operate") && (
        <section
          className="mp-card p-5 space-y-4"
          aria-label="Exhausted financial exceptions"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold">
                Exhausted Financial Exceptions
              </h2>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                Seller bank name-mismatch reviews and exhausted capture lookups
                requiring operator re-queue.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void exceptionsQuery.refetch()}
              className="mp-btn-secondary text-xs font-semibold cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {exceptionsQuery.isError ? (
            <p role="alert" className="text-sm" style={{ color: "var(--red)" }}>
              Could not load financial exceptions.
            </p>
          ) : exceptionsQuery.data ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Seller Bank Reviews ({(exceptionsQuery.data.bank_reviews ?? []).length})
                </h3>
                {(exceptionsQuery.data.bank_reviews ?? []).length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    No bank profiles awaiting manual review.
                  </p>
                ) : (
                  (exceptionsQuery.data.bank_reviews ?? []).map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
                      style={{ borderColor: "var(--line)" }}
                    >
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold text-sm">{b.store_name}</p>
                        <p style={{ color: "var(--muted)" }}>
                          {b.owner_type} · {b.reason || "Name verification review"} ·{" "}
                          {b.attempts} attempts
                        </p>
                      </div>
                      {hasPermission("finance.operate") && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleRequeueBank(b.id)}
                          className="mp-btn-secondary text-xs font-bold cursor-pointer"
                        >
                          {busyId === b.id ? "Re-queueing…" : "Re-queue check"}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Exhausted Capture Reviews ({(exceptionsQuery.data.capture_reviews ?? []).length})
                </h3>
                {(exceptionsQuery.data.capture_reviews ?? []).length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    No payment captures awaiting manual review.
                  </p>
                ) : (
                  (exceptionsQuery.data.capture_reviews ?? []).map((c) => (
                    <div
                      key={c.attempt_id}
                      className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
                      style={{ borderColor: "var(--line)" }}
                    >
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold text-sm">
                          Order #{c.order_reference}
                        </p>
                        <p style={{ color: "var(--muted)" }}>
                          Phase: {c.phase} · {c.reason || "Provider lookup exhausted"} ·{" "}
                          {c.attempts} attempts
                        </p>
                      </div>
                      {hasPermission("finance.operate") && (
                        <button
                          type="button"
                          disabled={busyId === c.attempt_id}
                          onClick={() => void handleResumeCapture(c.attempt_id)}
                          className="mp-btn-secondary text-xs font-bold cursor-pointer"
                        >
                          {busyId === c.attempt_id
                            ? "Resuming…"
                            : "Resume lookup"}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </section>
      )}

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
        actions={(r) =>
          hasPermission("finance.operate") &&
          r.financial_hold &&
          r.target_kind === "release"
            ? [
                {
                  label: "Recheck release evidence",
                  run: (_row, reason, id) =>
                    adminFinanceApi.reconcileReleaseCase(
                      r.id,
                      r.revision,
                      reason,
                      id,
                    ),
                },
              ]
            : hasPermission("finance.operate") &&
                !r.financial_hold &&
                r.state !== "resolved"
              ? [
                  {
                    label: "Close review case",
                    run: (_row, reason, id) =>
                      adminFinanceApi.resolveCase(r.id, r.revision, reason, id),
                  },
                ]
              : []
        }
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
