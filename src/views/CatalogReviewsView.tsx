import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Flag, ImageOff, Layers } from "lucide-react";
import { useState } from "react";
import {
  adminCatalogApi,
  adminControlsApi,
  adminReviewsApi,
  supportWorkApi,
} from "../api/client";
import { ConfirmActionModal } from "../components/ConfirmActionModal";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

export function CatalogReviewsView() {
  const { hasPermission, globalSearch } = useAdmin();
  const queryClient = useQueryClient();

  const [sourceCat, setSourceCat] = useState("");
  const [targetCat, setTargetCat] = useState("");
  const [catDrawerOpen, setCatDrawerOpen] = useState(false);
  const [catMsg, setCatMsg] = useState("");

  const [assetId, setAssetId] = useState("");
  const [mediaDrawerOpen, setMediaDrawerOpen] = useState(false);
  const [mediaMsg, setMediaMsg] = useState("");

  // Unified /support/work Reported Reviews Moderation
  const [activeWorkId, setActiveWorkId] = useState<string | null>(null);
  const [modAction, setModAction] = useState<"hide" | "restore" | "no_action">("hide");
  const [modReason, setModReason] = useState<
    "personal_information" | "spam" | "threats" | "abuse" | "no_violation"
  >("abuse");
  const [modDrawerOpen, setModDrawerOpen] = useState(false);
  const [modMsg, setModMsg] = useState("");

  const canManageCatalog = hasPermission("catalog.manage");
  const canModerateReviews = hasPermission("reviews.moderate");

  const categoriesQuery = useQuery({
    queryKey: ["admin-catalog-categories"],
    queryFn: () => adminCatalogApi.listCategories(),
    enabled: canManageCatalog,
  });

  const workQueueQuery = useQuery({
    queryKey: ["support-moderation-work"],
    queryFn: () => supportWorkApi.list(),
    enabled: canModerateReviews,
  });

  const workDetailQuery = useQuery({
    queryKey: ["support-moderation-detail", activeWorkId],
    queryFn: () => supportWorkApi.read(activeWorkId!),
    enabled: Boolean(activeWorkId) && canModerateReviews,
  });

  const categories = categoriesQuery.data?.items ?? [];
  const selectedCategoryRow = categories.find((c) => c.name === sourceCat);
  const moderationItems = (workQueueQuery.data?.items ?? []).filter(
    (w) => w.kind === "moderation" || w.kind === "review",
  );

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Catalog & Trust"
        title="Products, Media & Reviews"
        description="Catalog moderation, category taxonomy normalization, abusive media takedowns, and unified reported-review moderation."
      />

      {canManageCatalog && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Category Taxonomy Normalizer */}
          <section
            className="mp-card p-5 space-y-4"
            style={{ boxShadow: "var(--card-shadow)" }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: "var(--peach)", color: "var(--orange)" }}
              >
                <Layers size={18} />
              </div>
              <div>
                <h2 className="text-base font-extrabold">
                  Category Taxonomy Normalizer
                </h2>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Map free-text or legacy categories onto an official taxonomy label.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Source category
                {categories.length > 0 ? (
                  <select
                    className="mp-input mt-1.5"
                    value={sourceCat}
                    onChange={(e) => setSourceCat(e.target.value)}
                  >
                    <option value="">Select category…</option>
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.total_products} products)
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="mp-input mt-1.5"
                    placeholder="e.g. Gadgets & Tech"
                    value={sourceCat}
                    onChange={(e) => setSourceCat(e.target.value)}
                  />
                )}
              </label>

              <label className="block text-xs font-bold">
                Target canonical category
                <input
                  className="mp-input mt-1.5"
                  placeholder="e.g. Electronics & Gadgets"
                  value={targetCat}
                  onChange={(e) => setTargetCat(e.target.value)}
                />
              </label>
            </div>

            {selectedCategoryRow && (
              <div
                className="rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                <span style={{ color: "var(--muted)" }}>Affected products</span>
                <strong className="font-extrabold tabular-nums">
                  {selectedCategoryRow.total_products} total ({selectedCategoryRow.published_products} published)
                </strong>
              </div>
            )}

            <button
              type="button"
              disabled={!sourceCat.trim() || !targetCat.trim()}
              onClick={() => setCatDrawerOpen(true)}
              className="mp-btn-primary text-xs font-bold cursor-pointer"
            >
              Review &amp; normalize category
            </button>

            {catMsg && (
              <p role="status" className="text-xs font-semibold" style={{ color: "var(--green)" }}>
                {catMsg}
              </p>
            )}
          </section>

          {/* Visual Media Takedown */}
          {hasPermission("catalog.manage", "reviews.moderate") && (
            <section
              className="mp-card p-5 space-y-4"
              style={{ boxShadow: "var(--card-shadow)" }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: "var(--red-soft)", color: "var(--red)" }}
                >
                  <ImageOff size={18} />
                </div>
                <div>
                  <h2 className="text-base font-extrabold">
                    Visual Media Takedown
                  </h2>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Revoke abusive or prohibited uploaded images across products and stores.
                  </p>
                </div>
              </div>

              <label className="block text-xs font-bold">
                Media Asset UUID
                <input
                  className="mp-input mt-1.5 font-mono text-xs"
                  placeholder="Paste asset UUID from product or review report"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                />
              </label>

              <button
                type="button"
                disabled={assetId.trim().length < 8}
                onClick={() => setMediaDrawerOpen(true)}
                className="mp-btn-danger text-xs font-bold cursor-pointer"
              >
                Revoke media asset
              </button>

              {mediaMsg && (
                <p role="status" className="text-xs font-semibold" style={{ color: "var(--orange)" }}>
                  {mediaMsg}
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {/* Unified Reported Reviews Moderation (/api/v1/support/work) */}
      {canModerateReviews && (
        <section
          className="mp-card p-5 space-y-4"
          style={{ boxShadow: "var(--card-shadow)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: "var(--peach)", color: "var(--orange)" }}
              >
                <Flag size={17} />
              </div>
              <div>
                <h2 className="text-base font-extrabold">
                  Reported Reviews Moderation
                </h2>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Unified from Support Desk — inspect flagged reviews and record audited hide/restore decisions.
                </p>
              </div>
            </div>
            <StatusPill
              label={`${moderationItems.length} flagged`}
              tone={moderationItems.length > 0 ? "amber" : "green"}
            />
          </div>

          {modMsg && (
            <p role="status" className="text-xs font-semibold" style={{ color: "var(--green)" }}>
              {modMsg}
            </p>
          )}

          {workQueueQuery.isLoading ? (
            <div className="h-16 rounded-xl animate-pulse" style={{ backgroundColor: "var(--paper)" }} />
          ) : moderationItems.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              No reported reviews awaiting moderation right now.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-2">
                {moderationItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveWorkId(item.id)}
                    className="w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer"
                    style={{
                      backgroundColor:
                        activeWorkId === item.id ? "var(--peach)" : "var(--paper)",
                      borderColor:
                        activeWorkId === item.id ? "var(--orange)" : "var(--line)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold">{item.reference}</span>
                      <StatusPill label={item.state} tone="amber" />
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>
                      {item.store_name ?? "Reported review"} · {date(item.created_at)}
                    </p>
                  </button>
                ))}
              </div>

              <div
                className="lg:col-span-7 rounded-xl border p-4 space-y-3"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                {!activeWorkId ? (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Select a flagged review item on the left to inspect its text and attached photos.
                  </p>
                ) : workDetailQuery.isLoading ? (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Loading reported review…
                  </p>
                ) : workDetailQuery.data?.review ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm font-extrabold">
                        {workDetailQuery.data.review.store_name || workDetailQuery.data.reference}
                      </strong>
                      <StatusPill
                        label={`${workDetailQuery.data.review.rating} ★ · ${workDetailQuery.data.review.state}`}
                        tone="brand"
                      />
                    </div>
                    <p className="text-sm leading-relaxed">
                      {workDetailQuery.data.review.body}
                    </p>
                    {(workDetailQuery.data.review.photos ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {(workDetailQuery.data.review.photos ?? []).map((p) => (
                          <img
                            key={p.id}
                            src={supportWorkApi.photoUrl(workDetailQuery.data!.id, p.id)}
                            alt="Reported review attachment"
                            className="h-20 w-20 rounded-xl object-cover border"
                            style={{ borderColor: "var(--line)" }}
                          />
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setModAction("hide");
                          setModReason("abuse");
                          setModDrawerOpen(true);
                        }}
                        className="mp-btn-danger text-xs font-bold cursor-pointer"
                      >
                        Hide review
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModAction("restore");
                          setModReason("no_violation");
                          setModDrawerOpen(true);
                        }}
                        className="mp-btn-secondary text-xs font-bold cursor-pointer"
                      >
                        Restore / Clear report
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Review payload unavailable for this work item.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {hasPermission("catalog.read", "catalog.manage") && (
        <ResourcePanel
          key={globalSearch}
          title="Products"
          subtitle="Archive policy-violating listings or restore reviewed items."
          load={() => adminCatalogApi.listProducts(globalSearch)}
          name={(r) => `${r.name} at ${r.store_name}`}
          columns={[
            {
              label: "Product",
              render: (r) => (
                <div>
                  <div className="font-bold" style={{ color: "var(--ink)" }}>
                    {r.name}
                  </div>
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    {r.store_name}
                  </div>
                </div>
              ),
            },
            {
              label: "Category",
              render: (r) => <StatusPill label={r.category} tone="neutral" />,
            },
            {
              label: "Price",
              align: "right",
              render: (r) => (
                <span className="font-bold tabular-nums">
                  {money(r.asking_price_minor)}
                </span>
              ),
            },
            {
              label: "State",
              render: (r) => (
                <StatusPill
                  label={r.state}
                  tone={r.state === "published" ? "green" : "amber"}
                />
              ),
            },
          ]}
          actions={(r) =>
            canManageCatalog
              ? [
                  {
                    label: r.state === "archived" ? "Restore" : "Archive",
                    destructive: r.state !== "archived",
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
          subtitle="Recent published buyer and store reviews."
          load={adminReviewsApi.list}
          name={(r) => `${r.store_name} review`}
          columns={[
            { label: "Store", render: (r) => <span className="font-bold">{r.store_name}</span> },
            { label: "Rating", render: (r) => <StatusPill label={`${r.rating} ★`} tone="brand" /> },
            { label: "Review", render: (r) => r.body },
            {
              label: "Created",
              render: (r) => (
                <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                  {date(r.created_at)}
                </span>
              ),
            },
          ]}
        />
      )}

      {/* Audited Slide-Over Drawer: Category Normalization */}
      <ConfirmActionModal
        open={catDrawerOpen}
        title="Normalize product category"
        description={`Reassign products from "${sourceCat.trim()}" to canonical category "${targetCat.trim()}".`}
        confirmLabel="Normalize category"
        onClose={() => setCatDrawerOpen(false)}
        onConfirm={async (reason) => {
          const res = await adminControlsApi.normalizeCategory(
            sourceCat.trim(),
            targetCat.trim(),
            reason,
          );
          setCatMsg(
            `Normalized "${res.source_category}" → "${res.target_category}" (${res.updated_count} products updated).`,
          );
          setSourceCat("");
          setTargetCat("");
          await queryClient.invalidateQueries({
            queryKey: ["admin-catalog-categories"],
          });
        }}
      />

      {/* Audited Slide-Over Drawer: Abusive Media Revocation */}
      <ConfirmActionModal
        open={mediaDrawerOpen}
        title="Revoke abusive media asset"
        description={`Hard-takedown media asset ${assetId.trim()} across all product galleries and storefronts.`}
        confirmLabel="Revoke media asset"
        destructive
        onClose={() => setMediaDrawerOpen(false)}
        onConfirm={async (reason) => {
          const res = await adminControlsApi.revokeMediaAsset(
            assetId.trim(),
            reason,
          );
          setMediaMsg(
            `Media asset ${res.asset_id} marked ${res.state} and removed from product galleries.`,
          );
          setAssetId("");
        }}
      />

      {/* Audited Slide-Over Drawer: Reported Review Moderation */}
      <ConfirmActionModal
        open={modDrawerOpen && Boolean(workDetailQuery.data)}
        title={`${modAction === "hide" ? "Hide" : "Restore"} reported review`}
        description="Record an audited moderation decision bound to the current work item version."
        confirmLabel={modAction === "hide" ? "Hide review" : "Confirm moderation"}
        destructive={modAction === "hide"}
        extraContent={
          <label className="block text-xs font-bold">
            Policy reason
            <select
              className="mp-input mt-1.5"
              value={modReason}
              onChange={(e) =>
                setModReason(
                  e.target.value as
                    | "personal_information"
                    | "spam"
                    | "threats"
                    | "abuse"
                    | "no_violation",
                )
              }
            >
              <option value="abuse">Abuse / Harassment</option>
              <option value="threats">Threats</option>
              <option value="personal_information">Personal information (PII)</option>
              <option value="spam">Spam</option>
              <option value="no_violation">No violation</option>
            </select>
          </label>
        }
        onClose={() => setModDrawerOpen(false)}
        onConfirm={async (_reason, clientId) => {
          if (!workDetailQuery.data) return;
          await supportWorkApi.moderate(workDetailQuery.data.id, {
            command_id: clientId,
            expected_version: workDetailQuery.data.version,
            action: modAction,
            reason: modReason,
          });
          setModMsg(`Moderation decision (${modAction}) recorded for ${workDetailQuery.data.reference}.`);
          setActiveWorkId(null);
          await queryClient.invalidateQueries({
            queryKey: ["support-moderation-work"],
          });
        }}
      />
    </div>
  );
}
