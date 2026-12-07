import { QRCodeSVG } from "qrcode.react";
import { useState, type FormEvent } from "react";
import { useAdmin } from "../context/AdminContext";
import { supportAccessApi } from "../api/client";

export function AuthView() {
  const { access, signIn, verifyMfa, sessionError, signOut } = useAdmin();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<{
      secret: string;
      authenticator_uri: string;
    } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (access) {
        await verifyMfa(code);
        setCode("");
        setEnrollment(null);
      } else {
        await signIn(email, password);
        setPassword("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to verify access.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      className="min-h-screen flex items-center justify-center p-6"
      style={{ background: "var(--paper)" }}
    >
      <section className="mp-card w-full max-w-lg p-6 space-y-5">
        <img src="/martsplaza-logo.svg" alt="MartsPlaza" className="h-10" />
        <p className="mp-eyebrow">Admin Control Room</p>
        <h1 className="text-2xl font-extrabold">
          {access ? "Verify staff access" : "Staff sign in"}
        </h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Access is by invitation only. Use your MartsPlaza account and
          authenticator.
        </p>
        {(error || sessionError) && (
          <p role="alert" className="text-sm" style={{ color: "var(--red)" }}>
            {error || sessionError}
          </p>
        )}
        {access?.state === "invited" && !enrollment && (
          <button
            disabled={busy}
            className="mp-btn-secondary"
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                setEnrollment(await supportAccessApi.enroll());
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Unable to start enrollment.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Set up authenticator
          </button>
        )}
        {enrollment && (
          <div className="rounded-xl border p-4 space-y-2">
            <p>
              Add a time-based account named MartsPlaza to your authenticator
              using this setup key. Keep it private.
            </p>
            <QRCodeSVG
              value={enrollment.authenticator_uri}
              size={160}
              title="Authenticator setup QR code"
            />
            <code className="break-all">{enrollment.secret}</code>
          </div>
        )}
        <form onSubmit={submit} className="space-y-4">
          {!access ? (
            <>
              <label className="block text-sm font-bold">
                Work email
                <input
                  className="mp-input mt-2"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="block text-sm font-bold">
                Password
                <input
                  className="mp-input mt-2"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            </>
          ) : (
            <>
              <p>{access.staff_name}</p>
              <label className="block text-sm font-bold">
                6-digit authenticator code
                <input
                  className="mp-input mt-2"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  pattern="[0-9]{6}"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
              </label>
            </>
          )}
          <button className="mp-btn-primary w-full" disabled={busy}>
            {busy
              ? "Verifying…"
              : access
                ? "Verify and open dashboard"
                : "Continue to verification"}
          </button>
        </form>
        {access && (
          <button className="mp-btn-secondary" onClick={() => void signOut()}>
            Sign out
          </button>
        )}
      </section>
    </main>
  );
}
