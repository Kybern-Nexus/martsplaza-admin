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
import { SALES_TREND_14D } from '../data/seedData';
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

  // SVG Trend Chart math
  const width = 620;
  const height = 180;
  const padX = 24;
  const padY = 18;
  const maxGmv = Math.max(...SALES_TREND_14D.map((d) => d.gmv)) * 1.1;
  const minGmv = Math.min(...SALES_TREND_14D.map((d) => d.gmv)) * 0.85;
  const points = SALES_TREND_14D.map((d, i) => {
    const x = padX + (i / (SALES_TREND_14D.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((d.gmv - minGmv) / (maxGmv - minGmv)) * (height - padY * 2);
    return { ...d, x, y };
  });
  const lineStr = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr = `${padX},${height - padY} ${lineStr} ${width - padX},${height - padY}`;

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
              <h2 className="text-base font-bold">Daily Sales Trend (Last 14 Days)</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                Confirmed paid orders across all active Nigerian stores
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs" style={{ color: 'var(--muted)' }}>Today&apos;s Sales</div>
              <div className="text-lg font-extrabold" style={{ color: 'var(--orange)' }}>
                {formatNgn(SALES_TREND_14D[SALES_TREND_14D.length - 1].gmv)}
              </div>
            </div>
          </div>

          <div className="mt-4 w-full overflow-x-auto">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[420px]" role="img" aria-label="14-day sales trend chart">
              <defs>
                <linearGradient id="mpSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-line)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--chart-line)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padY + ratio * (height - padY * 2);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    x2={width - padX}
                    y1={y}
                    y2={y}
                    stroke="var(--chart-grid)"
                    strokeDasharray="4 4"
                  />
                );
              })}
              <polygon points={areaStr} fill="url(#mpSalesFill)" />
              <polyline
                fill="none"
                stroke="var(--chart-line)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={lineStr}
              />
              {points.map((p) => (
                <g key={p.day}>
                  <circle cx={p.x} cy={p.y} r="4.5" fill="var(--surface)" stroke="var(--chart-line)" strokeWidth="2.5">
                    <title>{`${p.day}: ${formatNgn(p.gmv)} (${p.orders} orders)`}</title>
                  </circle>
                </g>
              ))}
            </svg>
            <div className="mt-1 flex justify-between px-4 text-[11px]" style={{ color: 'var(--muted)' }}>
              <span>{SALES_TREND_14D[0].day}</span>
              <span>{SALES_TREND_14D[4].day}</span>
              <span>{SALES_TREND_14D[9].day}</span>
              <span>{SALES_TREND_14D[SALES_TREND_14D.length - 1].day}</span>
            </div>
          </div>

          {/* Quick Platform Pulse Footer */}
          <div className="mt-4 grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-3" style={{ borderColor: 'var(--line)' }}>
            <div className="flex items-center gap-2.5">
              <Package size={16} style={{ color: 'var(--orange)' }} />
              <div className="text-xs">
                <div className="font-bold">Shipbubble Deliveries</div>
                <div style={{ color: 'var(--muted)' }}>94% on-time this week</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Scale size={16} style={{ color: 'var(--green)' }} />
              <div className="text-xs">
                <div className="font-bold">Dispute Resolution</div>
                <div style={{ color: 'var(--muted)' }}>Avg 14 hrs response</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Bot size={16} style={{ color: 'var(--blue)' }} />
              <div className="text-xs">
                <div className="font-bold">Marts AI Assistant</div>
                <div style={{ color: 'var(--muted)' }}>42% of daily budget used</div>
              </div>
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
