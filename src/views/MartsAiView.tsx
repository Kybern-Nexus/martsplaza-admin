import { useCallback, useEffect, useState } from 'react';
import { Bot, CheckCircle2, Gauge, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  adminAiApi,
  type BackendAiOverview,
  type BackendEquivalenceRuleRow,
} from '../api/client';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { EquivalenceRule } from '../types/admin';
import { roleCanWrite } from '../utils/format';

export function MartsAiView() {
  const { equivalenceRules, activeRole, toggleEquivalenceRule } = useAdmin();
  const canWrite = roleCanWrite(activeRole);
  const [selectedRule, setSelectedRule] = useState<EquivalenceRule | null>(null);
  const [liveAi, setLiveAi] = useState<BackendAiOverview | null>(null);
  const [liveRuleTarget, setLiveRuleTarget] = useState<BackendEquivalenceRuleRow | null>(null);
  const [liveMsg, setLiveMsg] = useState('');

  const loadLiveAi = useCallback(async () => {
    try {
      const data = await adminAiApi.overview();
      setLiveAi(data);
    } catch {
      setLiveAi(null);
    }
  }, []);

  useEffect(() => {
    void loadLiveAi();
  }, [loadLiveAi]);

  return (
    <div className="space-y-6">
      <div>
        <p className="mp-eyebrow">Negotiation Assistant</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">Marts AI Assistant</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Monitor daily bargaining activity, track AI budget limits, and manage approved price-comparison rules.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="mp-featured-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--lime)' }}>
              Daily AI Budget Used
            </span>
            <Gauge size={18} style={{ color: 'var(--lime)' }} />
          </div>
          <div className="mt-2 text-3xl font-extrabold">42%</div>
          <div className="mt-2 h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}>
            <div className="h-full rounded-full" style={{ width: '42%', backgroundColor: 'var(--lime)' }} />
          </div>
          <div className="mt-2 text-xs" style={{ color: 'var(--featured-muted)' }}>
            42 of 100 daily cap · Safe threshold
          </div>
        </div>

        <div className="mp-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Assistant Health
            </span>
            <CheckCircle2 size={18} style={{ color: 'var(--green)' }} />
          </div>
          <div className="mt-2 text-2xl font-extrabold" style={{ color: 'var(--green)' }}>Healthy</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            0 stuck replies · Auto-protection inactive
          </div>
        </div>

        <div className="mp-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Deals Assisted Today
            </span>
            <Bot size={18} style={{ color: 'var(--orange)' }} />
          </div>
          <div className="mt-2 text-2xl font-extrabold">38 chats</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            19 converted to confirmed offers
          </div>
        </div>
      </div>

      {/* Price-Comparison Equivalence Rules */}
      <section className="mp-card overflow-hidden">
        <div className="border-b px-5 py-3.5" style={{ borderColor: 'var(--line)' }}>
          <h2 className="text-base font-bold">Approved Price-Comparison Rules</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
            Marts only compares competing prices across products that an admin has verified as identical in condition and delivery terms.
          </p>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
          {equivalenceRules.map((rule) => (
            <div key={rule.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">{rule.productLabel}</span>
                  <StatusPill
                    label={rule.status}
                    tone={rule.status === 'Active' ? 'green' : rule.status === 'Expiring Soon' ? 'amber' : 'red'}
                  />
                </div>
                <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  Condition: {rule.condition} · Delivery: {rule.deliveryBasis} · Expires: {rule.expiresAt}
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                  Reviewed by {rule.reviewedBy}
                </div>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setSelectedRule(rule)}
                  className={`shrink-0 text-xs ${rule.status === 'Revoked' ? 'mp-btn-primary' : 'mp-btn-secondary'}`}
                >
                  {rule.status === 'Revoked' ? 'Re-Approve Rule' : 'Revoke Rule'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)', color: 'var(--muted)' }}>
        <ShieldAlert size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--orange)' }} />
        <span>
          Private buyer–merchant negotiation chat messages remain encrypted and are only inspected inside formal dispute cases.
        </span>
      </div>

      {selectedRule && (
        <ConfirmActionModal
          open={Boolean(selectedRule)}
          title={
            selectedRule.status === 'Revoked'
              ? `Re-approve comparison rule for ${selectedRule.productLabel}?`
              : `Revoke comparison rule for ${selectedRule.productLabel}?`
          }
          description="Controls whether Marts AI is permitted to reference this comparison rule during live negotiations."
          confirmLabel={selectedRule.status === 'Revoked' ? 'Re-Approve' : 'Revoke Rule'}
          destructive={selectedRule.status !== 'Revoked'}
          onClose={() => setSelectedRule(null)}
          onConfirm={(reason) => toggleEquivalenceRule(selectedRule.id, reason)}
        />
      )}

      {liveAi && (
        <section className="mp-card overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: 'var(--line)' }}
          >
            <div>
              <h2 className="text-base font-bold">Live Backend Marts AI</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Today: {liveAi.today_invocations} invocations · {liveAi.queued_turns} queued turns ·{' '}
                {liveAi.today_unavailable} unavailable
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveAi()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ border: '1px solid var(--line)' }}
            >
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>
          {liveMsg && (
            <div className="px-5 py-2 text-xs font-semibold" style={{ color: 'var(--orange)' }}>
              {liveMsg}
            </div>
          )}
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {liveAi.rules.map((r) => (
              <div
                key={r.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-sm">{r.canonical_key}</div>
                  <div style={{ color: 'var(--muted)' }}>
                    {r.condition_key} · {r.delivery_basis_key} ·{' '}
                    {r.revoked_at ? 'Revoked' : `Expires ${new Date(r.expires_at).toLocaleDateString()}`}
                  </div>
                </div>
                {canWrite && !r.revoked_at && (
                  <button
                    type="button"
                    onClick={() => setLiveRuleTarget(r)}
                    className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer"
                    style={{ border: '1px solid var(--line)', color: 'var(--red)' }}
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {liveRuleTarget && (
        <ConfirmActionModal
          open={Boolean(liveRuleTarget)}
          title={`Revoke ${liveRuleTarget.canonical_key}?`}
          description="Requires fresh 6-digit MFA (<= 5 min). Immediately stops Marts AI from using this comparison rule."
          confirmLabel="Revoke Rule"
          destructive
          onClose={() => setLiveRuleTarget(null)}
          onConfirm={(reason) => {
            const target = liveRuleTarget;
            setLiveMsg('');
            void (async () => {
              try {
                await adminAiApi.revokeRule(target.id, {
                  client_id: crypto.randomUUID(),
                  reason,
                  acknowledged: true,
                });
                setLiveMsg(`Revoked ${target.canonical_key}.`);
                await loadLiveAi();
              } catch (err) {
                setLiveMsg(err instanceof Error ? err.message : 'Revoke failed');
              }
            })();
          }}
        />
      )}
    </div>
  );
}
