import { AlertCircle, Inbox, Pencil, Plus, RefreshCw, Trash2, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import {
  adminLocalDispatchApi,
  type BackendLocalDispatchPartner,
  type BackendOrderRow,
  type BackendShippingExceptionRow,
  type LocalDispatchPricingMode,
  type LocalDispatchRoutingMode,
  type LocalDispatchZone,
} from "../api/client";
import { ConfirmActionModal } from "./ConfirmActionModal";
import { date, money, useResource } from "./ResourcePanel";
import { StatusPill } from "./StatusPill";

export function isMaskedPhone(phone: string | null | undefined): boolean {
  if (!phone) return false;
  return /[*•]/.test(phone);
}

export function maskPhoneLast4(phone: string | null | undefined): string {
  if (!phone || !phone.trim()) return "Not configured";
  const trimmed = phone.trim();
  if (isMaskedPhone(trimmed)) return trimmed;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length <= 4) return trimmed;
  const last4 = digits.slice(-4);
  const prefix = trimmed.startsWith("+") ? "+" : "";
  return `${prefix}${"•".repeat(Math.max(4, digits.length - 4))}${last4}`;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{8,14}$/.test(phone.trim());
}

/** Exact string/BigInt parser: converts Naira input (e.g. "1,500.50") to integer minor units (kobo). */
export function nairaToMinor(input: string, allowZero = false): number | null {
  const cleaned = input.replace(/,/g, "").replace(/₦/g, "").trim();
  if (!cleaned) return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const naira = BigInt(match[1]);
  const koboStr = (match[2] ?? "").padEnd(2, "0");
  const total = naira * 100n + BigInt(koboStr);
  if (!allowZero && total <= 0n) return null;
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(total);
}

/** Exact integer minor units (kobo) to plain Naira input string (e.g. 150050 -> "1500.50"). */
export function minorToNairaInput(
  minor: number | string | null | undefined,
): string {
  if (minor == null || minor === "") return "";
  try {
    const n = BigInt(String(minor));
    if (n < 0n) return "";
    const whole = n / 100n;
    const frac = n % 100n;
    if (frac === 0n) return whole.toString();
    return `${whole.toString()}.${frac.toString().padStart(2, "0")}`;
  } catch {
    return "";
  }
}

export function isLocalDispatchBooking(
  row: BackendShippingExceptionRow,
): boolean {
  if (row.is_local_dispatch === true) return true;
  if (row.local_dispatch || row.partner_code) return true;
  const pid = (row.provider_id ?? "").toUpperCase();
  return (
    pid.startsWith("ONDO-") ||
    pid.startsWith("LOCAL-") ||
    pid.startsWith("SIMBI-")
  );
}

export function localDispatchOrderBookingId(
  row: BackendOrderRow,
): string | null {
  if (row.is_local_dispatch !== true && !row.local_dispatch) return null;
  return row.booking_id ?? row.local_dispatch?.booking_id ?? null;
}

type DraftZone = {
  id: string;
  name: string;
  keywords: string;
  rateNaira: string;
  eta: string;
};

type PartnerDraft = {
  partnerCode: string;
  displayName: string;
  state: string;
  enabled: boolean;
  routingMode: LocalDispatchRoutingMode;
  whatsappPhone: string;
  supportPhone: string;
  pricingMode: LocalDispatchPricingMode;
  flatRateNaira: string;
  zones: DraftZone[];
  defaultEta: string;
  hadMaskedWhatsapp: boolean;
};

function makeZoneId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `zone-${Math.random().toString(36).slice(2)}`;
}

