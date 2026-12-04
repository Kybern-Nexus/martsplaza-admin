import { useState } from 'react';
import { Archive, CheckCircle2, EyeOff, Flag, FolderPlus, RotateCcw } from 'lucide-react';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { CatalogProductItem, ReportedReviewItem } from '../types/admin';
import { formatNgn, roleCanWrite } from '../utils/format';

export function CatalogReviewsView() {
  const {
    categories,
    products,
    reviews,
    activeRole,
    addCategory,
    toggleCategoryActive,
    toggleProductArchive,
    moderateReview,
  } = useAdmin();

  const canWrite = roleCanWrite(activeRole);
  const [tab, setTab] = useState<'reviews' | 'products' | 'categories'>('reviews');
  const [newCategory, setNewCategory] = useState('');
  const [productModal, setProductModal] = useState<CatalogProductItem | null>(null);
  const [reviewModal, setReviewModal] = useState<{
    review: ReportedReviewItem;
    decision: 'Hidden' | 'Restored' | 'No Violation';
  } | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <p className="mp-eyebrow">Trust & Marketplace Quality</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
          Products, Categories & Reviews
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Moderate reported customer reviews, take down policy-violating product listings, and organize shopping categories.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['reviews', `Reported Reviews (${reviews.filter((r) => r.status === 'Pending Review').length})`],
            ['products', `Product Moderation (${products.length})`],
            ['categories', `Categories (${categories.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="rounded-xl px-4 py-2 text-sm font-bold cursor-pointer"
            style={{
              backgroundColor: tab === id ? 'var(--action-bg)' : 'var(--surface)',
              color: tab === id ? 'var(--action-text)' : 'var(--ink)',
              border: `1px solid ${tab === id ? 'transparent' : 'var(--line)'}`,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Reported Reviews */}
      {tab === 'reviews' && (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div key={rev.id} className="mp-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-sm">{rev.reference}</span>
                  <StatusPill label={`Reported: ${rev.reportReason} (${rev.reportCount})`} tone="amber" />
                  <StatusPill
                    label={rev.status}
                    tone={
                      rev.status === 'Pending Review'
                        ? 'red'
                        : rev.status === 'Hidden'
                          ? 'neutral'
                          : 'green'
                    }
                  />
                </div>
                <span className="text-xs" style={{ color: 'var(--muted)' }}>{rev.createdAt}</span>
              </div>

              <div className="text-xs" style={{ color: 'var(--muted)' }}>
                Store: <strong style={{ color: 'var(--ink)' }}>{rev.storeName}</strong> · Product:{' '}
                <strong style={{ color: 'var(--ink)' }}>{rev.productName}</strong> · Reviewer:{' '}
                <strong style={{ color: 'var(--ink)' }}>{rev.reviewerName}</strong> ({'★'.repeat(rev.rating)})
              </div>

              <blockquote
                className="rounded-xl p-3.5 text-sm italic"
                style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
              >
                &ldquo;{rev.body}&rdquo;
              </blockquote>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  {rev.moderatedBy
                    ? `Last moderated by ${rev.moderatedBy} (original review preserved)`
                    : 'Original review is never deleted — moderation only controls public visibility.'}
                </span>

                {canWrite && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewModal({ review: rev, decision: 'Hidden' })}
                      className="mp-btn-danger flex items-center gap-1.5 text-xs py-1.5 px-3"
                    >
                      <EyeOff size={14} /> Hide Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewModal({ review: rev, decision: 'No Violation' })}
                      className="mp-btn-secondary flex items-center gap-1.5 text-xs py-1.5 px-3"
                    >
                      <CheckCircle2 size={14} /> No Violation
                    </button>
                    {rev.status === 'Hidden' && (
                      <button
                        type="button"
                        onClick={() => setReviewModal({ review: rev, decision: 'Restored' })}
                        className="mp-btn-primary flex items-center gap-1.5 text-xs py-1.5 px-3"
                      >
                        <RotateCcw size={14} /> Restore
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Products Moderation */}
      {tab === 'products' && (
        <div className="mp-card overflow-hidden">
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {products.map((p) => (
              <div key={p.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{p.name}</span>
                    <StatusPill
                      label={p.status}
                      tone={p.status === 'Published' ? 'green' : p.status === 'Archived' ? 'red' : 'neutral'}
                    />
                    {p.negotiable && <StatusPill label="Marts Negotiable" tone="brand" />}
                  </div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                    {p.storeName} · {p.category} · {formatNgn(p.priceNgn)} · Stock: {p.stock}
                  </div>
                  {p.flaggedReason && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}>
                      <Flag size={12} /> {p.flaggedReason}
                    </div>
                  )}
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => setProductModal(p)}
                    className={`shrink-0 flex items-center gap-1.5 text-xs ${
                      p.status === 'Archived' ? 'mp-btn-primary' : 'mp-btn-secondary'
                    }`}
                  >
                    <Archive size={14} />
                    {p.status === 'Archived' ? 'Restore Listing' : 'Take Down Listing'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Categories */}
      {tab === 'categories' && (
        <div className="space-y-4">
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCategory.trim()) return;
                addCategory(newCategory);
                setNewCategory('');
              }}
              className="mp-card p-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                className="mp-input flex-1"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="New marketplace category name (e.g., Baby & Kids)..."
              />
              <button type="submit" className="mp-btn-primary flex items-center justify-center gap-1.5">
                <FolderPlus size={16} /> Add Category
              </button>
            </form>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <div key={cat.id} className="mp-card p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm">{cat.name}</div>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>
                    /{cat.slug} · {cat.productCount} products
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill label={cat.active ? 'Visible' : 'Hidden'} tone={cat.active ? 'green' : 'neutral'} />
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => toggleCategoryActive(cat.id)}
                      className="text-xs font-bold hover:underline cursor-pointer"
                      style={{ color: 'var(--orange)' }}
                    >
                      {cat.active ? 'Hide' : 'Show'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {productModal && (
        <ConfirmActionModal
          open={Boolean(productModal)}
          title={
            productModal.status === 'Archived'
              ? `Restore "${productModal.name}"?`
              : `Take down "${productModal.name}"?`
          }
          description={
            productModal.status === 'Archived'
              ? 'Makes this listing visible to shoppers again.'
              : 'Immediately removes this listing from search and storefront pages and notifies the merchant.'
          }
          confirmLabel={productModal.status === 'Archived' ? 'Restore Listing' : 'Take Down Listing'}
          destructive={productModal.status !== 'Archived'}
          onClose={() => setProductModal(null)}
          onConfirm={(reason) => toggleProductArchive(productModal.id, reason)}
        />
      )}

      {reviewModal && (
        <ConfirmActionModal
          open={Boolean(reviewModal)}
          title={`Mark review ${reviewModal.review.reference} as "${reviewModal.decision}"?`}
          description="Moderation decisions are recorded permanently while preserving the original verified purchase review."
          confirmLabel={`Confirm ${reviewModal.decision}`}
          destructive={reviewModal.decision === 'Hidden'}
          onClose={() => setReviewModal(null)}
          onConfirm={(reason) => moderateReview(reviewModal.review.id, reviewModal.decision, reason)}
        />
      )}
    </div>
  );
}
