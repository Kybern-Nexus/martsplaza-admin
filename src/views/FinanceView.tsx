import { useState } from 'react';
import { Info, Landmark, ShieldCheck } from 'lucide-react';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { FinanceCaseItem } from '../types/admin';
import { formatNgn, roleCanWrite } from '../utils/format';

export function FinanceView() {
  const { financeCases, merchants, buyers, activeRole, updateFinanceCase } = useAdmin();
  const canWrite = roleCanWrite(activeRole);
  const [actionModal, setActionModal] = useState<{
    item: FinanceCaseItem;
    nextState: FinanceCaseItem['state'];
    label: string;
  } | null>(null);

  const totalEscrow = merchants.reduce((s, m) => s + m.escrowHeldNgn, 0);
  const totalDisputed = merchants.reduce((s, m) => s + m.disputedNgn, 0);
  const totalPayoutReady = merchants.reduce((s, m) => s + m.availablePayoutNgn, 0);
  const totalStoreCredit = merchants.reduce((s, m) => s + m.storeCreditOwedNgn, 0);
  const totalBuyerWallet = buyers.reduce((s, b) => s + b.walletBalanceNgn + b.walletPendingNgn, 0);

  return (
    <div className="space-y-6">
      <div>
        <p className="mp-eyebrow">Money & Escrow Oversight</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">Finance, Payouts & Refunds</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Monitor funds held in Payluk escrow, review payment/payout exceptions, and track buyer refund wallets and same-store credits.
        </p>
      </div>

      {/* Safety Notice */}
      <div
        className="flex items-start gap-3 rounded-2xl p-4 text-xs leading-relaxed"
        style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}
      >
        <Info size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--orange)' }} />
        <div>
          <strong className="font-bold" style={{ color: 'var(--orange)' }}>
            Financial Protection Rule:
          </strong>{' '}
          Review actions here record notes, request evidence, or keep funds safely held. Actual bank transfers only happen after verified confirmation from <strong>Payluk</strong> so money can never be moved by mistake.
        </div>
      </div>

      {/* 4 Custody Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="mp-featured-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--lime)' }}>
            Held in Escrow
          </div>
          <div className="mt-2 text-2xl font-extrabold">{formatNgn(totalEscrow)}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--featured-muted)' }}>
            {formatNgn(totalDisputed)} currently disputed
          </div>
        </div>
        <div className="mp-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Ready for Seller Payout
          </div>
          <div className="mt-2 text-2xl font-extrabold" style={{ color: 'var(--green)' }}>
            {formatNgn(totalPayoutReady)}
          </div>
          <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Cleared post-receipt orders</div>
        </div>
        <div className="mp-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Buyer Refund Wallets
          </div>
          <div className="mt-2 text-2xl font-extrabold">{formatNgn(totalBuyerWallet)}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Available + pending bank transfers</div>
        </div>
        <div className="mp-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Same-Store Credit Debt
          </div>
          <div className="mt-2 text-2xl font-extrabold">{formatNgn(totalStoreCredit)}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Tracked for store-closure protection</div>
        </div>
      </div>

      {/* Payluk & Reconciliation Queue */}
      <section className="mp-card overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--line)' }}>
          <div>
            <h2 className="text-base font-bold">Payment, Payout & Refund Reviews</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Cases flagged for human verification with Payluk
            </p>
          </div>
          <Landmark size={18} style={{ color: 'var(--orange)' }} />
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
          {financeCases.map((fc) => (
            <div key={fc.id} className="p-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-sm">{fc.reference}</span>
                  <StatusPill label={fc.kind} tone="brand" />
                  <StatusPill
                    label={fc.state}
                    tone={
                      fc.state === 'Confirmed'
                        ? 'green'
                        : fc.state === 'Open'
                          ? 'red'
                          : fc.state === 'Kept Held'
                            ? 'amber'
                            : 'blue'
                    }
                  />
                  <span className="text-sm font-extrabold">{formatNgn(fc.amountNgn)}</span>
                </div>
                <div className="text-xs font-semibold">
                  {fc.partyName} · Ref: {fc.orderOrTargetRef} · Provider: {fc.provider}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {fc.reason}
                </p>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Opened {fc.createdAt} · Assigned: {fc.assignedTo}
                </div>
              </div>

              {canWrite && (
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setActionModal({
                        item: fc,
                        nextState: 'Under Review',
                        label: 'Acknowledge & Start Review',
                      })
                    }
                    className="mp-btn-secondary text-xs py-1.5 px-3"
                  >
                    Acknowledge
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActionModal({
                        item: fc,
                        nextState: 'Awaiting Provider',
                        label: 'Request Payluk Evidence',
                      })
                    }
                    className="mp-btn-secondary text-xs py-1.5 px-3"
                  >
                    Request Evidence
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActionModal({
                        item: fc,
                        nextState: 'Kept Held',
                        label: 'Keep Funds Held',
                      })
                    }
                    className="mp-btn-secondary text-xs py-1.5 px-3"
                  >
                    Keep Held
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActionModal({
                        item: fc,
                        nextState: 'Confirmed',
                        label: 'Mark Provider Evidence Verified',
                      })
                    }
                    className="mp-btn-primary text-xs py-1.5 px-3"
                  >
                    Record Verified
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Store Credit Debt Watchlist */}
      <section className="mp-card p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} style={{ color: 'var(--green)' }} />
          <h2 className="text-base font-bold">Stores Holding Same-Store Refund Credit</h2>
        </div>
        <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
          If a store with outstanding store credit closes or is suspended, buyers must be protected under the Refund Policy.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {merchants
            .filter((m) => m.storeCreditOwedNgn > 0)
            .map((m) => (
              <div
                key={m.id}
                className="rounded-xl p-3.5 flex items-center justify-between"
                style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
              >
                <div>
                  <div className="text-sm font-bold">{m.storeName}</div>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>Store status: {m.storeStatus}</div>
                </div>
                <div className="text-sm font-extrabold" style={{ color: m.storeStatus === 'Suspended' ? 'var(--red)' : 'var(--ink)' }}>
                  {formatNgn(m.storeCreditOwedNgn)}
                </div>
              </div>
            ))}
        </div>
      </section>

      {actionModal && (
        <ConfirmActionModal
          open={Boolean(actionModal)}
          title={`${actionModal.label} — ${actionModal.item.reference}`}
          description="This records your financial review decision and audit note. No bank transfer is triggered directly by this button."
          confirmLabel={actionModal.label}
          onClose={() => setActionModal(null)}
          onConfirm={(reason) =>
            updateFinanceCase(
              actionModal.item.id,
              actionModal.nextState,
              actionModal.label,
              reason
            )
          }
        />
      )}
    </div>
  );
}
