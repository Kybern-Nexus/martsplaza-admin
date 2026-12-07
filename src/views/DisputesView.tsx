import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Image, MessageSquare, PackageCheck, RefreshCw, Scale, UserPlus } from 'lucide-react';
import { adminDisputesApi, type BackendDisputeRow } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { DisputeCase } from '../types/admin';
import { formatNgn, roleCanWrite } from '../utils/format';

export function DisputesView() {
  const {
    disputes,
    staff,
    activeRole,
    assignDispute,
    decideDispute,
    resolveDisputeAppeal,
    markReturnDelivered,
  } = useAdmin();

  const canWrite = roleCanWrite(activeRole);
  const [selectedId, setSelectedId] = useState<string | null>(disputes[0]?.id ?? null);
  const [outcome, setOutcome] = useState<NonNullable<DisputeCase['decision']>['outcome']>('Return for refund');
  const [rationale, setRationale] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [assignee, setAssignee] = useState('');
  const [liveDisputes, setLiveDisputes] = useState<BackendDisputeRow[]>([]);
  const [liveReady, setLiveReady] = useState(false);

  const loadLiveDisputes = useCallback(async () => {
    try {
      const res = await adminDisputesApi.list();
      setLiveDisputes(res.items);
      setLiveReady(true);
    } catch {
      setLiveReady(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveDisputes();
  }, [loadLiveDisputes]);

  const selected = disputes.find((d) => d.id === selectedId) ?? disputes[0] ?? null;
  const activeAgents = staff.filter((s) => s.status === 'Active');

  return (
    <div className="space-y-6">
      <div>
        <p className="mp-eyebrow">Support & Fairness</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">Disputes & Returns</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Assign escalated cases, review buyer–merchant messages and evidence, record fair decisions, and handle 48-hour appeals.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Queue */}
        <div className="mp-card overflow-hidden xl:col-span-5">
          <div className="border-b px-4 py-3 text-xs font-bold uppercase tracking-wider" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            Dispute Queue ({disputes.length})
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {disputes.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelectedId(d.id);
                  setRationale('');
                  setConfirmed(false);
                }}
                className="w-full p-4 text-left cursor-pointer transition-colors"
                style={{ backgroundColor: selected?.id === d.id ? 'var(--peach)' : 'transparent' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm">{d.reference}</span>
                  <StatusPill
                    label={d.status}
                    tone={
                      d.status === 'Unassigned'
                        ? 'red'
                        : d.status === 'Appeal Requested'
                          ? 'amber'
                          : d.status === 'Resolved'
                            ? 'green'
                            : 'blue'
                    }
                  />
                </div>
                <div className="mt-1 text-xs font-semibold">
                  {d.reason} · {formatNgn(d.amountHeldNgn)} held
                </div>
                <div className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {d.buyerName} vs. {d.storeName} ({d.orderRef})
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span style={{ color: d.urgent ? 'var(--red)' : 'var(--muted)' }}>{d.deadlineText}</span>
                  <span style={{ color: 'var(--muted)' }}>
                    {d.assignedTo ? `Agent: ${d.assignedTo}` : 'Unassigned'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Case Workspace */}
        <div className="xl:col-span-7">
          {selected && (
            <div className="mp-card p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold">{selected.reference}</h2>
                    <StatusPill label={selected.reason} tone="brand" />
                    <StatusPill
                      label={`${formatNgn(selected.amountHeldNgn)} held safely`}
                      tone="neutral"
                    />
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                    Order {selected.orderRef} · Buyer: <strong>{selected.buyerName}</strong> · Store:{' '}
                    <strong>{selected.storeName}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <Image size={14} style={{ color: 'var(--orange)' }} />
                  {selected.evidenceCount} Private Evidence Photos
                </div>
              </div>

              {/* Assignment Bar */}
              {canWrite && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl p-3 text-xs" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <UserPlus size={15} style={{ color: 'var(--orange)' }} />
                  <span className="font-semibold">Assigned Agent:</span>
                  <select
                    value={assignee || selected.assignedTo || ''}
                    onChange={(e) => setAssignee(e.target.value)}
                    className="mp-input w-auto py-1 text-xs"
                  >
                    <option value="">Select staff member...</option>
                    {activeAgents.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.role})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!(assignee || selected.assignedTo)}
                    onClick={() =>
                      assignDispute(
                        selected.id,
                        assignee || selected.assignedTo || activeAgents[0].name,
                        'Assigned from Dispute Triage Board.'
                      )
                    }
                    className="mp-btn-secondary py-1 px-3 text-xs"
                  >
                    Assign Case
                  </button>
                  {!selected.returnDelivered && (
                    <button
                      type="button"
                      onClick={() => markReturnDelivered(selected.id, 'Courier confirmed return parcel arrived at merchant store.')}
                      className="ml-auto mp-btn-secondary py-1 px-3 text-xs flex items-center gap-1"
                    >
                      <PackageCheck size={14} /> Confirm Return Delivered
                    </button>
                  )}
                </div>
              )}

              {/* Conversation Thread */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  <MessageSquare size={14} /> Case Discussion
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {selected.messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl p-3.5 text-sm"
                      style={{
                        backgroundColor:
                          msg.sender === 'Support' ? 'var(--peach)' : 'var(--paper)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold">{msg.name}</span>
                        <span style={{ color: 'var(--muted)' }}>{msg.time}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed">{msg.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Existing Decision */}
              {selected.decision && (
                <div className="rounded-xl p-4 text-xs space-y-1" style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green)' }}>
                  <div className="flex items-center gap-1.5 font-bold text-sm">
                    <CheckCircle2 size={16} /> Current Decision: {selected.decision.outcome}
                  </div>
                  <p>{selected.decision.rationale}</p>
                  <div className="opacity-80">
                    Recorded by {selected.decision.decidedBy} · {selected.decision.decidedAt}
                  </div>
                </div>
              )}

              {/* Appeal Action Panel */}
              {selected.status === 'Appeal Requested' && canWrite && (
                <div className="rounded-xl p-4 space-y-3" style={{ backgroundColor: 'var(--amber-soft)', border: '1px solid var(--amber)' }}>
                  <div className="text-sm font-bold" style={{ color: 'var(--amber)' }}>
                    48-Hour Appeal Review Requested
                  </div>
                  <textarea
                    className="mp-input text-xs min-h-[70px]"
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder="Write why this appeal is being accepted or declined (min 10 characters)..."
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={rationale.trim().length < 10}
                      onClick={() => {
                        resolveDisputeAppeal(selected.id, true, rationale.trim());
                        setRationale('');
                      }}
                      className="mp-btn-primary text-xs"
                    >
                      Accept Appeal
                    </button>
                    <button
                      type="button"
                      disabled={rationale.trim().length < 10}
                      onClick={() => {
                        resolveDisputeAppeal(selected.id, false, rationale.trim());
                        setRationale('');
                      }}
                      className="mp-btn-secondary text-xs"
                    >
                      Decline Appeal
                    </button>
                  </div>
                </div>
              )}

              {/* Record Fair Decision Panel */}
              {selected.status !== 'Resolved' && selected.status !== 'Appeal Requested' && canWrite && (
                <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--line)' }}>
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <Scale size={16} style={{ color: 'var(--orange)' }} /> Record Fair Decision
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(
                      ['Refund without return', 'Return for refund', 'Keep without refund'] as const
                    ).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setOutcome(opt)}
                        className="rounded-xl p-2.5 text-xs font-bold text-left cursor-pointer"
                        style={{
                          backgroundColor: outcome === opt ? 'var(--peach)' : 'var(--paper)',
                          color: outcome === opt ? 'var(--orange)' : 'var(--ink)',
                          border: `1.5px solid ${outcome === opt ? 'var(--orange)' : 'var(--line)'}`,
                        }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="mp-input text-xs min-h-[80px]"
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder="Explain clearly how you reviewed the evidence and reached this decision (min 10 characters)..."
                  />
                  <label className="flex items-start gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#ad5000]"
                    />
                    <span>
                      I confirm I have reviewed the messages and evidence, have no personal conflict of interest, and understand this opens a 48-hour appeal window without moving funds directly.
                    </span>
                  </label>
                  <button
                    type="button"
                    disabled={rationale.trim().length < 10 || !confirmed}
                    onClick={() => {
                      decideDispute(selected.id, outcome, rationale.trim());
                      setRationale('');
                      setConfirmed(false);
                    }}
                    className="mp-btn-primary text-xs"
                  >
                    Record Decision: {outcome}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {liveReady && (
        <section className="mp-card overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: 'var(--line)' }}
          >
            <div>
              <h2 className="text-base font-bold">Live Backend Disputes</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Real disputes from /api/v1/admin/disputes
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveDisputes()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ border: '1px solid var(--line)' }}
            >
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {liveDisputes.map((d) => (
              <div
                key={d.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-sm">
                    {d.reference} · {d.store_name} ({d.order_reference})
                  </div>
                  <div style={{ color: 'var(--muted)' }}>
                    Reason: {d.reason} · Escalation due:{' '}
                    {new Date(d.escalation_due_at).toLocaleString()}
                  </div>
                </div>
                {d.financial_review_required && (
                  <StatusPill label="Financial review" tone="amber" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
