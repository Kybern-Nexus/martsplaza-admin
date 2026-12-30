import { Check, Copy, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState, type FormEvent } from "react";
import { supportAccessApi } from "../api/client";
import { useAdmin } from "../context/AdminContext";

export function MfaVerifyView() {
  const { access, verifyMfa, sessionError, signOut } = useAdmin();
  const [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<{
    secret: string;
    authenticator_uri: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isInvited = access?.state === "invited";

  async function startEnrollment() {
    setBusy(true);
    setError("");
    try {
      setEnrollment(await supportAccessApi.enroll());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start authenticator setup.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await verifyMfa(code);
      setCode("");
      setEnrollment(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid verification code. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "var(--paper)" }}
    >
      {/* Top Bar */}
      <header
        className="w-full border-b px-6 sm:px-10 h-16 flex items-center justify-between"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--line)",
        }}
      >
        <div className="flex items-center gap-3">
          <img
            src="/martsplaza-logo.svg"
            alt="MartsPlaza"
            className="h-7 w-auto block"
          />
          <span
            className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: "var(--peach)", color: "var(--orange)" }}
          >
            Admin Verification
          </span>
        </div>

        <div className="flex items-center gap-3">
          {access && (
            <span
              className="hidden sm:inline-block text-xs font-semibold px-3 py-1.5 rounded-full border"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
                color: "var(--ink)",
              }}
            >
              {access.staff_name}
            </span>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer transition-colors"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--line)",
              color: "var(--muted)",
            }}
          >
            <LogOut size={14} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Focused Verification Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <div
          className="w-full max-w-[460px] rounded-2xl border p-8 sm:p-10 space-y-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <div className="space-y-2 text-center">
            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
              style={{ backgroundColor: "var(--peach)", color: "var(--orange)" }}
            >
              {isInvited ? <ShieldCheck size={24} /> : <KeyRound size={24} />}
            </div>
            <h1
              className="text-2xl font-extrabold tracking-tight"
              style={{ color: "var(--ink)" }}
            >
              {isInvited
                ? "Set up two-factor authentication"
                : "Two-factor verification"}
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              {isInvited
                ? "Pair your authenticator app with your staff account before entering the control plane."
                : "Enter the 6-digit code from your authenticator app to unlock your session."}
            </p>
          </div>

          {(error || sessionError) && (
            <div
              role="alert"
              className="rounded-xl border px-4 py-3 text-sm font-medium"
              style={{
                backgroundColor: "var(--red-soft)",
                borderColor: "var(--red)",
                color: "var(--red)",
              }}
            >
              {error || sessionError}
            </div>
          )}

          {/* First-time authenticator setup flow */}
          {isInvited && !enrollment && (
            <div
              className="rounded-xl border p-5 space-y-3 text-center"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
              }}
            >
              <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                We generate your setup QR code locally in your browser so your
                secret key never touches third-party image services.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void startEnrollment()}
                className="mp-btn-secondary w-full text-sm font-bold cursor-pointer"
              >
                {busy ? "Generating QR code…" : "Generate authenticator QR"}
              </button>
            </div>
          )}

          {enrollment && (
            <div
              className="rounded-xl border p-5 space-y-4"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
              }}
            >
              <div className="flex flex-col items-center gap-3">
                <div className="rounded-2xl bg-white p-3 border shadow-xs">
                  <QRCodeSVG
                    value={enrollment.authenticator_uri}
                    size={164}
                    title="Authenticator setup QR code"
                  />
                </div>
                <p className="text-xs text-center" style={{ color: "var(--muted)" }}>
                  Scan with Google Authenticator, 1Password, or Authy — or copy
                  the setup key below.
                </p>
              </div>

              <div className="space-y-1.5">
                <code
                  className="block break-all rounded-lg border px-3 py-2 font-mono text-xs text-center select-all"
                  style={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--line)",
                    color: "var(--ink)",
                  }}
                >
                  {enrollment.secret}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(enrollment.secret);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold py-1 cursor-pointer"
                  style={{ color: "var(--orange)" }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copied to clipboard" : "Copy setup key"}
                </button>
              </div>
            </div>
          )}

          {/* 6-digit TOTP entry form (shown for active staff, or once enrollment QR is generated) */}
          {(!isInvited || enrollment) && (
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label
                  htmlFor="totp-code"
                  className="block text-sm font-semibold mb-1.5"
                  style={{ color: "var(--ink)" }}
                >
                  6-digit authentication code
                </label>
                <input
                  id="totp-code"
                  className="mp-input h-12 text-center text-xl font-extrabold tracking-[0.32em] tabular-nums"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder="000000"
                  required
                  pattern="[0-9]{6}"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
              </div>

              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="mp-btn-primary w-full h-11 text-sm font-bold cursor-pointer"
              >
                {busy ? "Verifying…" : "Verify and continue"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
