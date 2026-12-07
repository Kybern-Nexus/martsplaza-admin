import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Landmark,
  Package,
  Scale,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { adminOverviewApi, type BackendOverview } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import { ROLE_ALLOWED_SECTIONS, formatNgn } from '../utils/format';

export function OverviewView() {
  const {
    activeRole,
    buyers,
    merchants,
    orders,
    disputes,
    financeCases,
    reviews,
    auditLogs,
    setActiveSection,
  } = useAdmin();

  const allowedSections = ROLE_ALLOWED_SECTIONS[activeRole];
  const canSee = (sec: (typeof allowedSections)[number]) => allowedSections.includes(sec);

  const [liveOverview, setLiveOverview] = useState<BackendOverview | null>(null);
  useEffect(() => {
    void adminOverviewApi
      .get()
      .then(setLiveOverview)
      .catch(() => setLiveOverview(null));
  }, []);

  const totalGmv = liveOverview
    ? Number(liveOverview.gmv_minor) / 100
    : merchants.reduce((s, m) => s + m.totalSalesNgn, 0);
  const totalEscrow = merchants.reduce((s, m) => s + m.escrowHeldNgn, 0);
  const totalDisputed = merchants.reduce((s, m) => s + m.disputedNgn, 0);
  const activeBuyers = liveOverview
    ? liveOverview.total_buyers
    : buyers.filter((b) => b.status === 'Active').length;
  const activeMerchants = liveOverview
    ? liveOverview.active_stores
    : merchants.filter((m) => m.storeStatus === 'Active').length;
  const blockedWaiverCount = merchants.filter(
    (m) => m.waiverStatus === 'Needs Approval (Checkout Blocked)'
  ).length;
  const openDisputesCount = liveOverview
    ? liveOverview.attention.open_disputes
    : disputes.filter((d) => d.status !== 'Resolved').length;
  const overdueOrdersCount = orders.filter((o) => o.overdue).length;
  const openFinanceCount = liveOverview
    ? liveOverview.attention.open_finance_holds +
      liveOverview.attention.stuck_releases +
      liveOverview.attention.stuck_payouts
    : financeCases.filter((f) => f.state !== 'Confirmed').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'Pending Review').length;

  const attentionItems = [
    {
      count: blockedWaiverCount,
      title: 'Merchant checkout blocked (Waiver review)',
      detail: 'Approve or clear launch waiver status so the merchant can accept customer payments.',
      cta: 'Review Merchants',
      section: 'merchants' as const,
      tone: 'amber' as const,
    },
    {
      count: openDisputesCount,
      title: 'Open buyer–seller disputes',
      detail: 'Review evidence, assign agents, or record fair outcomes before the 48-hour deadline.',
      cta: 'Open Disputes',
      section: 'disputes' as const,
      tone: 'red' as const,
    },
    {
      count: openFinanceCount,
      title: 'Payment & payout items needing review',
      detail: 'Check held settlements, bank updates, and pending buyer wallet withdrawals.',
      cta: 'Open Finance',
      section: 'finance' as const,
      tone: 'brand' as const,
    },
    {
      count: overdueOrdersCount,
      title: 'Overdue deliveries & payment recoveries',
      detail: 'Refresh stalled Shipbubble tracking or follow up on missed seller deadlines.',
      cta: 'View Orders',
      section: 'orders' as const,
      tone: 'amber' as const,
    },
    {
      count: pendingReviewsCount,
      title: 'Reported customer reviews awaiting check',
      detail: 'Hide spam/personal info or mark safe without deleting original history.',
      cta: 'Moderate Reviews',
      section: 'catalog' as const,
      tone: 'blue' as const,
    },
  ].filter((item) => item.count > 0 && canSee(item.section));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mp-eyebrow">Marketplace Control Room</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight" style={{ color: 'var(--ink)' }}>
            MartsPlaza Overview
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Live summary of buyers, merchants, orders, escrow funds, and items needing your attention.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canSee('buyers') && (
            <button type="button" onClick={() => setActiveSection('buyers')} className="mp-btn-secondary flex items-center gap-2">
              <Users size={16} /> Manage Buyers
            </button>
          )}
          {canSee('merchants') && (
            <button type="button" onClick={() => setActiveSection('merchants')} className="mp-btn-primary flex items-center gap-2">
              <Store size={16} /> Manage Merchants
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Grid (matches MartsPlaza MerchantDashboard layout) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="mp-featured-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--lime)' }}>
              Total Marketplace Sales
            </span>
            <TrendingUp size={18} style={{ color: 'var(--lime)' }} />
          </div>
          <div className="mt-3 text-3xl font-extrabold tracking-tight">{formatNgn(totalGmv)}</div>
          <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: 'var(--featured-muted)' }}>
            <span className="rounded-full px-2 py-0.5 font-semibold" style={{ backgroundColor: 'rgba(225,226,142,0.18)', color: 'var(--lime)' }}>
              +18.4% vs last 14 days
            </span>
            <span>Across {merchants.length} stores</span>
          </div>
        </div>

        <div className="mp-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Buyers (Shoppers)
            </span>
            <Users size={18} style={{ color: 'var(--orange)' }} />
          </div>
          <div className="mt-3 text-3xl font-extrabold tracking-tight">{buyers.length}</div>
          <div className="mt-2 flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>{activeBuyers} active · {buyers.length - activeBuyers} suspended</span>
            {canSee('buyers') && (
              <button
                type="button"
                onClick={() => setActiveSection('buyers')}
                className="font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--orange)' }}
              >
                View all →
              </button>
            )}
          </div>
        </div>

        <div className="mp-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Merchants & Stores
            </span>
            <Store size={18} style={{ color: 'var(--orange)' }} />
          </div>
          <div className="mt-3 text-3xl font-extrabold tracking-tight">{merchants.length}</div>
          <div className="mt-2 flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>{activeMerchants} active · {blockedWaiverCount} needs approval</span>
            {canSee('merchants') && (
              <button
                type="button"
                onClick={() => setActiveSection('merchants')}
                className="font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--orange)' }}
              >
                View all →
              </button>
            )}
          </div>
        </div>

        <div className="mp-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Held Safely in Escrow
            </span>
            <Landmark size={18} style={{ color: 'var(--green)' }} />
          </div>
          <div className="mt-3 text-3xl font-extrabold tracking-tight">{formatNgn(totalEscrow)}</div>
          <div className="mt-2 flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>{formatNgn(totalDisputed)} in open disputes</span>
            {canSee('finance') && (
              <button
                type="button"
                onClick={() => setActiveSection('finance')}
                className="font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--orange)' }}
              >
                Finance →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Row: Needs Attention + 14-Day Sales Trend */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Needs Attention Right Now */}
        <section className="mp-card p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Needs Attention Right Now</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                Priority items waiting for a team decision
              </p>
            </div>
            <AlertCircle size={18} style={{ color: 'var(--orange)' }} />
          </div>

          <div className="mt-4 space-y-3">
            {attentionItems.length === 0 ? (
              <div
                className="rounded-xl p-4 text-sm font-medium"
                style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green)' }}
              >
                All clear! No urgent queues are waiting right now.
              </div>
            ) : (
              attentionItems.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start justify-between gap-3 rounded-xl p-3.5"
                  style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill label={`${item.count} pending`} tone={item.tone} />
                      <span className="text-sm font-bold">{item.title}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {item.detail}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection(item.section)}
                    className="shrink-0 flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--peach)', color: 'var(--orange)' }}
                  >
                    {item.cta}
                    <ArrowRight size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 14-Day Gross Paid Sales Trend */}
        <section className="mp-card p-5 xl:col-span-7 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Live Marketplace Pulse</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                Real-time metrics from /api/v1/admin/analytics/overview
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs" style={{ color: 'var(--muted)' }}>Paid Volume</div>
              <div className="text-lg font-extrabold" style={{ color: 'var(--orange)' }}>
                {formatNgn(Number(liveOverview?.gmv_minor ?? 0) / 100)}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>Buyers</div>
              <div className="mt-1 text-lg font-extrabold">{liveOverview?.total_buyers ?? 0}</div>
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>Active Stores</div>
              <div className="mt-1 text-lg font-extrabold">{liveOverview?.active_stores ?? 0}</div>
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>Paid Orders</div>
              <div className="mt-1 text-lg font-extrabold">{liveOverview?.paid_orders ?? 0}</div>
            </div>
          </div>
        </section>
      </div>

      {/* Recent Admin Activity */}
      <section className="mp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Recent Team Activity</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              Every action you take in this dashboard appears here automatically
            </p>
          </div>
          {canSee('team') && (
            <button
              type="button"
              onClick={() => setActiveSection('team')}
              className="text-xs font-bold hover:underline cursor-pointer"
              style={{ color: 'var(--orange)' }}
            >
              View full Activity Log →
            </button>
          )}
        </div>

        <div className="mt-4 divide-y" style={{ borderColor: 'var(--line)' }}>
          {auditLogs.slice(0, 5).map((log) => (
            <div key={log.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <StatusPill label={log.category} tone="brand" />
                  <span className="font-bold">{log.action}</span>
                  <span style={{ color: 'var(--muted)' }}>on</span>
                  <span className="font-semibold">{log.target}</span>
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  Reason: {log.reason}
                </p>
              </div>
              <div className="shrink-0 text-xs sm:text-right" style={{ color: 'var(--muted)' }}>
                <div className="font-semibold" style={{ color: 'var(--ink)' }}>{log.actor}</div>
                <div>{log.timestamp}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
