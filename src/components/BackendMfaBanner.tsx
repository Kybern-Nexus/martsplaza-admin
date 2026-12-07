import { useState, type FormEvent } from "react";
import { useAdmin } from "../context/AdminContext";
export function BackendMfaBanner() {
  const { verifyMfa } = useAdmin();
  const [code, setCode] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await verifyMfa(code);
      setCode("");
      setMessage(
        "Authenticator verified. Sensitive actions are available for five minutes.",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className="mp-card p-4 mb-5 flex flex-wrap gap-3 items-center"
    >
      <label className="text-xs font-bold">
        Reverify for sensitive actions
        <input
          aria-label="Sensitive action authenticator code"
          className="mp-input mt-1"
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          required
          onChange={(e) =>
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
        />
      </label>
      <button className="mp-btn-secondary" disabled={busy}>
        Verify MFA
      </button>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </form>
  );
}
