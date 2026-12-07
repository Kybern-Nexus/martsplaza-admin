import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import { adminUsersApi, type BackendUserRow } from '../api/client';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { BuyerAccount } from '../types/admin';
import { formatNgn, roleCanWrite } from '../utils/format';

export function BuyersView() {
  const {
    buyers,
    activeRole,
    globalSearch,
    toggleBuyerSuspension,
    signOutBuyerSessions,
    updateBuyerPhone,
    setActiveSection,
  } = useAdmin();

  const canWrite = roleCanWrite(activeRole);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'unverified' | 'review'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(buyers[0]?.id ?? null);

  // Inline phone support form state
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneReason, setPhoneReason] = useState('');

  // Modal state
  const [modalAction, setModalAction] = useState<'suspend' | 'signout' | null>(null);
  const [liveUsers, setLiveUsers] = useState<BackendUserRow[]>([]);
  const [liveReady, setLiveReady] = useState(false);
  const [liveMsg, setLiveMsg] = useState('');
  const [liveModal, setLiveModal] = useState<{
    user: BackendUserRow;
    action: 'suspend' | 'reactivate';
  } | null>(null);

  const loadLiveUsers = useCallback(async (q = '') => {
    try {
      const res = await adminUsersApi.list(q);
      setLiveUsers(res.items);
      setLiveReady(true);
    } catch {
      setLiveReady(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveUsers(search || globalSearch);
  }, [loadLiveUsers, search, globalSearch]);

  const query = (search || globalSearch).trim().toLowerCase();

  const filtered = buyers.filter((b) => {
    if (filter === 'active' && b.status !== 'Active') return false;
    if (filter === 'suspended' && b.status !== 'Suspended') return false;
    if (filter === 'unverified' && b.emailVerified) return false;
    if (filter === 'review' && b.paymentProfile !== 'Needs Review') return false;
    if (!query) return true;
    return (
      b.name.toLowerCase().includes(query) ||
      b.email.toLowerCase().includes(query) ||
      b.phone.toLowerCase().includes(query) ||
      b.code.toLowerCase().includes(query) ||
      b.state.toLowerCase().includes(query)
    );
  });

  const selected: BuyerAccount | null = buyers.find((b) => b.id === selectedId) ?? filtered[0] ?? null;

  const activeCount = buyers.filter((b) => b.status === 'Active').length;
  const suspendedCount = buyers.filter((b) => b.status === 'Suspended').length;
  const walletTotal = buyers.reduce((s, b) => s + b.walletBalanceNgn + b.walletPendingNgn, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="mp-eyebrow">People & Customers</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">Buyers (Users)</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Look up shoppers, check their orders and refund wallet, update phone numbers for checkout support, or suspend accounts.
        </p>
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Total Buyers</div>
          <div className="mt-1 text-2xl font-extrabold">{buyers.length}</div>
        </div>
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Active Accounts</div>
          <div className="mt-1 text-2xl font-extrabold" style={{ color: 'var(--green)' }}>{activeCount}</div>
        </div>
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Suspended</div>
          <div className="mt-1 text-2xl font-extrabold" style={{ color: 'var(--red)' }}>{suspendedCount}</div>
        </div>
        <div className="mp-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Total Buyer Wallets</div>
          <div className="mt-1 text-2xl font-extrabold">{formatNgn(walletTotal)}</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="mp-card p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search buyer by name, email, phone, or state..."
            className="mp-input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Buyers'],
              ['active', 'Active'],
              ['suspended', 'Suspended'],
              ['unverified', 'Unverified Email'],
              ['review', 'Payment Needs Review'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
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

      {/* Split Layout: Buyers List + 360° Buyer Profile Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* List */}
        <div className="mp-card overflow-hidden xl:col-span-7">
          <div className="border-b px-4 py-3 text-xs font-bold uppercase tracking-wider" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            {filtered.length} Buyer{filtered.length === 1 ? '' : 's'} Found
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
                No buyers match your current search or filter.
              </div>
            ) : (
              filtered.map((buyer) => {
                const isSelected = selected?.id === buyer.id;
                return (
                  <button
                    key={buyer.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(buyer.id);
                      setEditingPhone(false);
                    }}
                    className="w-full p-4 text-left transition-colors cursor-pointer flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                    style={{
                      backgroundColor: isSelected ? 'var(--peach)' : 'transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">{buyer.name}</span>
                        <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>{buyer.code}</span>
                        <StatusPill
                          label={buyer.status}
                          tone={buyer.status === 'Active' ? 'green' : 'red'}
                        />
                        {!buyer.emailVerified && <StatusPill label="Email unverified" tone="amber" />}
                        {buyer.paymentProfile === 'Needs Review' && (
                          <StatusPill label="Payment review" tone="amber" />
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                        <span>{buyer.email}</span>
                        <span>{buyer.phone}</span>
                        <span>{buyer.state}</span>
                      </div>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <div className="text-sm font-bold">{formatNgn(buyer.totalSpentNgn)}</div>
                      <div className="text-xs" style={{ color: 'var(--muted)' }}>
                        {buyer.totalOrders} orders · {buyer.activeSessions} device{buyer.activeSessions === 1 ? '' : 's'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* 360° Buyer Profile Inspector */}
        <div className="xl:col-span-5">
          {selected ? (
            <div className="mp-card p-5 space-y-5 sticky top-20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold">{selected.name}</h2>
                    <StatusPill
                      label={selected.status}
                      tone={selected.status === 'Active' ? 'green' : 'red'}
                    />
                  </div>
                  <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                    {selected.code} · Joined {selected.joinedAt} · Last active {selected.lastActiveAt}
                  </p>
                </div>
              </div>

              {selected.status === 'Suspended' && selected.suspensionReason && (
                <div
                  className="rounded-xl p-3 text-xs leading-relaxed"
                  style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red)' }}
                >
                  <strong className="block font-bold">Account Suspended</strong>
                  {selected.suspensionReason}
                </div>
              )}

              {/* Contact & Auth Details */}
              <div className="grid grid-cols-1 gap-2.5 rounded-xl p-3.5 text-sm" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <Mail size={14} /> Email ({selected.authProvider})
                  </span>
                  <span className="font-semibold text-xs truncate">{selected.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <Phone size={14} /> Phone
                  </span>
                  <span className="font-semibold text-xs">{selected.phone}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <MapPin size={14} /> Location
                  </span>
                  <span className="font-semibold text-xs">{selected.state}, Nigeria</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <CheckCircle2 size={14} /> Email & Payment Profile
                  </span>
                  <span className="font-semibold text-xs">
                    {selected.emailVerified ? 'Verified' : 'Unverified'} · Payluk: {selected.paymentProfile}
                  </span>
                </div>
              </div>

              {/* Financial & Activity Snapshot */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Total Spent</div>
                  <div className="mt-0.5 text-sm font-extrabold">{formatNgn(selected.totalSpentNgn)}</div>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                    <Wallet size={12} /> Wallet
                  </div>
                  <div className="mt-0.5 text-sm font-extrabold">{formatNgn(selected.walletBalanceNgn)}</div>
                  {selected.walletPendingNgn > 0 && (
                    <div className="text-[10px]" style={{ color: 'var(--amber)' }}>
                      +{formatNgn(selected.walletPendingNgn)} pending
                    </div>
                  )}
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Devices</div>
                  <div className="mt-0.5 text-sm font-extrabold">{selected.activeSessions} signed in</div>
                </div>
              </div>

              {/* Recent Orders */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Recent Orders
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSection('orders')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--orange)' }}
                  >
                    Open Orders →
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selected.recentOrderCodes.map((code) => (
                    <span
                      key={code}
                      className="rounded-lg px-2.5 py-1 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
                    >
                      {code}
                    </span>
                  ))}
                </div>
              </div>

              {/* Support Phone Update Panel */}
              {editingPhone && canWrite && (
                <div className="rounded-xl p-3.5 space-y-2.5" style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold" style={{ color: 'var(--orange)' }}>
                      Support Phone Update (Verified Identity)
                    </span>
                    <button type="button" onClick={() => setEditingPhone(false)} className="cursor-pointer">
                      <X size={14} />
                    </button>
                  </div>
                  <input
                    type="tel"
                    className="mp-input"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+234 803 000 0000"
                  />
                  <input
                    type="text"
                    className="mp-input"
                    value={phoneReason}
                    onChange={(e) => setPhoneReason(e.target.value)}
                    placeholder="Reason / customer verification note (min 8 chars)"
                  />
                  <button
                    type="button"
                    disabled={phoneInput.trim().length < 10 || phoneReason.trim().length < 8}
                    onClick={() => {
                      updateBuyerPhone(selected.id, phoneInput, phoneReason);
                      setEditingPhone(false);
                      setPhoneReason('');
                    }}
                    className="mp-btn-primary w-full text-xs"
                  >
                    Save New Phone Number
                  </button>
                </div>
              )}

              {/* Admin Actions */}
              <div className="border-t pt-4 space-y-2.5" style={{ borderColor: 'var(--line)' }}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  Buyer Actions
                </div>
                {!canWrite ? (
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    Read-Only Auditor role cannot modify buyer accounts.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneInput(selected.phone);
                        setEditingPhone((v) => !v);
                      }}
                      className="mp-btn-secondary flex items-center justify-center gap-1.5 text-xs"
                    >
                      <Phone size={14} /> Update Phone
                    </button>
                    <button
                      type="button"
                      disabled={selected.activeSessions === 0}
                      onClick={() => setModalAction('signout')}
                      className="mp-btn-secondary flex items-center justify-center gap-1.5 text-xs disabled:opacity-45"
                    >
                      <LogOut size={14} /> Sign Out Devices
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalAction('suspend')}
                      className={`sm:col-span-2 flex items-center justify-center gap-1.5 text-xs ${
                        selected.status === 'Active' ? 'mp-btn-danger' : 'mp-btn-primary'
                      }`}
                    >
                      {selected.status === 'Active' ? (
                        <>
                          <UserX size={15} /> Suspend Buyer Account
                        </>
                      ) : (
                        <>
                          <UserCheck size={15} /> Reactivate Buyer Account
                        </>
                      )}
                    </button>
                  </div>
                )}
                <p className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                  <ShieldAlert size={13} /> Direct login-as-user (impersonation) is disabled for customer security.
                </p>
              </div>
            </div>
          ) : (
            <div className="mp-card p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
              Select a buyer from the list to view their full profile.
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modals */}
      {selected && (
        <>
          <ConfirmActionModal
            open={modalAction === 'suspend'}
            title={
              selected.status === 'Active'
                ? `Suspend ${selected.name}?`
                : `Reactivate ${selected.name}?`
            }
            description={
              selected.status === 'Active'
                ? 'Suspending this buyer immediately signs them out of all devices and blocks them from placing new orders or messaging merchants.'
                : 'Reactivating this account restores normal login, shopping, and wallet access.'
            }
            confirmLabel={selected.status === 'Active' ? 'Suspend Buyer' : 'Reactivate Buyer'}
            destructive={selected.status === 'Active'}
            onClose={() => setModalAction(null)}
            onConfirm={(reason) => toggleBuyerSuspension(selected.id, reason)}
          />
          <ConfirmActionModal
            open={modalAction === 'signout'}
            title={`Sign out all devices for ${selected.name}?`}
            description="This immediately logs the buyer out of all phones and browsers without suspending their account. Helpful if they suspect unauthorized access."
            confirmLabel="Sign Out All Devices"
            onClose={() => setModalAction(null)}
            onConfirm={(reason) => signOutBuyerSessions(selected.id, reason)}
          />
        </>
      )}
      {liveReady && (
        <section className="mp-card overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: 'var(--line)' }}
          >
            <div>
              <h2 className="text-base font-bold">Live Backend Users</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Real user accounts from /api/v1/admin/users (masked PII)
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveUsers(search || globalSearch)}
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
            {liveUsers.map((u) => (
              <div
                key={u.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-sm">{u.name}</div>
                  <div style={{ color: 'var(--muted)' }}>
                    {u.email_masked} {u.phone_masked ? `· ${u.phone_masked}` : ''} · {u.role} ·{' '}
                    {u.is_active ? 'Active' : 'Suspended'}
                  </div>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() =>
                      setLiveModal({ user: u, action: u.is_active ? 'suspend' : 'reactivate' })
                    }
                    className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer"
                    style={{ border: '1px solid var(--line)' }}
                  >
                    {u.is_active ? 'Suspend' : 'Reactivate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {liveModal && (
        <ConfirmActionModal
          open={Boolean(liveModal)}
          title={`${liveModal.action === 'suspend' ? 'Suspend' : 'Reactivate'} ${liveModal.user.name}`}
          description="Requires fresh 6-digit MFA (<= 5 min). Suspending revokes all active browser sessions."
          confirmLabel={liveModal.action === 'suspend' ? 'Suspend Account' : 'Reactivate Account'}
          destructive={liveModal.action === 'suspend'}
          onClose={() => setLiveModal(null)}
          onConfirm={(reason) => {
            const cur = liveModal;
            setLiveMsg('');
            void (async () => {
              try {
                if (cur.action === 'suspend') {
                  await adminUsersApi.suspend(cur.user.id, reason);
                } else {
                  await adminUsersApi.reactivate(cur.user.id, reason);
                }
                setLiveMsg(`Updated ${cur.user.name}.`);
                await loadLiveUsers(search || globalSearch);
              } catch (err) {
                setLiveMsg(err instanceof Error ? err.message : 'Action failed');
              }
            })();
          }}
        />
      )}
    </div>
  );
}
