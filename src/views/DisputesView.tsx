import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileImage, MessageSquare, Scale, Search } from "lucide-react";
import { useState } from "react";
import {
  adminControlsApi,
  adminDisputesApi,
  adminStaffApi,
  supportCasesApi,
  type BackendDisputeRow,
} from "../api/client";
import { ConfirmActionModal } from "../components/ConfirmActionModal";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

type DisputeTab = "triage" | "desk";

export function DisputesView() {
  const { hasPermission } = useAdmin();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<DisputeTab>("triage");
  const [statusMsg, setStatusMsg] = useState("");
  const [version, setVersion] = useState(0);

  // Reassign Drawer state
  const [reassignTarget, setReassignTarget] =
    useState<BackendDisputeRow | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [manualStaffId, setManualStaffId] = useState("");

  // Return Delivery Drawer state
  const [returnTarget, setReturnTarget] = useState<BackendDisputeRow | null>(
    null,
  );
  const [arrangementId, setArrangementId] = useState("");
  const [courierProvider, setCourierProvider] = useState("Simbi Logistics");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [deliveredAt, setDeliveredAt] = useState(() =>
    new Date().toISOString().slice(0, 16),
  );

  // Unified /support Adjudication Desk state
  const [deskSearch, setDeskSearch] = useState("");
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionOutcome, setDecisionOutcome] = useState("refund_buyer");

  const canReadStaff = hasPermission("staff.read", "staff.manage");
  const staffQuery = useQuery({
    queryKey: ["admin-dispute-staff-picker"],
    queryFn: () => adminStaffApi.list(),
    enabled: canReadStaff && Boolean(reassignTarget),
  });

  const canReadCases = hasPermission("cases.read", "cases.decide", "cases.review");
  const deskQueueQuery = useQuery({
    queryKey: ["support-assigned-cases", deskSearch],
    queryFn: () => supportCasesApi.list(deskSearch),
    enabled: canReadCases && tab === "desk",
  });

  const caseDetailQuery = useQuery({
    queryKey: ["support-case-detail", activeCaseId],
    queryFn: () => supportCasesApi.read(activeCaseId!),
    enabled: Boolean(activeCaseId) && tab === "desk",
  });

  const returnCaseQuery = useQuery({
    queryKey: ["support-return-arrangements", returnTarget?.id],
    queryFn: () => supportCasesApi.read(returnTarget!.id),
    enabled: Boolean(returnTarget) && canReadCases,
  });

  const eligibleStaff = (staffQuery.data?.items ?? []).filter(
    (s) => s.state === "active",
  );
  const resolvedStaffId = (selectedStaffId || manualStaffId).trim();
  const returnArrangements = returnCaseQuery.data?.returns ?? [];

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Support & Adjudication"
        title="Disputes & Returns"
        description="Assign or reassign cases with automatic conflict-of-interest enforcement, verify return deliveries, and adjudicate assigned cases."
      />

      {/* Unified Tab Switcher: Triage Queue vs Support Desk */}
      <div
        role="tablist"
        aria-label="Dispute views"
        className="inline-flex flex-wrap gap-1.5 p-1 rounded-2xl border"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--line)",
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "triage"}
          onClick={() => setTab("triage")}
          className="px-4 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          style={
            tab === "triage"
              ? { backgroundColor: "var(--featured-surface)", color: "#E1E28E" }
              : { color: "var(--muted)" }
          }
        >
          Dispute Triage Queue
        </button>
        {canReadCases && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === "desk"}
            onClick={() => setTab("desk")}
            className="px-4 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            style={
              tab === "desk"
                ? { backgroundColor: "var(--featured-surface)", color: "#E1E28E" }
                : { color: "var(--muted)" }
            }
          >
            Support Desk (Assigned Cases)
          </button>
        )}
      </div>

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

      {tab === "triage" ? (
        <ResourcePanel
          key={version}
          title="Dispute queue"
          subtitle="Cases involving your own marketplace account are automatically hidden by server COI guards."
          load={adminDisputesApi.list}
          name={(r) => r.reference}
          emptyMessage="No active disputes in your queue."
          columns={[
            {
              label: "Case",
              render: (r) => (
                <span
                  className="font-mono text-xs font-bold"
                  style={{ color: "var(--ink)" }}
                >
                  {r.reference}
                </span>
              ),
            },
            {
              label: "Order",
              render: (r) => (
                <span
                  className="font-mono text-xs"
                  style={{ color: "var(--muted)" }}
                >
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
                <span
                  className="text-xs tabular-nums"
                  style={{ color: "var(--muted)" }}
                >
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
                run: async (_row: BackendDisputeRow, reason: string) => {
                  await adminControlsApi.reassignDispute(r.id, null, reason);
                  setStatusMsg(`Case ${r.reference} returned to triage pool.`);
                },
              });
              list.push({
                label: "Reassign case",
                onClick: (row: BackendDisputeRow) => {
                  setSelectedStaffId("");
                  setManualStaffId("");
                  setReassignTarget(row);
                },
              });
            }
            if (hasPermission("cases.decide")) {
              list.push({
                label: "Mark return delivered",
                onClick: (row: BackendDisputeRow) => {
                  setArrangementId("");
                  setEvidenceRef("");
                  setCourierProvider("Simbi Logistics");
                  setDeliveredAt(new Date().toISOString().slice(0, 16));
                  setReturnTarget(row);
                },
              });
            }
            return list;
          }}
        />
      ) : (
        /* Unified /support Adjudication Split-Pane Workbench */
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Left Pane: Assigned Cases Queue */}
          <section
            className="lg:col-span-4 mp-card overflow-hidden"
            style={{ boxShadow: "var(--card-shadow)" }}
          >
            <div
              className="p-4 border-b space-y-3"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Assigned to me</h2>
                <StatusPill
                  label={`${deskQueueQuery.data?.items.length ?? 0} cases`}
                  tone="brand"
                />
              </div>
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--muted)" }}
                />
                <input
                  type="search"
                  className="mp-input pl-9 h-9 text-xs"
                  placeholder="Filter by reference, store, or buyer…"
                  value={deskSearch}
                  onChange={(e) => setDeskSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="divide-y max-h-[560px] overflow-y-auto" style={{ borderColor: "var(--line)" }}>
              {deskQueueQuery.isLoading ? (
                <div className="p-4 space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-14 rounded-xl animate-pulse"
                      style={{ backgroundColor: "var(--paper)" }}
                    />
                  ))}
                </div>
              ) : deskQueueQuery.isError ? (
                <p role="alert" className="p-4 text-xs font-semibold" style={{ color: "var(--red)" }}>
                  {deskQueueQuery.error instanceof Error
                    ? deskQueueQuery.error.message
                    : "Could not load assigned cases."}
                </p>
              ) : !deskQueueQuery.data?.items.length ? (
                <div className="p-8 text-center space-y-1.5">
                  <Scale size={20} className="mx-auto" style={{ color: "var(--muted)" }} />
                  <p className="text-xs font-bold">No assigned disputes</p>
                  <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                    Cases assigned to your staff identity appear here.
                  </p>
                </div>
              ) : (
                deskQueueQuery.data.items.map((item) => {
                  const selected = activeCaseId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveCaseId(item.id)}
                      className="w-full text-left p-4 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? "var(--peach)" : "transparent",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-extrabold">
                          {item.reference}
                        </span>
                        <span className="text-[11px] tabular-nums" style={{ color: "var(--muted)" }}>
                          {date(item.opened_at)}
                        </span>
                      </div>
                      <p className="text-xs font-bold mt-1 truncate">
                        {item.store_name}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                        Buyer: {item.buyer_name}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Pane: Case Detail, Decrypted Thread, Sandboxed Evidence & Decisions */}
          <section
            className="lg:col-span-8 mp-card p-6 space-y-5"
            style={{ boxShadow: "var(--card-shadow)" }}
          >
            {!activeCaseId ? (
              <div className="py-16 text-center space-y-2">
                <MessageSquare size={24} className="mx-auto" style={{ color: "var(--muted)" }} />
                <p className="text-sm font-bold">Select an assigned case</p>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Inspect decrypted buyer-merchant statements, sandboxed private evidence photos, and record audited per-item decisions.
                </p>
              </div>
            ) : caseDetailQuery.isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 rounded-xl animate-pulse"
                    style={{ backgroundColor: "var(--paper)" }}
                  />
                ))}
              </div>
            ) : caseDetailQuery.isError ? (
              <p role="alert" className="text-sm font-semibold" style={{ color: "var(--red)" }}>
                {caseDetailQuery.error instanceof Error
                  ? caseDetailQuery.error.message
                  : "Unable to load case details."}
              </p>
            ) : (
              caseDetailQuery.data && (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--line)" }}>
                    <div>
                      <p className="mp-eyebrow">Assigned Case Workbench</p>
                      <h2 className="text-xl font-extrabold mt-0.5">
                        {caseDetailQuery.data.reference}
                      </h2>
                      <p className="text-xs mt-0.5 font-mono" style={{ color: "var(--muted)" }}>
                        Version: {caseDetailQuery.data.case_version.slice(0, 12)}…
                      </p>
                    </div>
                    {hasPermission("cases.decide") && (
                      <button
                        type="button"
                        onClick={() => setDecisionOpen(true)}
                        className="mp-btn-primary text-xs font-bold cursor-pointer"
                      >
                        Record adjudication decision
                      </button>
                    )}
                  </div>

                  {/* Decrypted Thread & Sandboxed Private Evidence */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                      Case timeline &amp; private statements
                    </h3>
                    {(caseDetailQuery.data.entries ?? []).length === 0 ? (
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        No statements recorded yet.
                      </p>
                    ) : (
                      (caseDetailQuery.data.entries ?? []).map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border p-4 space-y-2"
                          style={{
                            backgroundColor: "var(--paper)",
                            borderColor: "var(--line)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <StatusPill
                              label={`${entry.actor_role} · ${entry.kind.replace(/_/g, " ")}`}
                              tone={entry.actor_role === "buyer" ? "blue" : "brand"}
                            />
                            <span className="text-[11px] tabular-nums" style={{ color: "var(--muted)" }}>
                              {date(entry.occurred_at)}
                            </span>
                          </div>
                          {(entry.body || entry.statement) && (
                            <p className="text-sm leading-relaxed">
                              {entry.body || entry.statement}
                            </p>
                          )}
                          {(entry.evidence ?? []).length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {(entry.evidence ?? []).map((ev) => (
                                <a
                                  key={ev.id}
                                  href={supportCasesApi.evidenceUrl(
                                    caseDetailQuery.data!.id,
                                    ev.id,
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                                  style={{
                                    backgroundColor: "var(--surface)",
                                    borderColor: "var(--line)",
                                    color: "var(--orange)",
                                  }}
                                >
                                  <FileImage size={13} />
                                  <span>{ev.label || "Inspect private evidence"}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )
            )}
          </section>
        </div>
      )}

      {/* Structured Right Slide-Over Drawer: Reassign Case */}
      <ConfirmActionModal
        open={Boolean(reassignTarget)}
        title={`Reassign ${reassignTarget?.reference ?? "dispute"}`}
        description="Assign this dispute to an active staff adjudicator. Conflict-of-interest checks are enforced server-side."
        confirmLabel="Reassign case"
        extraValid={resolvedStaffId.length > 0}
        extraContent={
          <div className="space-y-3">
            {canReadStaff && eligibleStaff.length > 0 ? (
              <label className="block text-xs font-bold">
                Target adjudicator
                <select
                  className="mp-input mt-1.5"
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                >
                  <option value="">Select active staff member…</option>
                  {eligibleStaff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.name} ({s.email_masked})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block text-xs font-bold">
                Target staff UUID
                <input
                  className="mp-input mt-1.5 font-mono text-xs"
                  placeholder="00000000-0000-0000-0000-000000000000"
                  value={manualStaffId}
                  onChange={(e) => setManualStaffId(e.target.value)}
                />
              </label>
            )}
          </div>
        }
        onClose={() => setReassignTarget(null)}
        onConfirm={async (reason) => {
          if (!reassignTarget || !resolvedStaffId) return;
          await adminControlsApi.reassignDispute(
            reassignTarget.id,
            resolvedStaffId,
            reason,
          );
          setStatusMsg(`Case ${reassignTarget.reference} reassigned.`);
          setVersion((v) => v + 1);
        }}
      />

      {/* Structured Right Slide-Over Drawer: Mark Return Delivered */}
      <ConfirmActionModal
        open={Boolean(returnTarget)}
        title={`Verify return delivery · ${returnTarget?.reference ?? ""}`}
        description="Confirm off-platform return delivery with courier proof. Starts the 72-hour seller inspection window."
        confirmLabel="Verify return delivery"
        extraValid={
          arrangementId.trim().length > 0 && evidenceRef.trim().length >= 3
        }
        extraContent={
          <div className="space-y-3">
            {returnArrangements.length > 0 ? (
              <label className="block text-xs font-bold">
                Accepted return arrangement
                <select
                  className="mp-input mt-1.5"
                  value={arrangementId}
                  onChange={(e) => setArrangementId(e.target.value)}
                >
                  <option value="">Select return arrangement…</option>
                  {returnArrangements.map((arr) => (
                    <option key={arr.id} value={arr.id}>
                      {arr.provider || "Return"} · {arr.state || "accepted"} ({arr.id.slice(0, 8)}…)
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block text-xs font-bold">
                Return arrangement UUID
                <input
                  className="mp-input mt-1.5 font-mono text-xs"
                  placeholder="Accepted return arrangement UUID"
                  value={arrangementId}
                  onChange={(e) => setArrangementId(e.target.value)}
                />
              </label>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Courier / provider
                <select
                  className="mp-input mt-1.5"
                  value={courierProvider}
                  onChange={(e) => setCourierProvider(e.target.value)}
                >
                  <option value="Simbi Logistics">Simbi Logistics</option>
                  <option value="Shipbubble">Shipbubble</option>
                  <option value="GIG Logistics">GIG Logistics</option>
                  <option value="DHL">DHL</option>
                  <option value="admin_verified_courier">
                    Other verified courier
                  </option>
                </select>
              </label>
              <label className="block text-xs font-bold">
                Delivered at (WAT)
                <input
                  type="datetime-local"
                  className="mp-input mt-1.5 text-xs"
                  value={deliveredAt}
                  onChange={(e) => setDeliveredAt(e.target.value)}
                />
              </label>
            </div>
            <label className="block text-xs font-bold">
              Tracking / delivery proof reference
              <input
                className="mp-input mt-1.5"
                placeholder="e.g. SIMBI-2026-8841 or signed waybill ref"
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
              />
            </label>
          </div>
        }
        onClose={() => setReturnTarget(null)}
        onConfirm={async (reason, clientId) => {
          if (!returnTarget) return;
          await adminControlsApi.markReturnDelivered(returnTarget.id, {
            client_id: clientId,
            arrangement_id: arrangementId.trim(),
            provider: courierProvider,
            evidence_reference: evidenceRef.trim(),
            delivered_at: new Date(deliveredAt).toISOString(),
            reason,
            acknowledged: true,
          });
          setStatusMsg(
            `Return delivery verified for ${returnTarget.reference}. 72-hour seller inspection window started.`,
          );
          setVersion((v) => v + 1);
        }}
      />

      {/* Structured Right Slide-Over Drawer: Record Support Desk Decision */}
      <ConfirmActionModal
        open={decisionOpen && Boolean(caseDetailQuery.data)}
        title={`Adjudicate ${caseDetailQuery.data?.reference ?? ""}`}
        description="Submit an audited case decision bound to the current case_version. Requires fresh 5-minute MFA."
        confirmLabel="Submit decision"
        extraContent={
          <label className="block text-xs font-bold">
            Adjudication outcome
            <select
              className="mp-input mt-1.5"
              value={decisionOutcome}
              onChange={(e) => setDecisionOutcome(e.target.value)}
            >
              <option value="refund_buyer">Refund buyer (full)</option>
              <option value="release_seller">Release proceeds to merchant</option>
              <option value="return_for_refund">Require return before refund</option>
            </select>
          </label>
        }
        onClose={() => setDecisionOpen(false)}
        onConfirm={async (reason, clientId) => {
          if (!caseDetailQuery.data) return;
          await supportCasesApi.submitDecision(caseDetailQuery.data.id, {
            command_id: clientId,
            expected_version: caseDetailQuery.data.case_version,
            outcome: decisionOutcome,
            note: reason,
          });
          setStatusMsg(`Decision recorded for ${caseDetailQuery.data.reference}.`);
          await queryClient.invalidateQueries({
            queryKey: ["support-case-detail", caseDetailQuery.data.id],
          });
        }}
      />
    </div>
  );
}
