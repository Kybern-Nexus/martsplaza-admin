import { Check, Copy, Link2, ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  adminLocalDispatchApi,
  adminOrdersApi,
  adminShippingApi,
} from "../api/client";
import { ConfirmActionModal } from "../components/ConfirmActionModal";
import {
  LocalDispatchPartnersPanel,
  isLocalDispatchBooking,
  localDispatchOrderBookingId,
} from "../components/LocalDispatchPartnersPanel";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

type OrdersTab = "orders" | "local-partners";

type LocalDispatchActionState = {
  kind: "reissue" | "mark_delivered";
  bookingId: string;
  label: string;
};

type IssuedRiderLink = {
  label: string;
  link: string;
  expiresAt: string | null;
};

function orderStatusTone(
  status: string,
): "green" | "amber" | "red" | "blue" | "neutral" {
  const s = status.toLowerCase();
  if (s === "paid" || s === "completed" || s === "delivered") return "green";
  if (s === "payment_pending" || s === "unpaid" || s === "in_transit")
    return "amber";
  if (s === "refund_required" || s === "cancelled" || s === "expired")
    return "red";
  if (s === "refunded") return "blue";
  return "neutral";
}

function shippingTone(
  state: string,
): "green" | "amber" | "red" | "blue" | "neutral" {
  const s = state.toLowerCase();
  if (s.includes("deliver") || s.includes("confirm")) return "green";
  if (s.includes("fail") || s.includes("cancel") || s.includes("error"))
    return "red";
  if (s.includes("pending") || s.includes("wait") || s.includes("hold"))
    return "amber";
  return "blue";
}