function partnerToDraft(partner: BackendLocalDispatchPartner): PartnerDraft {
  const rawWhatsapp = partner.whatsapp_phone ?? "";
  const hadMaskedWhatsapp = isMaskedPhone(rawWhatsapp);
  return {
    partnerCode: partner.partner_code,
    displayName: partner.display_name,
    state: partner.state,
    enabled: Boolean(partner.enabled),
    routingMode: partner.routing_mode === "primary" ? "primary" : "fallback",
    whatsappPhone: hadMaskedWhatsapp ? "" : rawWhatsapp,
    supportPhone: partner.support_phone ?? "",
    pricingMode: partner.pricing_mode === "zone" ? "zone" : "flat",
    flatRateNaira:
      partner.flat_rate_minor != null && Number(partner.flat_rate_minor) > 0
        ? minorToNairaInput(partner.flat_rate_minor)
        : "",
    zones: (partner.zones ?? []).map((z) => ({
      id: makeZoneId(),
      name: z.name ?? "",
      keywords: (z.match_keywords ?? []).join(", "),
      rateNaira: minorToNairaInput(z.rate_minor),
      eta: z.eta ?? "",
    })),
    defaultEta: partner.default_eta ?? "",
    hadMaskedWhatsapp,
  };
}

function formatPartnerPricing(partner: BackendLocalDispatchPartner): string {
  if (partner.pricing_mode === "zone") {
    const zones = partner.zones ?? [];
    if (!zones.length) return "No zones configured";
    const validRates = zones
      .map((z) => Number(z.rate_minor))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (!validRates.length) {
      return `${zones.length} zone${zones.length === 1 ? "" : "s"} · Rate unavailable`;
    }
    const min = Math.min(...validRates);
    const max = Math.max(...validRates);
    const range =
      min === max
        ? money(String(min))
        : `${money(String(min))} – ${money(String(max))}`;
    return `${zones.length} zone${zones.length === 1 ? "" : "s"} · ${range}`;
  }
  if (
    partner.flat_rate_minor != null &&
    Number(partner.flat_rate_minor) > 0
  ) {
    return `${money(String(partner.flat_rate_minor))} flat`;
  }
  return "Not configured";
}

