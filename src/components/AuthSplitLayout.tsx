import type { ReactNode } from "react";

export function AuthSplitLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen grid lg:grid-cols-12">
      {/* Left Dark Olive-Charcoal Brand Panel */}
      <aside
        className="lg:col-span-5 px-8 py-8 sm:px-12 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between relative overflow-hidden"
        style={{
          background: "linear-gradient(155deg, #25261F 0%, #151712 100%)",
          color: "#FFFFFF",
        }}
      >
        <div
          className="pointer-events-none absolute -bottom-20 -left-16 w-80 h-80 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(225,226,142,0.18) 0%, transparent 70%)",
          }}
        />

        {/* Brand Header */}
        <header className="flex items-center gap-2.5 relative z-10">
          <img
            src="/martsplaza-logo.svg"
            alt="MartsPlaza"
            className="h-7 w-auto block"
          />
          <span
            className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: "#E1E28E", color: "#1A1A1A" }}
          >
            Admin Portal
          </span>
        </header>

        {/* Core Messaging */}
        <div className="my-10 lg:my-auto space-y-4 relative z-10 max-w-md">
          <h2 className="text-3xl sm:text-[32px] font-extrabold leading-snug tracking-tight text-white">
            One unified control plane for MartsPlaza operations.
          </h2>
          <p className="text-sm text-white/75 leading-relaxed">
            Finance reconciliation, Support adjudication, Merchant governance,
            Waitlist benefits, and Marts AI oversight — secured behind dedicated
            staff identities.
          </p>

          <ul className="space-y-2.5 pt-2 text-[13px] text-white/85">
            <li className="flex items-start gap-2.5">
              <span className="font-bold" style={{ color: "#E1E28E" }}>
                ✓
              </span>
              <span>Dedicated staff accounts only (no buyer/merchant logins)</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold" style={{ color: "#E1E28E" }}>
                ✓
              </span>
              <span>Local TOTP QR (15m session · 5 failed tries = 15m lock)</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold" style={{ color: "#E1E28E" }}>
                ✓
              </span>
              <span>Lost authenticator? Ask a Staff Admin for out-of-band reset</span>
            </li>
          </ul>
        </div>

        {/* Footer */}
        <footer className="text-xs text-white/55 relative z-10">
          Kybern Nexus Limited · Private Staff Boundary
        </footer>
      </aside>

      {/* Right Editorial Atmosphere Canvas + Elevated Form Card */}
      <section
        className="lg:col-span-7 px-6 py-10 sm:px-10 flex flex-col justify-center relative overflow-hidden"
        style={{ backgroundColor: "var(--paper)" }}
      >
        {/* Warm terracotta + lime ambient glows */}
        <div
          className="pointer-events-none absolute -top-24 -right-20 w-96 h-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(217,108,6,0.20) 0%, transparent 68%)",
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 w-96 h-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(225,226,142,0.34) 0%, transparent 68%)",
          }}
        />

        {/* Topographic editorial contour lines */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.11]"
          viewBox="0 0 640 600"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M-40 120 Q 160 30, 340 130 T 680 80"
            stroke="var(--brand)"
            strokeWidth="1.5"
          />
          <path
            d="M-40 175 Q 190 95, 370 185 T 680 140"
            stroke="var(--brand)"
            strokeWidth="1.1"
          />
          <path
            d="M-40 480 Q 180 410, 390 490 T 680 440"
            stroke="var(--orange)"
            strokeWidth="1.3"
          />
          <path
            d="M-40 530 Q 210 465, 420 535 T 680 495"
            stroke="var(--orange)"
            strokeWidth="1"
          />
        </svg>

        {/* Subtle dot-grain texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.42]"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in srgb, var(--line-strong) 45%, transparent) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        />

        {/* Elevated Auth Card */}
        <div
          className="mp-card max-w-[436px] w-full mx-auto p-7 sm:p-8 relative z-10"
          style={{
            borderRadius: "24px",
            boxShadow:
              "0 16px 40px rgba(26,24,20,0.08), 0 1px 2px rgba(26,24,20,0.04)",
          }}
        >
          {children}
        </div>
      </section>
    </main>
  );
}
