import { useState, type FormEvent } from "react";
import {
  adminCatalogApi,
  adminControlsApi,
  adminReviewsApi,
} from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";

export function CatalogReviewsView() {
  const { hasPermission, globalSearch } = useAdmin();
  const [sourceCat, setSourceCat] = useState("");
  const [targetCat, setTargetCat] = useState("");
  const [catReason, setCatReason] = useState("");
  const [catMsg, setCatMsg] = useState("");
  const [catBusy, setCatBusy] = useState(false);

  const [assetId, setAssetId] = useState("");
  const [mediaReason, setMediaReason] = useState("");
  const [mediaMsg, setMediaMsg] = useState("");
  const [mediaBusy, setMediaBusy] = useState(false);

  async function handleNormalizeCategory(e: FormEvent) {
    e.preventDefault();
    setCatBusy(true);
    setCatMsg("");
    try {
      const res = await adminControlsApi.normalizeCategory(
        sourceCat.trim(),
        targetCat.trim(),
        catReason.trim(),
      );
      setCatMsg(
        `Normalized "${res.source_category}" → "${res.target_category}" (${res.updated_count} products updated).`,
      );
      setSourceCat("");
      setTargetCat("");
      setCatReason("");
    } catch (err) {
      setCatMsg(
        err instanceof Error ? err.message : "Category normalization failed.",
      );
    } finally {
      setCatBusy(false);
    }
  }

  async function handleRevokeMedia(e: FormEvent) {
    e.preventDefault();
    setMediaBusy(true);
    setMediaMsg("");
    try {
      const res = await adminControlsApi.revokeMediaAsset(
        assetId.trim(),
        mediaReason.trim(),
      );
      setMediaMsg(
        `Media asset ${res.asset_id} marked ${res.state} and removed from product galleries.`,
      );
      setAssetId("");
      setMediaReason("");
    } catch (err) {
      setMediaMsg(
        err instanceof Error ? err.message : "Media revocation failed.",
      );
    } finally {
      setMediaBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle
        title="Products, Media & Reviews"
        description="Catalog moderation, category taxonomy normalization, abusive media takedowns, and buyer reviews."
      />

      {hasPermission("catalog.manage") && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form
            onSubmit={handleNormalizeCategory}
            className="mp-card p-5 space-y-3"
          >
            <h2 className="text-base font-extrabold">
              Category Taxonomy Normalization
            </h2>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Map legacy or free-text product categories onto an official
              MartsPlaza category.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Source category
                <input
                  className="mp-input mt-1.5 w-full"
                  required
                  placeholder="e.g. Gadgets & Tech"
                  value={sourceCat}
                  onChange={(e) => setSourceCat(e.target.value)}
                />
              </label>
              <label className="block text-xs font-bold">
                Target canonical category
                <input
                  className="mp-input mt-1.5 w-full"
                  required
                  placeholder="e.g. Electronics & Gadgets"
                  value={targetCat}
                  onChange={(e) => setTargetCat(e.target.value)}
                />
              </label>
            </div>
            <label className="block text-xs font-bold">
              Audit reason (min 5 chars)
              <input
                className="mp-input mt-1.5 w-full"
                required
                minLength={5}
                value={catReason}
                onChange={(e) => setCatReason(e.target.value)}
              />
            </label>
            <button
              type="submit"
              disabled={catBusy}
              className="mp-btn-primary text-xs font-bold cursor-pointer"
            >
              {catBusy ? "Normalizing…" : "Normalize category"}
            </button>
            {catMsg && (
              <p role="status" className="text-xs font-semibold">
                {catMsg}
              </p>
            )}
          </form>

          {hasPermission("catalog.manage", "reviews.moderate") && (
            <form
              onSubmit={handleRevokeMedia}
              className="mp-card p-5 space-y-3"
            >
              <h2 className="text-base font-extrabold">
                Revoke Abusive Media Asset
              </h2>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                Hard-takedown illegal, violent, or abusive uploaded images
                across products and storefronts.
              </p>
              <label className="block text-xs font-bold">
                Media Asset UUID
                <input
                  className="mp-input mt-1.5 w-full"
                  required
                  placeholder="00000000-0000-0000-0000-000000000000"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                />
              </label>
              <label className="block text-xs font-bold">
                Takedown reason (min 5 chars)
                <input
                  className="mp-input mt-1.5 w-full"
                  required
                  minLength={5}
                  value={mediaReason}
                  onChange={(e) => setMediaReason(e.target.value)}
                />
              </label>
              <button
                type="submit"
                disabled={mediaBusy}
                className="mp-btn-secondary text-xs font-bold cursor-pointer"
                style={{ color: "var(--red)", borderColor: "var(--red)" }}
              >
                {mediaBusy ? "Revoking…" : "Revoke media asset"}
              </button>
              {mediaMsg && (
                <p role="status" className="text-xs font-semibold">
                  {mediaMsg}
                </p>
              )}
            </form>
          )}
        </div>
      )}

      {hasPermission("catalog.read", "catalog.manage") && (
        <ResourcePanel
          key={globalSearch}
          title="Products"
          load={() => adminCatalogApi.listProducts(globalSearch)}
          name={(r) => `${r.name} at ${r.store_name}`}
          columns={[
            { label: "Product", render: (r) => r.name },
            { label: "Store", render: (r) => r.store_name },
            { label: "Category", render: (r) => r.category },
            { label: "Price", render: (r) => money(r.asking_price_minor) },
            { label: "State", render: (r) => r.state },
          ]}
          actions={(r) =>
            hasPermission("catalog.manage")
              ? [
                  {
                    label: r.state === "archived" ? "Restore" : "Archive",
                    run: (_row, reason) =>
                      r.state === "archived"
                        ? adminCatalogApi.restoreProduct(r.id, reason)
                        : adminCatalogApi.archiveProduct(r.id, reason),
                  },
                ]
              : []
          }
        />
      )}

      {hasPermission("reviews.triage", "reviews.moderate") && (
        <ResourcePanel
          title="Reviews"
          load={adminReviewsApi.list}
          name={(r) => `${r.store_name} review`}
          columns={[
            { label: "Store", render: (r) => r.store_name },
            { label: "Rating", render: (r) => r.rating },
            { label: "Review", render: (r) => r.body },
            { label: "Created", render: (r) => date(r.created_at) },
          ]}
        />
      )}
    </div>
  );
}
