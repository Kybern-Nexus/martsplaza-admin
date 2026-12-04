import { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Landmark,
  MapPin,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldBan,
  ShieldCheck,
  Star,
  Tag,
  UserX,
} from 'lucide-react';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { MerchantStore } from '../types/admin';
import { formatNgn, roleCanWrite } from '../utils/format';

type ModalKind =
  | null
  | 'suspend_store'
  | 'toggle_orders'
  | 'approve_waiver'
  | 'standard_waiver'
  | 'verify_business'
  | 'stop_promo'
  | 'suspend_owner';

export function MerchantsView() {
  const {
    merchants,
    activeRole,
    globalSearch,
    toggleStoreSuspension,
    toggleStoreAcceptingOrders,
    updateStoreVerification,
    resolveMerchantWaiver,
    disableStorePromotion,
    toggleMerchantOwnerSuspension,
  } = useAdmin();

  const canWrite = roleCanWrite(activeRole);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'waiver_blocked' | 'bank_review' | 'promo'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(merchants[0]?.id ?? null);
  const [modalKind, setModalKind] = useState<ModalKind>(null);

  const query = (search || globalSearch).trim().toLowerCase();

  const filtered = merchants.filter((m) => {
    if (filter === 'active' && m.storeStatus !== 'Active') return false;
    if (filter === 'suspended' && m.storeStatus !== 'Suspended') return false;
    if (filter === 'waiver_blocked' && m.waiverStatus !== 'Needs Approval (Checkout Blocked)') return false;
    if (filter === 'bank_review' && m.bankStatus !== 'Needs Review') return false;
    if (filter === 'promo' && !m.activePromotion) return false;
    if (!query) return true;
    return (
      m.storeName.toLowerCase().includes(query) ||
      m.ownerName.toLowerCase().includes(query) ||
      m.ownerEmail.toLowerCase().includes(query) ||
      m.code.toLowerCase().includes(query) ||
      m.state.toLowerCase().includes(query) ||
      m.category.toLowerCase().includes(query)
    );
  });

  const selected: MerchantStore | null =
    merchants.find((m) => m.id === selectedId) ?? filtered[0] ?? null;

  const activeCount = merchants.filter((m) => m.storeStatus === 'Active').length;
  const blockedCount = merchants.filter((m) => m.waiverStatus === 'Needs Approval (Checkout Blocked)').length;
  const suspendedCount = merchants.filter((m) => m.storeStatus === 'Suspended').length;
  const totalPayoutReady = merchants.reduce((s, m) => s + m.availablePayoutNgn, 0);

  const getModalConfig = (m: MerchantStore, kind: ModalKind) => {
    switch (kind) {
      case 'suspend_store':
        return {
          title: m.storeStatus === 'Suspended' ? `Unsuspend ${m.storeName}?` : `Suspend ${m.storeName}?`,
          description:
            m.storeStatus === 'Suspended'
              ? 'This makes the store and its products visible to shoppers again and allows the merchant to resume editing.'
              : 'Suspending immediately hides the store and all its listings from shoppers, pauses new orders, and locks merchant edits until reviewed.',
          confirmLabel: m.storeStatus === 'Suspended' ? 'Unsuspend Store' : 'Suspend Store',
          destructive: m.storeStatus !== 'Suspended',
          onConfirm: (r: string) => toggleStoreSuspension(m.id, r),
        };
      case 'toggle_orders':
        return {
          title: m.acceptingOrders ? `Pause new orders for ${m.storeName}?` : `Resume orders for ${m.storeName}?`,
          description: m.acceptingOrders
            ? 'The storefront stays visible, but shoppers cannot check out while your team reviews an issue.'
            : 'Shoppers will be able to place new orders with this store again.',
          confirmLabel: m.acceptingOrders ? 'Pause Orders' : 'Resume Orders',
          destructive: false,
          onConfirm: (r: string) => toggleStoreAcceptingOrders(m.id, r),
        };
      case 'approve_waiver':
        return {
          title: `Approve 30-day launch waiver for ${m.storeName}?`,
          description: 'Confirms this merchant is on the launch waitlist, grants 0% commission for 30 days, and immediately unblocks customer checkout.',
          confirmLabel: 'Approve 30-Day Waiver',
          destructive: false,
          onConfirm: (r: string) => resolveMerchantWaiver(m.id, 'approve_waiver', r),
        };
      case 'standard_waiver':
        return {
          title: `Set ${m.storeName} to standard 5% commission?`,
          description: 'Clears the waitlist review hold and immediately unblocks customer checkout under the standard 5% platform commission.',
          confirmLabel: 'Clear Review (5% Standard)',
          destructive: false,
          onConfirm: (r: string) => resolveMerchantWaiver(m.id, 'standard_commission', r),
        };
      case 'verify_business':
        return {
          title: `Mark ${m.storeName} as Business Verified?`,
          description: 'Grants the verified merchant badge after confirming store identity and bank ownership.',
          confirmLabel: 'Grant Verified Badge',
          destructive: false,
          onConfirm: (r: string) => updateStoreVerification(m.id, 'Business Verified', r),
        };
      case 'stop_promo':
        return {
          title: `Stop promotion for ${m.storeName}?`,
          description: `Immediately turns off "${m.activePromotion?.title}" so shoppers no longer receive the promotional discount.`,
          confirmLabel: 'Stop Promotion',
          destructive: true,
          onConfirm: (r: string) => disableStorePromotion(m.id, r),
        };
      case 'suspend_owner':
        return {
          title:
            m.ownerStatus === 'Active'
              ? `Suspend owner account (${m.ownerName})?`
              : `Reactivate owner account (${m.ownerName})?`,
          description:
            m.ownerStatus === 'Active'
              ? 'Signs the merchant out of all devices and also suspends their store.'
              : 'Restores login access for the store owner (you can unsuspend the store separately).',
          confirmLabel: m.ownerStatus === 'Active' ? 'Suspend Owner' : 'Reactivate Owner',
          destructive: m.ownerStatus === 'Active',
          onConfirm: (r: string) => toggleMerchantOwnerSuspension(m.id, r),
        };
      default:
        return null;
    }
  };

  const modalCfg = selected && modalKind ? getModalConfig(selected, modalKind) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="mp-eyebrow">Sellers & Storefronts</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">Merchants & Stores</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Manage store owners and storefronts, check bank payout readiness, unblock waitlist waivers, pause orders, or suspend violating stores.
        </p>
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Active Stores</div>
          <div className="mt-1 text-2xl font-extrabold" style={{ color: 'var(--green)' }}>
            {activeCount} / {merchants.length}
          </div>
        </div>
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Checkout Blocked</div>
          <div className="mt-1 text-2xl font-extrabold" style={{ color: blockedCount > 0 ? 'var(--amber)' : 'var(--green)' }}>
            {blockedCount}
          </div>
        </div>
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Suspended Stores</div>
          <div className="mt-1 text-2xl font-extrabold" style={{ color: 'var(--red)' }}>{suspendedCount}</div>
        </div>
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Available Payouts</div>
          <div className="mt-1 text-2xl font-extrabold">{formatNgn(totalPayoutReady)}</div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="mp-card p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search store name, owner, email, category, or state..."
            className="mp-input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Stores'],
              ['active', 'Active'],
              ['waiver_blocked', `Waiver Review (${blockedCount})`],
              ['bank_review', 'Bank Review'],
              ['suspended', 'Suspended'],
              ['promo', 'Running Promo'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: filter === id ? 'var(--action-bg)' : 'var(--paper)',
                color: filter === id ? 'var(--action-text)' : 'var(--ink)',
                border: `1px solid ${filter === id ? 'transparent' : 'var(--line)'}`,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Split Layout: Merchants List + Store 360° Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="mp-card overflow-hidden xl:col-span-7">
          <div className="border-b px-4 py-3 text-xs font-bold uppercase tracking-wider" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            {filtered.length} Merchant Store{filtered.length === 1 ? '' : 's'}
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {filtered.map((m) => {
              const isSelected = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className="w-full p-4 text-left transition-colors cursor-pointer flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  style={{ backgroundColor: isSelected ? 'var(--peach)' : 'transparent' }}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm">{m.storeName}</span>
                      <span className="text-xs" style={{ color: 'var(--muted)' }}>{m.code}</span>
                      <StatusPill
                        label={m.storeStatus}
                        tone={
                          m.storeStatus === 'Active'
                            ? 'green'
                            : m.storeStatus === 'Suspended'
                              ? 'red'
                              : 'neutral'
                        }
                      />
                      {m.waiverStatus === 'Needs Approval (Checkout Blocked)' && (
                        <StatusPill label="Checkout blocked" tone="amber" />
                      )}
                      {m.bankStatus === 'Needs Review' && (
                        <StatusPill label="Bank review" tone="amber" />
                      )}
                      {!m.acceptingOrders && m.storeStatus === 'Active' && (
                        <StatusPill label="Orders paused" tone="neutral" />
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                      <span>Owner: {m.ownerName}</span>
                      <span>{m.city}, {m.state}</span>
                      <span>{m.category}</span>
                    </div>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <div className="text-sm font-bold">{formatNgn(m.totalSalesNgn)}</div>
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>
                      {m.productCount} products · ★ {m.rating.toFixed(1)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Store & Merchant 360° Inspector */}
        <div className="xl:col-span-5">
          {selected ? (
            <div className="mp-card p-5 space-y-5 sticky top-20">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold">{selected.storeName}</h2>
                  <StatusPill
                    label={selected.storeStatus}
                    tone={
                      selected.storeStatus === 'Active'
                        ? 'green'
                        : selected.storeStatus === 'Suspended'
                          ? 'red'
                          : 'neutral'
                    }
                  />
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  {selected.code} · {selected.category} · Joined {selected.joinedAt} · ★ {selected.rating.toFixed(1)}
                </p>
              </div>

              {/* Critical Banner: Checkout Blocked on Waiver Review */}
              {selected.waiverStatus === 'Needs Approval (Checkout Blocked)' && (
                <div
                  className="rounded-xl p-3.5 space-y-2.5"
                  style={{ backgroundColor: 'var(--amber-soft)', border: '1px solid var(--amber)' }}
                >
                  <div className="flex items-start gap-2 text-xs" style={{ color: 'var(--amber)' }}>
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-bold">Checkout Blocked — Waitlist Waiver Review Needed</strong>
                      Customers cannot pay at this store until an admin approves their 30-day launch waiver or moves them to the standard 5% commission.
                    </div>
                  </div>
                  {canWrite && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setModalKind('approve_waiver')}
                        className="mp-btn-primary text-xs py-1.5 px-3"
                      >
                        Approve 30-Day Waiver
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalKind('standard_waiver')}
                        className="mp-btn-secondary text-xs py-1.5 px-3"
                      >
                        Set Standard 5%
                      </button>
                    </div>
                  )}
                </div>
              )}

              {selected.storeStatus === 'Suspended' && selected.suspensionReason && (
                <div className="rounded-xl p-3 text-xs" style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red)' }}>
                  <strong className="block font-bold">Store Suspended</strong>
                  {selected.suspensionReason}
                </div>
              )}

              {/* Owner & Store Info */}
              <div className="rounded-xl p-3.5 space-y-2 text-xs" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--muted)' }}>Merchant Owner</span>
                  <span className="font-bold">
                    {selected.ownerName}{' '}
                    {selected.ownerStatus === 'Suspended' && (
                      <span style={{ color: 'var(--red)' }}>(Suspended)</span>
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--muted)' }}>Contact</span>
                  <span className="font-semibold">{selected.ownerEmail} · {selected.ownerPhone}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                    <MapPin size={13} /> Location
                  </span>
                  <span className="font-semibold">{selected.city}, {selected.state}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                    <Clock size={13} /> Hours
                  </span>
                  <span className="font-semibold">{selected.hours}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                    <Landmark size={13} /> Payout Bank (Payluk)
                  </span>
                  <span className="font-semibold">
                    {selected.maskedBank} ({selected.bankStatus})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                    <BadgeCheck size={13} /> Verification & Plan
                  </span>
                  <span className="font-semibold">
                    {selected.verificationBadge} · {selected.waiverStatus}
                  </span>
                </div>
              </div>

              {/* Money Snapshot */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Escrow Held</div>
                  <div className="mt-0.5 text-sm font-extrabold">{formatNgn(selected.escrowHeldNgn)}</div>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Available Payout</div>
                  <div className="mt-0.5 text-sm font-extrabold" style={{ color: 'var(--green)' }}>
                    {formatNgn(selected.availablePayoutNgn)}
                  </div>
                </div>
                <div className="rounded-xl p-3 col-span-2 sm:col-span-1" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Store Credit Debt</div>
                  <div className="mt-0.5 text-sm font-extrabold">{formatNgn(selected.storeCreditOwedNgn)}</div>
                </div>
              </div>

              {/* Active Promotion */}
              {selected.activePromotion && (
                <div className="flex items-center justify-between gap-2 rounded-xl p-3 text-xs" style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}>
                  <div>
                    <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--orange)' }}>
                      <Tag size={13} /> Active Promo: {selected.activePromotion.title}
                    </div>
                    <div style={{ color: 'var(--muted)' }}>
                      {formatNgn(selected.activePromotion.discountNgn)} off · Ends {selected.activePromotion.endsAt}
                    </div>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => setModalKind('stop_promo')}
                      className="rounded-lg px-2.5 py-1 font-bold cursor-pointer"
                      style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red)' }}
                    >
                      Stop Promo
                    </button>
                  )}
                </div>
              )}

              {/* Governance Actions */}
              <div className="border-t pt-4 space-y-2.5" style={{ borderColor: 'var(--line)' }}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  Merchant & Store Controls
                </div>
                {!canWrite ? (
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    Read-Only Auditor role cannot modify stores.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={selected.storeStatus === 'Suspended'}
                      onClick={() => setModalKind('toggle_orders')}
                      className="mp-btn-secondary flex items-center justify-center gap-1.5 text-xs disabled:opacity-45"
                    >
                      {selected.acceptingOrders ? (
                        <>
                          <PauseCircle size={14} /> Pause Orders
                        </>
                      ) : (
                        <>
                          <PlayCircle size={14} /> Resume Orders
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={selected.verificationBadge === 'Business Verified'}
                      onClick={() => setModalKind('verify_business')}
                      className="mp-btn-secondary flex items-center justify-center gap-1.5 text-xs disabled:opacity-45"
                    >
                      <Star size={14} /> Verify Business
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalKind('suspend_owner')}
                      className="mp-btn-secondary flex items-center justify-center gap-1.5 text-xs"
                    >
                      <UserX size={14} />{' '}
                      {selected.ownerStatus === 'Active' ? 'Suspend Owner' : 'Reactivate Owner'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalKind('suspend_store')}
                      className={`flex items-center justify-center gap-1.5 text-xs ${
                        selected.storeStatus === 'Suspended' ? 'mp-btn-primary' : 'mp-btn-danger'
                      }`}
                    >
                      {selected.storeStatus === 'Suspended' ? (
                        <>
                          <ShieldCheck size={14} /> Unsuspend Store
                        </>
                      ) : (
                        <>
                          <ShieldBan size={14} /> Suspend Store
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Confirmation Modal */}
      {modalCfg && (
        <ConfirmActionModal
          open={Boolean(modalKind)}
          title={modalCfg.title}
          description={modalCfg.description}
          confirmLabel={modalCfg.confirmLabel}
          destructive={modalCfg.destructive}
          onClose={() => setModalKind(null)}
          onConfirm={modalCfg.onConfirm}
        />
      )}
    </div>
  );
}
