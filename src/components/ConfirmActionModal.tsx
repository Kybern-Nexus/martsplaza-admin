import { AlertTriangle, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAdmin } from "../context/AdminContext";
import { OtpInput } from "./OtpInput";

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  reasonPlaceholder?: string;
  requireCheckboxLabel?: string;
  extraContent?: ReactNode;
  extraValid?: boolean;
  onClose: () => void;
  onConfirm: (reason: string, clientId: string) => void | Promise<void>;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  reasonPlaceholder = "Explain why you are taking this action (saved permanently to Activity Log)...",
  requireCheckboxLabel = "I understand this action will be logged under my admin account.",
  extraContent,
  extraValid = true,
  onClose,
  onConfirm,
}: ConfirmActionModalProps) {
  const { verifyMfa } = useAdmin();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaOk, setMfaOk] = useState(false);
  const [clientId, setClientId] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
      setChecked(false);
      setNeedsMfa(false);
      setTotpCode("");
      setMfaOk(false);
      setClientId(crypto.randomUUID());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const trimmedLen = reason.trim().length;
  const canSubmit = trimmedLen >= 5 && checked && extraValid;

  async function handleInlineMfa() {
    if (totpCode.length !== 6) return;
    setMfaBusy(true);
    setError("");
    try {
      await verifyMfa(totpCode);
      setTotpCode("");
      setNeedsMfa(false);
      setMfaOk(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Authenticator verification failed.",
      );
    } finally {
      setMfaBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end backdrop-blur-[2px]"
      style={{ backgroundColor: "rgba(20, 25, 22, 0.52)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      {/* Backdrop click to dismiss */}
      <div
        className="flex-1"
        onClick={() => {
          if (!busy) onClose();
        }}
      />

      {/* Right Slide-Over Drawer */}
      <div
        className="w-full max-w-[460px] h-full border-l shadow-2xl flex flex-col"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--line)",
        }}
      >
        {/* Drawer Header */}
        <div
          className="px-6 py-5 border-b flex items-start justify-between gap-3 shrink-0"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: destructive
                  ? "var(--red-soft)"
                  : "var(--peach)",
                color: destructive ? "var(--red)" : "var(--orange)",
              }}
            >
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0">
              <p className="mp-eyebrow">Audited Staff Action</p>
              <h3
                id="confirm-modal-title"
                className="text-lg font-extrabold tracking-tight truncate"
                style={{ color: "var(--ink)" }}
              >
                {title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 hover:opacity-80 cursor-pointer shrink-0"
            style={{ color: "var(--muted)" }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--muted)" }}
          >
            {description}
          </p>

          {extraContent}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="confirm-action-reason"
                className="block text-xs font-bold uppercase tracking-wide"
                style={{ color: "var(--ink)" }}
              >
                Audit reason (required)
              </label>
              <span
                className="text-[11px] font-semibold tabular-nums"
                style={{
                  color: trimmedLen >= 5 ? "var(--green)" : "var(--muted)",
                }}
              >
                {trimmedLen}/5 min chars
              </span>
            </div>
            <textarea
              id="confirm-action-reason"
              className="mp-input mt-1.5 min-h-[96px] resize-y"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
            />
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
              Permanently recorded in the immutable Activity Log.
            </p>
          </div>

          <label
            className="flex cursor-pointer items-start gap-2.5 rounded-xl p-3.5 text-xs"
            style={{
              backgroundColor: "var(--paper)",
              border: "1px solid var(--line)",
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#ad5000]"
            />
            <span style={{ color: "var(--ink)" }}>{requireCheckboxLabel}</span>
          </label>

          {mfaOk && (
            <div
              role="status"
              className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2"
              style={{
                backgroundColor: "var(--green-soft)",
                borderColor: "var(--green)",
                color: "var(--green)",
              }}
            >
              <ShieldCheck size={15} />
              <span>Fresh 5-minute MFA verified. Click {confirmLabel} to proceed.</span>
            </div>
          )}

          {needsMfa && (
            <div
              className="rounded-xl border p-4 space-y-3"
              style={{
                backgroundColor: "var(--peach)",
                borderColor: "var(--line)",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-bold" style={{ color: "var(--orange)" }}>
                <ShieldCheck size={15} />
                <span>Fresh 6-digit MFA code required (5-min window)</span>
              </div>
              <OtpInput
                id="drawer-fresh-mfa"
                ariaLabel="Fresh 6-digit MFA code"
                value={totpCode}
                onChange={setTotpCode}
                required={false}
              />
              <button
                type="button"
                disabled={mfaBusy || totpCode.length !== 6}
                onClick={() => void handleInlineMfa()}
                className="mp-btn-primary w-full text-xs font-bold cursor-pointer"
              >
                {mfaBusy ? "Verifying…" : "Verify fresh 5-min MFA"}
              </button>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--red-soft)",
                borderColor: "var(--red)",
                color: "var(--red)",
              }}
            >
              {error}
            </p>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        <div
          className="px-6 py-4 border-t flex flex-wrap justify-end gap-2.5 shrink-0"
          style={{
            borderColor: "var(--line)",
            backgroundColor: "var(--paper)",
          }}
        >
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={onClose}
            className="mp-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit || busy}
            onClick={async () => {
              if (!canSubmit || busy) return;
              setBusy(true);
              setError("");
              try {
                await onConfirm(reason.trim(), clientId);
                onClose();
              } catch (e) {
                const msg =
                  e instanceof Error
                    ? e.message
                    : "Action failed. Nothing is confirmed.";
                setError(msg);
                if (/\bmfa\b|authenticator|reverify|\bfresh\b/i.test(msg)) {
                  setNeedsMfa(true);
                }
              } finally {
                setBusy(false);
              }
            }}
            className={destructive ? "mp-btn-danger" : "mp-btn-primary"}
            style={{
              opacity: canSubmit ? 1 : 0.45,
              cursor: canSubmit ? "pointer" : "not-allowed",
            }}
          >
            {busy ? "Submitting…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
