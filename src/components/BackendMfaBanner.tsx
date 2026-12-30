import { ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAdmin } from "../context/AdminContext";

export function BackendMfaBanner() {
  const { verifyMfa } = useAdmin();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      await verifyMfa(code);
      setCode("");
      setMessage(
        "Authenticator verified. Sensitive actions are unlocked for 5 minutes.",
      );
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mp-card px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-4"
      style={{
        backgroundColor: "var(--peach)",
        borderColor: "var(--line)",
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: "var(--surface)", color: "var(--orange)" }}
        >
          <ShieldCheck size={18} />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--orange)" }}>
            Step-Up MFA Elevation
          </div>
          <p className="text-xs mt-0.5" style={{ color: "var(--ink)" }}>
            Re-enter your 6-digit TOTP code before executing sensitive financial or governance writes.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          aria-label="Sensitive action authenticator code"
          className="mp-input w-36 h-10 text-center font-bold tracking-[0.22em] tabular-nums"
          placeholder="000000"
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          required
          onChange={(e) =>
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
        />
        <button
          type="submit"
          className="mp-btn-primary h-10 px-4 text-xs font-bold cursor-pointer"
          disabled={busy || code.length !== 6}
        >
          {busy ? "Verifying…" : "Verify MFA"}
        </button>
      </div>

      {message && (
        <p
          role="status"
          className="w-full text-xs font-semibold pt-1"
          style={{ color: isError ? "var(--red)" : "var(--green)" }}
        >
          {message}
        </p>
      )}
    </form>
  );
}
