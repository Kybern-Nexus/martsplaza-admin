import { useState } from 'react';
import { Bot, CheckCircle2, Gauge, ShieldAlert } from 'lucide-react';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { EquivalenceRule } from '../types/admin';
import { roleCanWrite } from '../utils/format';

export function MartsAiView() {
  const { equivalenceRules, activeRole, toggleEquivalenceRule } = useAdmin();
  const canWrite = roleCanWrite(activeRole);
  const [selectedRule, setSelectedRule] = useState<EquivalenceRule | null>(null);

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
    </div>
  );
}
