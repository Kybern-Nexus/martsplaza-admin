import { Check, Copy, KeyRound, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState, type FormEvent } from "react";
import { supportAccessApi } from "../api/client";
import { AuthSplitLayout } from "../components/AuthSplitLayout";
import { OtpInput } from "../components/OtpInput";
import { useAdmin } from "../context/AdminContext";

function formatSecret(secret: string): string {
  return secret.replace(/\s+/g, "").match(/.{1,4}/g)?.join(" ") ?? secret;
}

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
  const initials = (access?.staff_name ?? "ST")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function startEnrollment() {
    setBusy(true);
    setError("");
    try {
      setEnrollment(await supportAccessApi.enroll());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start authenticator setup.",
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
    <AuthSplitLayout>
      <div className="space-y-5">
        {/* Account Switcher Pill Bar */}
        {access && (
          <div
            className="flex items-center justify-between gap-2 p-2.5 pr-3.5 rounded-2xl border"
            style={{
              backgroundColor: "var(--paper)",
              borderColor: "var(--line)",
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0"
                style={{
                  backgroundColor: "var(--featured-surface)",
                  color: "#E1E28E",
                }}
              >
                {initials}
              </div>
              <span
                className="text-xs font-bold truncate"
                style={{ color: "var(--ink)" }}
              >
                {access.staff_name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="text-[11px] font-bold bg-transparent border-0 cursor-pointer shrink-0 hover:underline"
              style={{ color: "var(--orange)" }}
            >
              Switch
            </button>
          </div>
        )}

        {/* Header Icon Badge + Title */}
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--peach)",
              color: "var(--orange)",
            }}
          >
            {isInvited ? <ShieldCheck size={20} /> : <KeyRound size={20} />}
          </div>
          <div>
            <h1
              className="text-xl font-extrabold tracking-tight leading-tight"
              style={{ color: "var(--ink)" }}
            >
              Verify staff access
            </h1>
            <span
              className="text-[11.5px] font-medium"
              style={{ color: "var(--muted)" }}
            >
              {isInvited
                ? "Step 2 of 2 · First-time authenticator setup"
                : "Step 2 of 2 · Authenticator"}
            </span>
          </div>
        </div>

        {(error || sessionError) && (
          <div
            role="alert"
            className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--red-soft)",
              borderColor: "var(--red)",
              color: "var(--red)",
            }}
          >
            {error || sessionError}
          </div>
        )}

        {/* First-time authenticator setup prompt */}
        {isInvited && !enrollment && (
          <div
            className="rounded-2xl border p-5 space-y-3.5"
            style={{
              backgroundColor: "var(--paper)",
              borderColor: "var(--line)",
            }}
          >
            <p
              className="text-xs leading-relaxed"
              style={{ color: "var(--muted)" }}
            >
              Generate a locally rendered TOTP QR code to pair Google
              Authenticator, 1Password, or Authy with your staff account.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void startEnrollment()}
              className="mp-btn-secondary w-full h-11 rounded-xl text-xs font-bold cursor-pointer"
            >
              {busy ? "Generating QR…" : "Set up authenticator"}
            </button>
          </div>
        )}

        {/* Local QR + Setup Key Panel */}
        {enrollment && (
          <div
            className="rounded-2xl border p-4 flex flex-col sm:flex-row items-center gap-4"
            style={{
              backgroundColor: "var(--paper)",
              borderColor: "var(--line)",
            }}
          >
            <div className="rounded-2xl bg-white p-2.5 border shrink-0">
              <QRCodeSVG
                value={enrollment.authenticator_uri}
                size={124}
                title="Authenticator setup QR code"
              />
            </div>
            <div className="text-xs space-y-2 min-w-0 flex-1 w-full">
              <div
                className="font-bold text-[11px] uppercase tracking-wider"
                style={{ color: "var(--muted)" }}
              >
                Setup key
              </div>
              <div
                className="font-mono text-[11.5px] font-bold p-2.5 rounded-xl border tracking-wide break-all select-all"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--line)",
                  color: "var(--ink)",
                }}
              >
                {formatSecret(enrollment.secret)}
              </div>
              <span className="sr-only">{enrollment.secret}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(enrollment.secret);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--line)",
                  color: "var(--orange)",
                }}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? "Copied" : "Copy key"}</span>
              </button>
            </div>
          </div>
        )}

        {/* 6-Box Segmented OTP Form */}
        {(!isInvited || enrollment) && (
          <form onSubmit={handleVerify} className="space-y-5">
            <OtpInput
              id="totp-code"
              label="6-digit authenticator code"
              value={code}
              onChange={setCode}
              autoFocus
            />

            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="mp-btn-primary w-full min-h-[48px] text-sm font-bold cursor-pointer"
              style={{
                borderRadius: "14px",
                boxShadow:
                  "0 6px 18px rgba(173,80,0,0.26), inset 0 1px 0 rgba(255,255,255,0.18)",
              }}
            >
              {busy ? "Verifying…" : "Verify and open dashboard"}
            </button>
          </form>
        )}
      </div>
    </AuthSplitLayout>
  );
}
