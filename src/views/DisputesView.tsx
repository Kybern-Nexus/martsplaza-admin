import { useState } from "react";
import { adminControlsApi, adminDisputesApi } from "../api/client";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

export function DisputesView() {
  const { hasPermission } = useAdmin();
  const [statusMsg, setStatusMsg] = useState("");

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Support & Adjudication"
        title="Disputes & Returns"
        description="Assign or reassign cases with automatic conflict-of-interest enforcement, and verify off-platform return deliveries."
      />
      {statusMsg && (
        <p
          role="status"
          className="rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: "var(--peach)",
            borderColor: "var(--line)",
            color: "var(--orange)",
          }}
        >
          {statusMsg}
        </p>
      )}
      <ResourcePanel
        title="Dispute queue"
        subtitle="Cases involving your own marketplace account are automatically hidden by server COI guards."
        load={adminDisputesApi.list}
        name={(r) => r.reference}
        emptyMessage="No active disputes in your queue."
        columns={[
          {
            label: "Case",
            render: (r) => (
              <span className="font-mono text-xs font-bold" style={{ color: "var(--ink)" }}>
                {r.reference}
              </span>
            ),
          },
          {
            label: "Order",
            render: (r) => (
              <span className="font-mono text-xs" style={{ color: "var(--muted)" }}>
                {r.order_reference}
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
            label: "Reason",
            render: (r) => (
              <StatusPill label={r.reason.replace(/_/g, " ")} tone="amber" />
            ),
          },
          {
            label: "Financial review",
            render: (r) => (
              <StatusPill
                label={r.financial_review_required ? "Required" : "Not flagged"}
                tone={r.financial_review_required ? "red" : "neutral"}
              />
            ),
          },
          {
            label: "Opened",
            render: (r) => (
              <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                {date(r.opened_at)}
              </span>
            ),
          },
        ]}
        actions={(r) => {
          const list = [];
          if (hasPermission("cases.triage")) {
            list.push({
              label: "Unassign case",
              run: async (_row: unknown, reason: string) => {
                await adminControlsApi.reassignDispute(r.id, null, reason);
                setStatusMsg(`Case ${r.reference} returned to triage pool.`);
              },
            });
            list.push({
              label: "Reassign case",
              run: async (_row: unknown, reason: string) => {
                const staffId = window.prompt(
                  "Enter target staff UUID to reassign this dispute:",
                );
                if (!staffId || !staffId.trim()) return;
                await adminControlsApi.reassignDispute(
                  r.id,
                  staffId.trim(),
                  reason,
                );
                setStatusMsg(`Case ${r.reference} reassigned.`);
              },
            });
          }
          if (hasPermission("cases.decide")) {
            list.push({
              label: "Mark return delivered",
              run: async (_row: unknown, reason: string) => {
                const arrangementId = window.prompt(
                  "Enter accepted return arrangement UUID:",
                );
                const evidenceRef = window.prompt(
                  "Enter courier tracking / delivery proof reference:",
                );
                if (!arrangementId?.trim() || !evidenceRef?.trim()) return;
                await adminControlsApi.markReturnDelivered(r.id, {
                  client_id: crypto.randomUUID(),
                  arrangement_id: arrangementId.trim(),
                  provider: "admin_verified_courier",
                  evidence_reference: evidenceRef.trim(),
                  delivered_at: new Date().toISOString(),
                  reason,
                  acknowledged: true,
                });
                setStatusMsg(
                  `Return delivery verified for ${r.reference}. 72-hour seller review window started.`,
                );
              },
            });
          }
          return list;
        }}
      />
    </div>
  );
}