function parseKeywords(raw: string): string[] {
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

function validateDraft(draft: PartnerDraft): {
  errors: string[];
  whatsappError: string;
  supportError: string;
  flatError: string;
  zoneErrors: Record<string, string>;
  parsedFlatMinor: number | null;
  parsedZones: LocalDispatchZone[];
} {
  const errors: string[] = [];
  let whatsappError = "";
  let supportError = "";
  let flatError = "";
  const zoneErrors: Record<string, string> = {};

  const wa = draft.whatsappPhone.trim();
  if (!wa) {
    if (draft.enabled) {
      whatsappError =
        "WhatsApp dispatch number is required before enabling this partner (e.g. +2348012345678).";
      errors.push(whatsappError);
    }
  } else if (!isValidE164(wa)) {
    whatsappError = "Enter a valid E.164 phone number starting with + (e.g. +2348012345678).";
    errors.push(whatsappError);
  }

  const sp = draft.supportPhone.trim();
  if (sp && !isValidE164(sp)) {
    supportError = "Support phone must be valid E.164 format (e.g. +2348012345678).";
    errors.push(supportError);
  }

  let parsedFlatMinor: number | null = null;
  const parsedZones: LocalDispatchZone[] = [];

  if (draft.pricingMode === "flat") {
    const rawFlat = draft.flatRateNaira.trim();
    if (!rawFlat) {
      if (draft.enabled) {
        flatError = "Enter a flat delivery rate in Naira greater than ₦0.";
        errors.push(flatError);
      }
    } else {
      parsedFlatMinor = nairaToMinor(rawFlat, false);
      if (parsedFlatMinor == null) {
        flatError = "Flat rate must be a positive Naira amount (up to 2 decimal places).";
        errors.push(flatError);
      }
    }
  } else {
    if (draft.zones.length === 0) {
      if (draft.enabled) {
        errors.push("Add at least one delivery zone when using Zone pricing.");
      }
    } else {
      for (const z of draft.zones) {
        const keywords = parseKeywords(z.keywords);
        const rateMinor = nairaToMinor(z.rateNaira, false);
        const parts: string[] = [];
        if (!z.name.trim()) parts.push("name");
        if (keywords.length === 0) parts.push("at least 1 keyword");
        if (rateMinor == null) parts.push("positive rate (₦)");
        if (!z.eta.trim()) parts.push("ETA");
        if (parts.length > 0) {
          const msg = `Missing or invalid: ${parts.join(", ")}.`;
          zoneErrors[z.id] = msg;
          errors.push(`Zone "${z.name.trim() || "Untitled"}": ${msg}`);
        } else {
          parsedZones.push({
            name: z.name.trim(),
            match_keywords: keywords,
            rate_minor: rateMinor!,
            eta: z.eta.trim(),
          });
        }
      }
    }
  }

  if (draft.enabled && !draft.defaultEta.trim()) {
    errors.push("Default ETA is required when the partner is enabled.");
  }

  return {
    errors,
    whatsappError,
    supportError,
    flatError,
    zoneErrors,
    parsedFlatMinor,
    parsedZones,
  };
}

export function LocalDispatchPartnersPanel() {
  const resource = useResource(adminLocalDispatchApi.listPartners);
  const [draft, setDraft] = useState<PartnerDraft | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  const validation = useMemo(
    () => (draft ? validateDraft(draft) : null),
    [draft],
  );

  const items = resource.data?.items ?? [];

  function openEdit(partner: BackendLocalDispatchPartner) {
    setStatusMsg("");
    setDraft(partnerToDraft(partner));
  }

  function updateDraft(patch: Partial<PartnerDraft>) {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  function updateZone(id: string, patch: Partial<DraftZone>) {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            zones: prev.zones.map((z) =>
              z.id === id ? { ...z, ...patch } : z,
            ),
          }
        : prev,
    );
  }

  function addZone() {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            zones: [
              ...prev.zones,
              {
                id: makeZoneId(),
                name: "",
                keywords: "",
                rateNaira: "",
                eta: "",
              },
            ],
          }
        : prev,
    );
  }

  function removeZone(id: string) {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            zones: prev.zones.filter((z) => z.id !== id),
          }
        : prev,
    );
  }

  return (
    <section
      className="mp-card overflow-hidden"
      aria-label="Local dispatch partners"
      style={{ boxShadow: "var(--card-shadow)" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{ backgroundColor: "var(--peach)", color: "var(--orange)" }}
          >
            <Truck size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className="text-base font-extrabold tracking-tight"
                style={{ color: "var(--ink)" }}
              >
                Local dispatch partners
              </h2>
              {!resource.loading && !resource.error && (
                <span
                  className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--muted)",
                    border: "1px solid var(--line)",
                  }}
                >
                  {items.length}
                </span>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
              Manage WhatsApp-dispatched local partners, routing priority, flat or zone rates, and delivery ETAs without redeploying.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="mp-btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0"
          disabled={resource.loading}
          onClick={() => void resource.reload()}
        >
          <RefreshCw
            size={13}
            className={resource.loading ? "animate-spin" : ""}
          />
          <span>{resource.loading ? "Loading…" : "Refresh"}</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {statusMsg && (
        <div
          role="status"
          className="mx-5 mt-4 rounded-xl border px-4 py-3 text-xs font-semibold"
          style={{
            backgroundColor: "var(--green-soft)",
            borderColor: "var(--green)",
            color: "var(--green)",
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Body */}
      {resource.loading && !resource.data ? (
        <div role="status" className="p-5 space-y-3">
          <span className="sr-only">Loading local dispatch partners…</span>
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl animate-pulse"
              style={{ backgroundColor: "var(--paper)" }}
            />
          ))}
        </div>
      ) : resource.error ? (
        <div className="p-5">
          <div
            role="alert"
            className="rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--red-soft)",
              borderColor: "var(--red)",
              color: "var(--red)",
            }}
          >
            <div className="flex items-start gap-2.5 text-sm font-medium min-w-0">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-bold">
                  Local dispatch partners unavailable
                </p>
                <p className="text-xs mt-0.5 opacity-90">{resource.error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void resource.reload()}
              className="mp-btn-secondary text-xs font-bold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        </div>
      ) : !items.length ? (
        <div className="px-6 py-12 text-center space-y-2">
          <div
            className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: "var(--paper)", color: "var(--muted)" }}
          >
            <Inbox size={18} />
          </div>
          <p className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
            No local dispatch partners configured yet.
          </p>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Seeded partners such as Simbi Logistics will appear here once provisioned.
          </p>
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {items.map((partner) => {
            const maskedWa = maskPhoneLast4(
              partner.whatsapp_phone_masked ?? partner.whatsapp_phone,
            );
            return (
              <article
                key={partner.partner_code}
                className="rounded-2xl border p-4 sm:p-5 space-y-4"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                {/* Top row: identity + badges + Edit action */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className="text-base font-extrabold tracking-tight"
                        style={{ color: "var(--ink)" }}
                      >
                        {partner.display_name}
                      </h3>
                      <span
                        className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md border"
                        style={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--line)",
                          color: "var(--muted)",
                        }}
                      >
                        {partner.partner_code}
                      </span>
                      {partner.state && (
                        <StatusPill label={partner.state} tone="neutral" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill
                        label={partner.enabled ? "Enabled" : "Disabled"}
                        tone={partner.enabled ? "green" : "neutral"}
                      />
                      <StatusPill
                        label={
                          partner.routing_mode === "primary"
                            ? "Routing: Primary"
                            : "Routing: Fallback"
                        }
                        tone={
                          partner.routing_mode === "primary" ? "brand" : "blue"
                        }
                      />
                      <StatusPill
                        label={
                          partner.pricing_mode === "zone"
                            ? "Pricing: Zone"
                            : "Pricing: Flat"
                        }
                        tone="neutral"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEdit(partner)}
                    className="mp-btn-secondary inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
                    aria-label={`Edit ${partner.display_name}`}
                  >
                    <Pencil size={13} />
                    <span>Edit</span>
                  </button>
                </div>

                {/* Partner stats grid */}
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <dt
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--muted)" }}
                    >
                      Pricing
                    </dt>
                    <dd
                      className="mt-1 text-sm font-bold tabular-nums"
                      style={{ color: "var(--ink)" }}
                    >
                      {formatPartnerPricing(partner)}
                    </dd>
                  </div>

                  <div
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <dt
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--muted)" }}
                    >
                      WhatsApp dispatch
                    </dt>
                    <dd
                      className="mt-1 text-sm font-mono font-semibold tabular-nums break-all"
                      style={{ color: "var(--ink)" }}
                    >
                      {maskedWa}
                    </dd>
                  </div>

                  <div
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <dt
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--muted)" }}
                    >
                      Default ETA
                    </dt>
                    <dd
                      className="mt-1 text-sm font-semibold"
                      style={{ color: "var(--ink)" }}
                    >
                      {partner.default_eta || "Not set"}
                    </dd>
                  </div>

                  <div
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--line)",
                    }}
                  >
                    <dt
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--muted)" }}
                    >
                      Last updated
                    </dt>
                    <dd
                      className="mt-1 text-xs font-semibold tabular-nums"
                      style={{ color: "var(--ink)" }}
                    >
                      {partner.updated_at
                        ? date(partner.updated_at)
                        : "Not updated yet"}
                    </dd>
                  </div>
                </dl>

                {/* Zone breakdown */}
                {partner.pricing_mode === "zone" &&
                  (partner.zones ?? []).length > 0 && (
                    <div
                      className="rounded-xl border p-3 space-y-2"
                      style={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--line)",
                      }}
                    >
                      <p
                        className="text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: "var(--muted)" }}
                      >
                        Configured zones
                      </p>
                      <div className="divide-y" style={{ borderColor: "var(--line)" }}>
                        {partner.zones.map((z, idx) => (
                          <div
                            key={`${z.name}-${idx}`}
                            className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span
                                className="font-bold"
                                style={{ color: "var(--ink)" }}
                              >
                                {z.name}
                              </span>
                              <span
                                className="ml-2 break-words"
                                style={{ color: "var(--muted)" }}
                              >
                                {(z.match_keywords ?? []).join(", ")}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 tabular-nums">
                              <span
                                className="font-bold"
                                style={{ color: "var(--ink)" }}
                              >
                                {Number(z.rate_minor) > 0
                                  ? money(String(z.rate_minor))
                                  : "Not configured"}
                              </span>
                              <span style={{ color: "var(--muted)" }}>
                                {z.eta}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </article>
            );
          })}
        </div>
      )}

      {/* Right Slide-Over Audited Edit Drawer */}
      <ConfirmActionModal
        open={Boolean(draft)}
        title={draft ? `Edit ${draft.displayName}` : "Edit dispatch partner"}
        description="Update local partner routing, WhatsApp dispatch contact, pricing mode, and delivery ETAs. Existing paid orders retain their frozen fee snapshots."
        confirmLabel="Save partner settings"
        extraValid={Boolean(validation && validation.errors.length === 0)}
        requireCheckboxLabel="I confirm these rates and contact details are verified and logged under my admin account."
        onClose={() => setDraft(null)}
        onConfirm={async (reason, clientId) => {
          if (!draft || !validation || validation.errors.length > 0) return;
          await adminLocalDispatchApi.updatePartner(
            draft.partnerCode,
            {
              enabled: draft.enabled,
              routing_mode: draft.routingMode,
              whatsapp_phone: draft.whatsappPhone.trim() || null,
              support_phone: draft.supportPhone.trim() || null,
              pricing_mode: draft.pricingMode,
              flat_rate_minor:
                draft.pricingMode === "flat"
                  ? validation.parsedFlatMinor
                  : null,
              zones:
                draft.pricingMode === "zone" ? validation.parsedZones : [],
              default_eta: draft.defaultEta.trim(),
            },
            reason,
            clientId,
          );
          setStatusMsg(
            `Updated ${draft.displayName} (${draft.enabled ? "Enabled" : "Disabled"}, ${draft.routingMode}, ${draft.pricingMode} pricing).`,
          );
          await resource.reload();
        }}
        extraContent={
          draft && validation ? (
            <div className="space-y-4">
              {/* Enabled Toggle */}
              <div
                className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                <div className="min-w-0">
                  <p
                    className="text-xs font-bold"
                    style={{ color: "var(--ink)" }}
                  >
                    Partner enabled
                  </p>
                  <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                    When disabled, checkout uses existing fallback rates.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.enabled}
                  aria-label="Enable dispatch partner"
                  onClick={() => updateDraft({ enabled: !draft.enabled })}
                  className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors"
                  style={{
                    backgroundColor: draft.enabled
                      ? "var(--action-bg)"
                      : "var(--surface)",
                    borderColor: draft.enabled
                      ? "var(--action-bg)"
                      : "var(--line-strong)",
                  }}
                >
                  <span
                    className="inline-block h-4 w-4 rounded-full transition-transform"
                    style={{
                      backgroundColor: draft.enabled
                        ? "#ffffff"
                        : "var(--muted)",
                      transform: draft.enabled
                        ? "translateX(22px)"
                        : "translateX(3px)",
                    }}
                  />
                </button>
              </div>

              {/* Routing Mode Segmented Control */}
              <div className="space-y-1.5">
                <p
                  className="text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--ink)" }}
                >
                  Routing mode
                </p>
                <div
                  role="radiogroup"
                  aria-label="Routing mode"
                  className="grid grid-cols-2 gap-1.5 rounded-xl border p-1"
                  style={{
                    backgroundColor: "var(--paper)",
                    borderColor: "var(--line)",
                  }}
                >
                  {(["fallback", "primary"] as LocalDispatchRoutingMode[]).map(
                    (mode) => {
                      const active = draft.routingMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => updateDraft({ routingMode: mode })}
                          className="rounded-lg px-3 py-2 text-xs font-bold capitalize cursor-pointer transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: "var(--featured-surface)",
                                  color: "#E1E28E",
                                }
                              : { color: "var(--muted)" }
                          }
                        >
                          {mode}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>

              {/* WhatsApp Dispatch Number */}
              <div>
                <label
                  htmlFor="partner-whatsapp-phone"
                  className="block text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--ink)" }}
                >
                  WhatsApp dispatch number
                </label>
                <input
                  id="partner-whatsapp-phone"
                  type="tel"
                  inputMode="tel"
                  className="mp-input mt-1.5 font-mono text-xs"
                  placeholder="+2348012345678"
                  value={draft.whatsappPhone}
                  onChange={(e) =>
                    updateDraft({ whatsappPhone: e.target.value })
                  }
                />
                <p className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>
                  {draft.hadMaskedWhatsapp && !draft.whatsappPhone
                    ? "Enter the full E.164 WhatsApp number (e.g. +2348012345678) to update."
                    : "E.164 format starting with + (e.g. +2348012345678)."}
                </p>
                {validation.whatsappError && (
                  <p
                    className="mt-1 text-[11px] font-semibold"
                    style={{ color: "var(--red)" }}
                  >
                    {validation.whatsappError}
                  </p>
                )}
              </div>

              {/* Support Phone */}
              <div>
                <label
                  htmlFor="partner-support-phone"
                  className="block text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--ink)" }}
                >
                  Support phone (optional)
                </label>
                <input
                  id="partner-support-phone"
                  type="tel"
                  inputMode="tel"
                  className="mp-input mt-1.5 font-mono text-xs"
                  placeholder="+2348012345678"
                  value={draft.supportPhone}
                  onChange={(e) =>
                    updateDraft({ supportPhone: e.target.value })
                  }
                />
                {validation.supportError && (
                  <p
                    className="mt-1 text-[11px] font-semibold"
                    style={{ color: "var(--red)" }}
                  >
                    {validation.supportError}
                  </p>
                )}
              </div>

              {/* Pricing Mode Segmented Control */}
              <div className="space-y-1.5">
                <p
                  className="text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--ink)" }}
                >
                  Pricing mode
                </p>
                <div
                  role="radiogroup"
                  aria-label="Pricing mode"
                  className="grid grid-cols-2 gap-1.5 rounded-xl border p-1"
                  style={{
                    backgroundColor: "var(--paper)",
                    borderColor: "var(--line)",
                  }}
                >
                  {(["flat", "zone"] as LocalDispatchPricingMode[]).map(
                    (mode) => {
                      const active = draft.pricingMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => updateDraft({ pricingMode: mode })}
                          className="rounded-lg px-3 py-2 text-xs font-bold capitalize cursor-pointer transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: "var(--featured-surface)",
                                  color: "#E1E28E",
                                }
                              : { color: "var(--muted)" }
                          }
                        >
                          {mode}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>

              {/* Conditional Pricing Editor */}
              {draft.pricingMode === "flat" ? (
                <div>
                  <label
                    htmlFor="partner-flat-rate"
                    className="block text-xs font-bold uppercase tracking-wide"
                    style={{ color: "var(--ink)" }}
                  >
                    Flat rate (₦)
                  </label>
                  <input
                    id="partner-flat-rate"
                    type="text"
                    inputMode="decimal"
                    className="mp-input mt-1.5 tabular-nums"
                    placeholder="e.g. 1500"
                    value={draft.flatRateNaira}
                    onChange={(e) =>
                      updateDraft({ flatRateNaira: e.target.value })
                    }
                  />
                  {validation.parsedFlatMinor != null && (
                    <p
                      className="mt-1 text-[11px] font-semibold tabular-nums"
                      style={{ color: "var(--green)" }}
                    >
                      Saves as {money(String(validation.parsedFlatMinor))} ({validation.parsedFlatMinor} kobo)
                    </p>
                  )}
                  {validation.flatError && (
                    <p
                      className="mt-1 text-[11px] font-semibold"
                      style={{ color: "var(--red)" }}
                    >
                      {validation.flatError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className="text-xs font-bold uppercase tracking-wide"
                      style={{ color: "var(--ink)" }}
                    >
                      Zone rates ({draft.zones.length})
                    </p>
                    <button
                      type="button"
                      onClick={addZone}
                      className="mp-btn-secondary inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Add zone</span>
                    </button>
                  </div>

                  {draft.zones.length === 0 ? (
                    <div
                      className="rounded-xl border border-dashed p-4 text-center text-xs"
                      style={{
                        borderColor: "var(--line-strong)",
                        color: "var(--muted)",
                      }}
                    >
                      No zones added yet. Click &ldquo;Add zone&rdquo; to define area keywords, Naira rate, and ETA.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {draft.zones.map((zone, idx) => (
                        <div
                          key={zone.id}
                          className="rounded-xl border p-3.5 space-y-2.5"
                          style={{
                            backgroundColor: "var(--paper)",
                            borderColor: validation.zoneErrors[zone.id]
                              ? "var(--red)"
                              : "var(--line)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-extrabold"
                              style={{ color: "var(--ink)" }}
                            >
                              Zone {idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeZone(zone.id)}
                              className="mp-btn-danger inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              aria-label={`Remove zone ${idx + 1}`}
                            >
                              <Trash2 size={12} />
                              <span>Remove</span>
                            </button>
                          </div>

                          <label className="block text-[11px] font-bold">
                            Zone name
                            <input
                              type="text"
                              className="mp-input mt-1 text-xs"
                              placeholder="e.g. Akure Central"
                              value={zone.name}
                              onChange={(e) =>
                                updateZone(zone.id, { name: e.target.value })
                              }
                            />
                          </label>

                          <label className="block text-[11px] font-bold">
                            Keywords (comma-separated)
                            <input
                              type="text"
                              className="mp-input mt-1 text-xs"
                              placeholder="e.g. alagbaka, ijesa road, oba ile"
                              value={zone.keywords}
                              onChange={(e) =>
                                updateZone(zone.id, {
                                  keywords: e.target.value,
                                })
                              }
                            />
                          </label>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <label className="block text-[11px] font-bold">
                              Rate (₦)
                              <input
                                type="text"
                                inputMode="decimal"
                                className="mp-input mt-1 text-xs tabular-nums"
                                placeholder="e.g. 1200"
                                value={zone.rateNaira}
                                onChange={(e) =>
                                  updateZone(zone.id, {
                                    rateNaira: e.target.value,
                                  })
                                }
                              />
                            </label>
                            <label className="block text-[11px] font-bold">
                              ETA
                              <input
                                type="text"
                                className="mp-input mt-1 text-xs"
                                placeholder="e.g. 2–4 hours"
                                value={zone.eta}
                                onChange={(e) =>
                                  updateZone(zone.id, { eta: e.target.value })
                                }
                              />
                            </label>
                          </div>

                          {validation.zoneErrors[zone.id] && (
                            <p
                              className="text-[11px] font-semibold"
                              style={{ color: "var(--red)" }}
                            >
                              {validation.zoneErrors[zone.id]}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Default ETA */}
              <div>
                <label
                  htmlFor="partner-default-eta"
                  className="block text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--ink)" }}
                >
                  Default ETA
                </label>
                <input
                  id="partner-default-eta"
                  type="text"
                  className="mp-input mt-1.5 text-xs"
                  placeholder="e.g. Same day (2–5 hours)"
                  value={draft.defaultEta}
                  onChange={(e) => updateDraft({ defaultEta: e.target.value })}
                />
              </div>

              {validation.errors.length > 0 && (
                <div
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium space-y-1"
                  style={{
                    backgroundColor: "var(--red-soft)",
                    borderColor: "var(--red)",
                    color: "var(--red)",
                  }}
                >
                  <p className="font-bold">Please review before saving:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {validation.errors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : null
        }
      />
    </section>
  );
}
