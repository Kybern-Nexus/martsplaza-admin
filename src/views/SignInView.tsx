import { ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthSplitLayout } from "../components/AuthSplitLayout";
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
        err instanceof Error
          ? err.message
          : "Unable to sign in. Check your credentials.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthSplitLayout>
      <div className="space-y-5">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--peach)",
              color: "var(--orange)",
            }}
          >
            <Lock size={20} />
          </div>
          <div>
            <h1
              className="text-xl font-extrabold tracking-tight leading-tight"
              style={{ color: "var(--ink)" }}
            >
              Staff sign in
            </h1>
            <span
              className="text-[11.5px] font-medium"
              style={{ color: "var(--muted)" }}
            >
              Step 1 of 2 · Dedicated staff credentials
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-bold mb-1.5"
              style={{ color: "var(--ink)" }}
            >
              Work email
            </label>
            <input
              id="admin-email"
              className="mp-input h-11 rounded-xl px-3.5 text-sm"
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
              className="block text-xs font-bold mb-1.5"
              style={{ color: "var(--ink)" }}
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                className="mp-input h-11 rounded-xl px-3.5 pr-11 text-sm"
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
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md cursor-pointer"
                style={{ color: "var(--muted)" }}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mp-btn-primary w-full min-h-[48px] mt-1 inline-flex items-center justify-center gap-2 text-sm font-bold cursor-pointer"
            style={{
              borderRadius: "14px",
              boxShadow:
                "0 6px 18px rgba(173,80,0,0.26), inset 0 1px 0 rgba(255,255,255,0.18)",
            }}
          >
            <span>{busy ? "Signing in…" : "Continue to verification"}</span>
            {!busy && <ArrowRight size={16} />}
          </button>
        </form>
      </div>
    </AuthSplitLayout>
  );
}
