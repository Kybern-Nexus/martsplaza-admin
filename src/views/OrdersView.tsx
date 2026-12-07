import { useCallback, useEffect, useState } from 'react';
import { Clock, Package, RefreshCw, Search, Store, Truck, User } from 'lucide-react';
import {
  adminOrdersApi,
  adminShippingApi,
  type BackendOrderRow,
  type BackendShippingExceptionRow,
} from '../api/client';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { MarketplaceOrder } from '../types/admin';
import { formatNgn, roleCanWrite } from '../utils/format';

export function OrdersView() {
  const { orders, activeRole, globalSearch, refreshOrderCourier, setActiveSection } = useAdmin();
  const canWrite = roleCanWrite(activeRole);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'overdue' | 'courier' | 'pickup' | 'dispute'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(orders[0]?.id ?? null);
  const [liveOrders, setLiveOrders] = useState<BackendOrderRow[]>([]);
  const [liveExceptions, setLiveExceptions] = useState<BackendShippingExceptionRow[]>([]);
  const [liveReady, setLiveReady] = useState(false);
  const [shippingMsg, setShippingMsg] = useState('');
  const [shippingAction, setShippingAction] = useState<{
    booking: BackendShippingExceptionRow;
    mode: 'refresh' | 'cancel';
  } | null>(null);

  const loadLiveOrders = useCallback(async (q = '') => {
    try {
      const [ordersRes, excRes] = await Promise.all([
        adminOrdersApi.list(q),
        adminShippingApi.listExceptions(),
      ]);
      setLiveOrders(ordersRes.items);
      setLiveExceptions(excRes.items);
      setLiveReady(true);
    } catch {
      setLiveReady(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveOrders(search || globalSearch);
  }, [loadLiveOrders, search, globalSearch]);

  const query = (search || globalSearch).trim().toLowerCase();

  const filtered = orders.filter((o) => {
    if (filter === 'overdue' && !o.overdue) return false;
    if (filter === 'courier' && o.deliveryMethod !== 'Courier (Shipbubble)') return false;
    if (filter === 'pickup' && o.deliveryMethod !== 'Store Pickup') return false;
    if (filter === 'dispute' && !o.hasDispute) return false;
    if (!query) return true;
    return (
      o.reference.toLowerCase().includes(query) ||
      o.buyerName.toLowerCase().includes(query) ||
      o.storeName.toLowerCase().includes(query) ||
      o.itemsSummary.toLowerCase().includes(query)
    );
  });

  const selected: MarketplaceOrder | null = orders.find((o) => o.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <p className="mp-eyebrow">Orders & Logistics</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">Orders & Deliveries</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Track every order across the marketplace, inspect Shipbubble courier deliveries or store pickups, and catch missed deadlines early.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="mp-card p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order code (MP-...), buyer, store, or item..."
            className="mp-input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Orders'],
              ['overdue', 'Overdue / Recovery'],
              ['courier', 'Shipbubble Courier'],
              ['pickup', 'Store Pickup'],
              ['dispute', 'Has Dispute'],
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

      {/* Split Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="mp-card overflow-hidden xl:col-span-7">
          <div className="border-b px-4 py-3 text-xs font-bold uppercase tracking-wider" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            {filtered.length} Order{filtered.length === 1 ? '' : 's'}
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {filtered.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedId(order.id)}
                className="w-full p-4 text-left transition-colors cursor-pointer flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                style={{ backgroundColor: selected?.id === order.id ? 'var(--peach)' : 'transparent' }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm">{order.reference}</span>
                    <StatusPill
                      label={order.paymentStatus}
                      tone={order.paymentStatus === 'Paid' ? 'green' : order.paymentStatus === 'Refund Needed' ? 'red' : 'amber'}
                    />
                    <StatusPill
                      label={order.fulfilmentStatus}
                      tone={order.fulfilmentStatus === 'Delivered' ? 'green' : order.overdue ? 'amber' : 'blue'}
                    />
                    {order.hasDispute && <StatusPill label="Dispute" tone="red" />}
                  </div>
                  <div className="mt-1 text-xs truncate" style={{ color: 'var(--ink)' }}>
                    {order.itemsSummary}
                  </div>
                  <div className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                    {order.buyerName} → {order.storeName} · {order.deliveryMethod}
                  </div>
                </div>
                <div className="shrink-0 sm:text-right">
                  <div className="text-sm font-bold">{formatNgn(order.totalNgn)}</div>
                  <div className="text-xs" style={{ color: order.overdue ? 'var(--red)' : 'var(--muted)' }}>
                    {order.deadlineLabel}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Order 360° Drawer */}
        <div className="xl:col-span-5">
          {selected && (
            <div className="mp-card p-5 space-y-4 sticky top-20">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold">{selected.reference}</h2>
                  <StatusPill
                    label={selected.fulfilmentStatus}
                    tone={selected.fulfilmentStatus === 'Delivered' ? 'green' : selected.overdue ? 'red' : 'blue'}
                  />
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  Placed {selected.createdAt} · {selected.itemCount} item{selected.itemCount === 1 ? '' : 's'}
                </p>
              </div>

              <div className="rounded-xl p-3.5 space-y-2 text-xs" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                <div className="font-bold text-sm">{selected.itemsSummary}</div>
                <div className="flex items-center justify-between pt-1">
                  <span className="flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                    <User size={13} /> Buyer
                  </span>
                  <span className="font-semibold">{selected.buyerName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                    <Store size={13} /> Merchant Store
                  </span>
                  <span className="font-semibold">{selected.storeName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                    <Truck size={13} /> Delivery Method
                  </span>
                  <span className="font-semibold">{selected.deliveryMethod}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                    <Clock size={13} /> Deadline Status
                  </span>
                  <span className="font-semibold" style={{ color: selected.overdue ? 'var(--red)' : 'var(--ink)' }}>
                    {selected.deadlineLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Order Total</div>
                  <div className="mt-0.5 text-base font-extrabold">{formatNgn(selected.totalNgn)}</div>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Platform Commission</div>
                  <div className="mt-0.5 text-base font-extrabold">
                    {selected.commissionNgn === 0 ? '₦0 (Waiver)' : formatNgn(selected.commissionNgn)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}>
                <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--orange)' }}>
                  <Package size={14} /> Latest Delivery & Payment Update
                </div>
                <p className="mt-1 leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {selected.courierNote}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
                {selected.deliveryMethod === 'Courier (Shipbubble)' && canWrite && (
                  <button
                    type="button"
                    onClick={() => refreshOrderCourier(selected.id)}
                    className="mp-btn-secondary flex items-center gap-1.5 text-xs"
                  >
                    <RefreshCw size={14} /> Refresh Courier Status
                  </button>
                )}
                {selected.hasDispute && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('disputes')}
                    className="mp-btn-primary text-xs"
                  >
                    Open Dispute ({selected.disputeCode})
                  </button>
                )}
              </div>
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
              <h2 className="text-base font-bold">Live Backend Orders</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Real marketplace orders from /api/v1/admin/orders
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveOrders(search || globalSearch)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ border: '1px solid var(--line)' }}
            >
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {liveOrders.map((o) => (
              <div
                key={o.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-sm">
                    {o.reference} · {o.store_name}
                  </div>
                  <div style={{ color: 'var(--muted)' }}>
                    {o.status} · {o.method || 'delivery'} ·{' '}
                    {new Date(o.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="font-bold text-sm">
                  {formatNgn(Number(o.known_total_minor) / 100)}
                </div>
              </div>
            ))}
          </div>
          {liveExceptions.length > 0 && (
            <div className="border-t" style={{ borderColor: 'var(--line)' }}>
              <div className="px-5 py-3 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                Shipping Exceptions ({liveExceptions.length})
              </div>
              {shippingMsg && (
                <div className="px-5 pb-2 text-xs font-semibold" style={{ color: 'var(--orange)' }}>
                  {shippingMsg}
                </div>
              )}
              <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
                {liveExceptions.map((exc) => (
                  <div
                    key={exc.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-sm">
                        {exc.store_name} · {exc.state}
                      </div>
                      <div style={{ color: 'var(--muted)' }}>
                        Provider: {exc.provider_id || 'pending'} ·{' '}
                        {new Date(exc.created_at).toLocaleString()}
                      </div>
                    </div>
                    {canWrite && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShippingAction({ booking: exc, mode: 'refresh' })}
                          className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer"
                          style={{ border: '1px solid var(--line)' }}
                        >
                          Refresh
                        </button>
                        <button
                          type="button"
                          onClick={() => setShippingAction({ booking: exc, mode: 'cancel' })}
                          className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer"
                          style={{ border: '1px solid var(--line)', color: 'var(--red)' }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {shippingAction && (
        <ConfirmActionModal
          open={Boolean(shippingAction)}
          title={
            shippingAction.mode === 'refresh'
              ? `Refresh courier status for ${shippingAction.booking.store_name}?`
              : `Cancel shipping booking for ${shippingAction.booking.store_name}?`
          }
          description="Requires fresh 6-digit MFA (<= 5 min). Action is recorded in StaffAudit."
          confirmLabel={shippingAction.mode === 'refresh' ? 'Refresh Status' : 'Cancel Booking'}
          destructive={shippingAction.mode === 'cancel'}
          onClose={() => setShippingAction(null)}
          onConfirm={(reason) => {
            const target = shippingAction;
            setShippingMsg('');
            void (async () => {
              try {
                const payload = {
                  client_id: crypto.randomUUID(),
                  reason,
                  acknowledged: true,
                };
                if (target.mode === 'refresh') {
                  await adminShippingApi.refreshBooking(target.booking.id, payload);
                  setShippingMsg(`Refreshed booking ${target.booking.id}.`);
                } else {
                  const res = await adminShippingApi.cancelBooking(target.booking.id, payload);
                  setShippingMsg(`Cancellation outcome: ${res.outcome}.`);
                }
                await loadLiveOrders(search || globalSearch);
              } catch (err) {
                setShippingMsg(err instanceof Error ? err.message : 'Shipping action failed');
              }
            })();
          }}
        />
      )}
    </div>
  );
}
