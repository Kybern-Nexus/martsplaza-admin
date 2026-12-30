import { AlertTriangle, X } from "lucide-react";
import { useEffect, useState } from "react";

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  reasonPlaceholder?: string;
  requireCheckboxLabel?: string;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  reasonPlaceholder = "Explain why you are taking this action (saved permanently to Activity Log)...",
  requireCheckboxLabel = "I understand this action will be logged under my admin account.",
  onClose,
  onConfirm,
}: ConfirmActionModalProps) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
      setChecked(false);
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
  const canSubmit = trimmedLen >= 8 && checked;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]"
      style={{ backgroundColor: "rgba(20, 25, 22, 0.58)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="mp-card w-full max-w-lg p-6 shadow-2xl"
        style={{ backgroundColor: "var(--surface)" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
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
            <div>
              <p className="mp-eyebrow">Audited Action</p>
              <h3
                id="confirm-modal-title"
                className="text-lg font-extrabold tracking-tight"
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
            className="rounded-lg p-1.5 hover:opacity-80 cursor-pointer"
            style={{ color: "var(--muted)" }}
          >
            <X size={18} />
          </button>
        </div>

        <p
          className="mt-3 text-sm leading-relaxed"
          style={{ color: "var(--muted)" }}
        >
          {description}
        </p>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="confirm-action-reason"
              className="block text-xs font-bold uppercase tracking-wide"
              style={{ color: "var(--ink)" }}
            >
              Reason (required)
            </label>
            <span
              className="text-[11px] font-semibold tabular-nums"
              style={{ color: trimmedLen >= 8 ? "var(--green)" : "var(--muted)" }}
            >
              {trimmedLen}/8 min chars
            </span>
          </div>
          <textarea
            id="confirm-action-reason"
            className="mp-input mt-1.5 min-h-[92px] resize-y"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={reasonPlaceholder}
          />
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Permanently recorded in the immutable Activity Log.
          </p>
        </div>

        <label
          className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl p-3.5 text-xs"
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

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--red-soft)",
              borderColor: "var(--red)",
              color: "var(--red)",
            }}
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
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
                await onConfirm(reason.trim());
                onClose();
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Action failed. Nothing is confirmed.",
                );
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
