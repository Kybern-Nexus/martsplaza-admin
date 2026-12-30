import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Scale,
  Search,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useAdmin } from "../context/AdminContext";
import type { AdminSection } from "../types/admin";
import { BackendMfaBanner } from "./BackendMfaBanner";

type NavItem = {
  id: AdminSection;
  label: string;
  icon: React.ReactNode;
};

type NavGroup = {
  heading: string;
  items: NavItem[];
};

export function AdminShell({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    access,
    activeSection,
    setActiveSection,
    activeRole,
    actorName,
    globalSearch,
    setGlobalSearch,
    toasts,
    dismissToast,
    signOut,
    allowedSections,
    sessionError,
  } = useAdmin();

  const searchRef = useRef<HTMLInputElement>(null);
  const [mfaOpen, setMfaOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navGroups: NavGroup[] = [
    {
      heading: "Command",
      items: [
        { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> },
        { id: "finance", label: "Finance & Payouts", icon: <Landmark size={17} /> },
      ],
    },
    {
      heading: "Operations & Support",
      items: [
        { id: "disputes", label: "Disputes & Returns", icon: <Scale size={17} /> },
        { id: "orders", label: "Orders & Deliveries", icon: <Package size={17} /> },
        { id: "catalog", label: "Products & Reviews", icon: <Tag size={17} /> },
      ],
    },
    {
      heading: "Marketplace & Growth",
      items: [
        { id: "merchants", label: "Merchants & Stores", icon: <Store size={17} /> },
        { id: "buyers", label: "Buyers (Users)", icon: <Users size={17} /> },
        { id: "marts", label: "Marts AI Assistant", icon: <Bot size={17} /> },
      ],
    },
    {
      heading: "Governance",
      items: [
        {
          id: "team",
          label:
            activeRole === "Super Admin"
              ? "Team & Activity Log"
              : "Activity Log & Notices",
          icon: <ShieldCheck size={17} />,
        },
      ],
    },
  ];

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => allowedSections.includes(item.id)),
    }))
    .filter((group) => group.items.length > 0);

  const initials = actorName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const searchEnabled = ["buyers", "merchants", "orders", "catalog"].includes(
    activeSection || "",
  );

  const mfaRemainingMin = access?.mfa_expires_at
    ? Math.max(
        1,
        Math.round(
          (new Date(access.mfa_expires_at).getTime() - Date.now()) / 60_000,
        ),
      )
    : null;

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row"
      style={{ backgroundColor: "var(--paper)", color: "var(--ink)" }}
    >
      {/* Responsive Dark Sidebar: full-height left rail on desktop, compact top rail on mobile */}
      <aside
        className="w-full lg:w-[256px] shrink-0 lg:sticky lg:top-0 lg:h-screen border-b lg:border-b-0 lg:border-r flex flex-col justify-between"
        style={{
          backgroundColor: "var(--sidebar-bg)",
          borderColor: "var(--sidebar-line)",
          color: "var(--sidebar-ink)",
        }}
      >
        <div className="flex flex-col min-h-0">
          {/* Brand Header inside Dark Sidebar */}
          <div className="flex items-center justify-between gap-2 px-4 lg:px-5 py-3.5 lg:pt-5 lg:pb-4">
            <button
              type="button"
              onClick={() => setActiveSection("overview")}
              className="flex items-center gap-2 cursor-pointer"
              aria-label="MartsPlaza Admin Home"
            >
              <img
                src="/martsplaza-logo.svg"
                alt="MartsPlaza"
                className="h-7 w-auto"
              />
            </button>
            <div className="flex items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                style={{ backgroundColor: "#E1E28E", color: "#1A1A1A" }}
              >
                Portal
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="Toggle navigation"
                className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                style={{ borderColor: "var(--sidebar-line)", color: "var(--sidebar-ink)" }}
              >
                {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
              </button>
            </div>
          </div>

          {/* Single Accessible Navigation (horizontal scroll on mobile, grouped vertical on desktop) */}
          <nav
            aria-label="Admin sections"
            className={`${
              mobileNavOpen ? "flex flex-col" : "flex overflow-x-auto"
            } lg:flex lg:flex-col gap-1.5 lg:gap-5 px-3 pb-3 lg:py-3 lg:overflow-y-auto`}
          >
            {visibleGroups.map((group) => (
              <div
                key={group.heading}
                className="flex lg:flex-col gap-1 lg:space-y-0.5 shrink-0"
              >
                <p
                  className="hidden lg:block px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em]"
                  style={{ color: "var(--sidebar-muted)" }}
                >
                  {group.heading}
                </p>
                {group.items.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className="flex shrink-0 lg:w-full items-center gap-2 lg:gap-2.5 rounded-xl px-3 py-2 lg:py-2.5 text-left text-xs lg:text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? "rgba(225, 226, 142, 0.14)"
                          : "transparent",
                        color: active ? "#E1E28E" : "var(--sidebar-ink)",
                        opacity: active ? 1 : 0.8,
                      }}
                    >
                      <span
                        style={{
                          color: active ? "#E1E28E" : "var(--sidebar-muted)",
                        }}
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Staff Identity + Sign Out Footer */}
        <div
          className="border-t px-4 py-3 lg:p-4 flex lg:flex-col items-center lg:items-stretch justify-between gap-3"
          style={{ borderColor: "var(--sidebar-line)" }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold"
              style={{
                backgroundColor: "rgba(225, 226, 142, 0.14)",
                color: "#E1E28E",
                border: "1px solid rgba(225, 226, 142, 0.22)",
              }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#F2F3EC]">
                {actorName}
              </div>
              <div
                className="truncate text-[11px] font-medium"
                style={{ color: "var(--sidebar-muted)" }}
              >
                {activeRole}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="flex shrink-0 lg:w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer hover:bg-white/5"
            style={{
              borderColor: "var(--sidebar-line)",
              color: "#FFAAA3",
            }}
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 mp-editorial-canvas">
        {/* Clean Light/Surface Top Utility Bar */}
        <header
          className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
          }}
        >
          <div className="relative flex-1 max-w-lg hidden sm:block">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--muted)" }}
            />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search current list"
              disabled={!searchEnabled}
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search orders (MP-...), stores, buyers, or cases..."
              className="w-full h-10 rounded-xl border pl-10 pr-10 text-xs font-medium transition-colors focus:outline-none"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
                color: "var(--ink)",
                opacity: searchEnabled ? 1 : 0.65,
              }}
            />
            <span
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border px-1.5 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--line)",
                color: "var(--muted)",
              }}
            >
              /
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 ml-auto">
            {/* Compact MFA Active Status Pill (expands step-up banner on click) */}
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--green-soft)",
                borderColor: "var(--line)",
                color: "var(--green)",
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--green)" }}
                aria-hidden="true"
              />
              <span>
                MFA active{mfaRemainingMin ? ` · ${mfaRemainingMin}m` : ""}
              </span>
              <button
                type="button"
                onClick={() => setMfaOpen((v) => !v)}
                className="underline font-bold cursor-pointer ml-0.5"
                style={{ color: "var(--green)" }}
              >
                {mfaOpen ? "Hide" : "Reverify"}
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-xl border cursor-pointer transition-colors"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--line)",
                color: "var(--ink)",
              }}
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1360px] w-full mx-auto">
          {sessionError && (
            <p
              role="alert"
              className="mb-4 rounded-xl border px-4 py-3 text-sm font-semibold"
              style={{
                backgroundColor: "var(--red-soft)",
                borderColor: "var(--red)",
                color: "var(--red)",
              }}
            >
              {sessionError}
            </p>
          )}
          {mfaOpen && <BackendMfaBanner />}
          {children}
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
          role="status"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg"
              style={{
                backgroundColor:
                  t.tone === "success"
                    ? "var(--green)"
                    : t.tone === "warning"
                      ? "var(--orange)"
                      : t.tone === "error"
                        ? "var(--red)"
                        : "var(--featured-surface)",
                color: "#ffffff",
              }}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
