import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAdmin } from "../context/AdminContext";

export function SignInView() {
  const { signIn, sessionError } = useAdmin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      setPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in. Check your credentials.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-12" style={{ backgroundColor: "var(--surface)" }}>
      {/* Left Brand Panel — full viewport height on desktop */}
      <aside
        className="lg:col-span-5 xl:col-span-5 px-8 py-8 sm:px-12 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between relative overflow-hidden"
        style={{
          background: "linear-gradient(160deg, #1E2019 0%, #131510 100%)",
          color: "#FFFFFF",
        }}
      >
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(217,108,6,0.18) 0%, transparent 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 w-96 h-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(225,226,142,0.12) 0%, transparent 70%)",
          }}
        />

        {/* Brand header */}
        <header className="flex items-center justify-between gap-3 relative z-10">
          <img
            src="/martsplaza-logo.svg"
            alt="MartsPlaza"
            className="h-8 w-auto block"
          />
          <span
            className="text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full"
            style={{ backgroundColor: "#E1E28E", color: "#1A1A1A" }}
          >
            Admin
          </span>
        </header>

        {/* Core positioning */}
        <div className="my-10 lg:my-auto space-y-6 relative z-10 max-w-md">
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
            Operations control plane for MartsPlaza.
          </h1>
          <p className="text-sm leading-relaxed text-white/70">
            Manage finance reconciliation, dispute adjudication, merchant
            governance, and platform operations from a dedicated staff boundary.
          </p>

          <dl className="grid gap-4 pt-4 border-t border-white/10">
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 p-2 rounded-lg shrink-0"
                style={{ backgroundColor: "rgba(225,226,142,0.12)", color: "#E1E28E" }}
              >
                <ShieldCheck size={16} />
              </div>
              <div>
                <dt className="text-xs font-bold text-white">Isolated Staff Identity</dt>
                <dd className="text-xs text-white/60 mt-0.5">
                  Marketplace buyer and merchant credentials cannot access this portal.
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 p-2 rounded-lg shrink-0"
                style={{ backgroundColor: "rgba(225,226,142,0.12)", color: "#E1E28E" }}
              >
                <Lock size={16} />
              </div>
              <div>
                <dt className="text-xs font-bold text-white">Hardware-Backed 2FA</dt>
                <dd className="text-xs text-white/60 mt-0.5">
                  Every session is verified with a local TOTP authenticator code.
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 p-2 rounded-lg shrink-0"
                style={{ backgroundColor: "rgba(225,226,142,0.12)", color: "#E1E28E" }}
              >
                <Sparkles size={16} />
              </div>
              <div>
                <dt className="text-xs font-bold text-white">Immutable Audit Trail</dt>
                <dd className="text-xs text-white/60 mt-0.5">
                  All financial, support, and moderation actions are logged with conflict guards.
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <footer className="text-xs text-white/45 relative z-10">
          Kybern Nexus Limited · Internal Staff Portal
        </footer>
      </aside>

      {/* Right Sign-In Canvas */}
      <section
        className="lg:col-span-7 xl:col-span-7 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20"
        style={{ backgroundColor: "var(--paper)" }}
      >
        <div
          className="w-full max-w-[440px] mx-auto rounded-2xl border p-8 sm:p-10"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <div className="space-y-2 mb-7">
            <p className="mp-eyebrow">Admin Control Room</p>
            <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
              Staff sign in
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              Enter your MartsPlaza work email and password to continue.
            </p>
          </div>

          {(error || sessionError) && (
            <div
              role="alert"
              className="mb-6 rounded-xl border px-4 py-3 text-sm font-medium"
              style={{
                backgroundColor: "var(--red-soft)",
                borderColor: "var(--red)",
                color: "var(--red)",
              }}
            >
              {error || sessionError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-sm font-semibold mb-1.5"
                style={{ color: "var(--ink)" }}
              >
                Work email
              </label>
              <input
                id="admin-email"
                className="mp-input h-11"
                type="email"
                autoComplete="username"
                autoFocus
                placeholder="name@martsplaza.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-semibold mb-1.5"
                style={{ color: "var(--ink)" }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  className="mp-input h-11 pr-11"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md cursor-pointer"
                  style={{ color: "var(--muted)" }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mp-btn-primary w-full h-11 mt-2 inline-flex items-center justify-center gap-2 text-sm font-bold cursor-pointer"
            >
              <span>{busy ? "Signing in…" : "Continue to verification"}</span>
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>

          <p
            className="mt-6 pt-5 border-t text-xs leading-relaxed"
            style={{ borderColor: "var(--line)", color: "var(--muted)" }}
          >
            Need staff access or locked out of your authenticator? Contact a
            platform administrator to invite your account or reset your 2FA.
          </p>
        </div>
      </section>
    </main>
  );
}