export function OrdersView() {
  const { hasPermission, globalSearch } = useAdmin();
  const canOperateShipping = hasPermission("shipping.operate");
  const canReadOrders = hasPermission("orders.read");

  const [tab, setTab] = useState<OrdersTab>("orders");
  const [localAction, setLocalAction] =
    useState<LocalDispatchActionState | null>(null);
  const [issuedLink, setIssuedLink] = useState<IssuedRiderLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const activeTab: OrdersTab =
    tab === "local-partners" && canOperateShipping ? "local-partners" : "orders";

  useEffect(() => {
    if (!issuedLink) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIssuedLink(null);
        setCopied(false);
        setCopyError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [issuedLink]);

  async function copyIssuedLink() {
    if (!issuedLink) return;
    setCopyError("");
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(issuedLink.link);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError(
        "Unable to copy automatically — select the link below and copy it manually.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Order & Fulfilment Operations"
        title="Orders & Deliveries"
        description="Monitor marketplace orders, fulfilment methods, courier shipping exceptions, and local dispatch partners."
      />

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: "var(--green-soft)",
            borderColor: "var(--green)",
            color: "var(--green)",
          }}
        >
          {statusMsg}
        </div>
      )}

      {canOperateShipping && (
        <div
          role="tablist"
          aria-label="Orders and deliveries views"
          className="inline-flex flex-wrap gap-1.5 p-1 rounded-2xl border max-w-full"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
          }}
        >
          {(
            [
              { id: "orders", label: "Orders & Shipping" },
              { id: "local-partners", label: "Local dispatch partners" },
            ] as { id: OrdersTab; label: string }[]
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: "var(--featured-surface)",
                        color: "#E1E28E",
                      }
                    : { color: "var(--muted)" }
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {activeTab === "local-partners" && canOperateShipping ? (
        <LocalDispatchPartnersPanel />
      ) : (
        <div className="space-y-6">
          {canReadOrders && (
            <ResourcePanel
              key={`orders-${globalSearch}-${refreshVersion}`}
              title="Orders"
              subtitle="Live checkout and paid orders across all stores."
              load={() => adminOrdersApi.list(globalSearch)}
              name={(r) => r.reference}
              emptyMessage="No orders match your current search."
              columns={[
                {
                  label: "Order Ref",
                  render: (r) => (
                    <span
                      className="font-mono text-xs font-bold"
                      style={{ color: "var(--ink)" }}
                    >
                      {r.reference}
                    </span>
                  ),
                },
                {
                  label: "Store",
                  render: (r) => (
                    <span
                      className="font-semibold"
                      style={{ color: "var(--ink)" }}
                    >
                      {r.store_name}
                    </span>
                  ),
                },
                {
                  label: "Status",
                  render: (r) => (
                    <StatusPill
                      label={r.status.replace(/_/g, " ")}
                      tone={orderStatusTone(r.status)}
                    />
                  ),
                },
                {
                  label: "Total",
                  align: "right",
                  render: (r) => (
                    <span
                      className="font-bold tabular-nums"
                      style={{ color: "var(--ink)" }}
                    >
                      {money(r.known_total_minor)}
                    </span>
                  ),
                },
                {
                  label: "Fulfilment",
                  render: (r) => (
                    <StatusPill
                      label={
                        r.local_dispatch?.partner_name
                          ? r.local_dispatch.partner_name
                          : r.method
                            ? r.method.replace(/_/g, " ")
                            : "Not confirmed"
                      }
                      tone={
                        r.local_dispatch
                          ? "brand"
                          : r.method
                            ? "neutral"
                            : "amber"
                      }
                    />
                  ),
                },
                {
                  label: "Created",
                  render: (r) => (
                    <span
                      className="text-xs tabular-nums"
                      style={{ color: "var(--muted)" }}
                    >
                      {date(r.created_at)}
                    </span>
                  ),
                },
              ]}
              actions={(r) => {
                const bookingId = localDispatchOrderBookingId(r);
                if (!canOperateShipping || !bookingId) return [];
                const label = `${r.reference} (${r.store_name})`;
                return [
                  {
                    label: "Reissue rider link",
                    onClick: () =>
                      setLocalAction({
                        kind: "reissue",
                        bookingId,
                        label,
                      }),
                  },
                  {
                    label: "Mark delivered (support override)",
                    destructive: true,
                    onClick: () =>
                      setLocalAction({
                        kind: "mark_delivered",
                        bookingId,
                        label,
                      }),
                  },
                ];
              }}
            />
          )}

          {hasPermission("shipping.operate", "orders.read") && (
            <ResourcePanel
              key={`shipping-${refreshVersion}`}
              title="Shipping exceptions"
              subtitle="Refresh live courier tracking, request carrier cancellation, or manage local partner dispatch handovers."
              load={adminShippingApi.listExceptions}
              name={(r) => `${r.store_name} shipment`}
              emptyMessage="No active shipping exceptions right now."
              columns={[
                {
                  label: "Store",
                  render: (r) => (
                    <div className="space-y-0.5">
                      <span
                        className="font-bold block"
                        style={{ color: "var(--ink)" }}
                      >
                        {r.store_name}
                      </span>
                      {isLocalDispatchBooking(r) && (
                        <StatusPill
                          label={
                            r.local_dispatch?.partner_name ?? "Local dispatch"
                          }
                          tone="brand"
                        />
                      )}
                    </div>
                  ),
                },
                {
                  label: "Shipment state",
                  render: (r) => (
                    <StatusPill
                      label={r.state.replace(/_/g, " ")}
                      tone={shippingTone(r.state)}
                    />
                  ),
                },
                {
                  label: "Reference",
                  render: (r) => (
                    <span
                      className="font-mono text-xs"
                      style={{ color: "var(--muted)" }}
                    >
                      {r.provider_id ?? "—"}
                    </span>
                  ),
                },
                {
                  label: "Created",
                  render: (r) => (
                    <span
                      className="text-xs tabular-nums"
                      style={{ color: "var(--muted)" }}
                    >
                      {date(r.created_at)}
                    </span>
                  ),
                },
              ]}
              actions={(r) => {
                if (!canOperateShipping) return [];
                const actions: Array<{
                  label: string;
                  destructive?: boolean;
                  onClick?: () => void;
                  run?: (
                    row: typeof r,
                    reason: string,
                    clientId: string,
                  ) => Promise<unknown>;
                }> = [
                  {
                    label: "Refresh tracking",
                    run: (_row, reason, client_id) =>
                      adminShippingApi.refreshBooking(r.id, {
                        client_id,
                        reason,
                        acknowledged: true,
                      }),
                  },
                  {
                    label: "Request cancellation",
                    destructive: true,
                    run: async (_row, reason, client_id) => {
                      const result = await adminShippingApi.cancelBooking(
                        r.id,
                        { client_id, reason, acknowledged: true },
                      );
                      if (!["confirmed", "waiting"].includes(result.outcome))
                        throw Error(
                          "Cancellation is not confirmed. The shipment remains subject to its current status.",
                        );
                    },
                  },
                ];

                if (isLocalDispatchBooking(r)) {
                  const label = r.provider_id
                    ? `${r.provider_id} (${r.store_name})`
                    : `${r.store_name} local shipment`;
                  actions.push(
                    {
                      label: "Reissue rider link",
                      onClick: () =>
                        setLocalAction({
                          kind: "reissue",
                          bookingId: r.id,
                          label,
                        }),
                    },
                    {
                      label: "Mark delivered (support override)",
                      destructive: true,
                      onClick: () =>
                        setLocalAction({
                          kind: "mark_delivered",
                          bookingId: r.id,
                          label,
                        }),
                    },
                  );
                }

                return actions;
              }}
            />
          )}
        </div>
      )}

      {/* Audited Slide-Over Drawer for Reissue Rider Link / Mark Delivered (support override) */}
      <ConfirmActionModal
        open={Boolean(localAction)}
        title={
          localAction?.kind === "mark_delivered"
            ? "Mark delivered (support override)"
            : "Reissue rider link"
        }
        description={
          localAction?.kind === "mark_delivered"
            ? `Record admin-verified local delivery for ${localAction.label}. Marking delivered does not release payment — buyer receipt confirmation still applies before funds leave escrow.`
            : localAction
              ? `Generate a new single-order rider link for ${localAction.label}. The previous rider link is immediately revoked and will stop working.`
              : ""
        }
        confirmLabel={
          localAction?.kind === "mark_delivered"
            ? "Mark delivered"
            : "Reissue link"
        }
        destructive={localAction?.kind === "mark_delivered"}
        requireCheckboxLabel={
          localAction?.kind === "mark_delivered"
            ? "I confirm delivery was verified and understand marking delivered does not release payment — buyer receipt confirmation still applies."
            : "I understand this revokes the previous rider link and will be logged under my admin account."
        }
        extraContent={
          localAction?.kind === "mark_delivered" ? (
            <div
              className="rounded-xl border p-3.5 flex items-start gap-2.5 text-xs leading-relaxed"
              style={{
                backgroundColor: "var(--peach)",
                borderColor: "var(--orange)",
                color: "var(--ink)",
              }}
            >
              <ShieldAlert
                size={16}
                className="shrink-0 mt-0.5"
                style={{ color: "var(--orange)" }}
              />
              <div>
                <p className="font-bold" style={{ color: "var(--orange)" }}>
                  Escrow safeguard
                </p>
                <p className="mt-0.5">
                  Marking delivered does not release payment — buyer receipt
                  confirmation still applies. The order moves to delivered and
                  the buyer receives receipt reminders.
                </p>
              </div>
            </div>
          ) : null
        }
        onClose={() => setLocalAction(null)}
        onConfirm={async (reason, clientId) => {
          if (!localAction) return;
          setStatusMsg("");
          if (localAction.kind === "reissue") {
            const res = await adminLocalDispatchApi.reissueRiderLink(
              localAction.bookingId,
              reason,
              clientId,
            );
            setCopied(false);
            setCopyError("");
            setIssuedLink({
              label: localAction.label,
              link: res.rider_link,
              expiresAt: res.expires_at ?? null,
            });
            setStatusMsg(
              `New rider link issued for ${localAction.label}. Previous link revoked.`,
            );
          } else {
            await adminLocalDispatchApi.markLocalDelivered(
              localAction.bookingId,
              reason,
              clientId,
            );
            setStatusMsg(
              `Marked delivered (admin_verified) for ${localAction.label}. Payment was not released — buyer receipt confirmation still applies.`,
            );
            setRefreshVersion((v) => v + 1);
          }
        }}
      />

      {/* One-Time Rider Link Result Slide-Over */}
      {issuedLink && (
        <div
          className="fixed inset-0 z-50 flex justify-end backdrop-blur-[2px]"
          style={{ backgroundColor: "rgba(20, 25, 22, 0.52)" }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="issued-rider-link-title"
        >
          <div
            className="flex-1"
            onClick={() => {
              setIssuedLink(null);
              setCopied(false);
              setCopyError("");
            }}
          />
          <div
            className="w-full max-w-[460px] h-full border-l shadow-2xl flex flex-col"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--line)",
            }}
          >
            <div
              className="px-6 py-5 border-b flex items-start justify-between gap-3 shrink-0"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--green-soft)",
                    color: "var(--green)",
                  }}
                >
                  <Link2 size={20} />
                </div>
                <div className="min-w-0">
                  <p className="mp-eyebrow">One-Time Dispatch Link</p>
                  <h3
                    id="issued-rider-link-title"
                    className="text-lg font-extrabold tracking-tight truncate"
                    style={{ color: "var(--ink)" }}
                  >
                    New rider link issued
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIssuedLink(null);
                  setCopied(false);
                  setCopyError("");
                }}
                aria-label="Close rider link dialog"
                className="rounded-lg p-1.5 hover:opacity-80 cursor-pointer shrink-0"
                style={{ color: "var(--muted)" }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--muted)" }}
              >
                Copy this single-order rider link for{" "}
                <strong style={{ color: "var(--ink)" }}>
                  {issuedLink.label}
                </strong>{" "}
                now. For security, it is only shown once and cannot be viewed
                again after you close this drawer. The previous link has been
                revoked.
              </p>

              <div
                className="rounded-xl border p-3.5 space-y-2"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--muted)" }}
                >
                  Rider link
                </p>
                <p
                  data-testid="issued-rider-link-value"
                  className="font-mono text-xs font-semibold break-all select-all"
                  style={{ color: "var(--ink)" }}
                >
                  {issuedLink.link}
                </p>
                {issuedLink.expiresAt && (
                  <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                    Expires: {date(issuedLink.expiresAt)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => void copyIssuedLink()}
                className="mp-btn-primary w-full inline-flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? "Copied rider link" : "Copy link"}</span>
              </button>

              {copied && (
                <p
                  role="status"
                  className="text-xs font-semibold text-center"
                  style={{ color: "var(--green)" }}
                >
                  Copied to clipboard. Share only with the assigned rider or
                  merchant.
                </p>
              )}

              {copyError && (
                <p
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--red-soft)",
                    borderColor: "var(--red)",
                    color: "var(--red)",
                  }}
                >
                  {copyError}
                </p>
              )}
            </div>

            <div
              className="px-6 py-4 border-t flex justify-end shrink-0"
              style={{
                borderColor: "var(--line)",
                backgroundColor: "var(--paper)",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setIssuedLink(null);
                  setCopied(false);
                  setCopyError("");
                }}
                className="mp-btn-secondary"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
