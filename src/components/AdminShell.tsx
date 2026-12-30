import React, { useEffect, useRef } from "react";
import {
  Bot,
  CheckCircle2,
  Landmark,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useAdmin } from "../context/AdminContext";
import type { AdminSection } from "../types/admin";
import { BackendMfaBanner } from "./BackendMfaBanner";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    currentAdmin,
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

  const allowed = allowedSections;
  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard size={18} /> },
    { id: "buyers", label: "Buyers (Users)", icon: <Users size={18} /> },
    {
      id: "merchants",
      label: "Merchants & Stores",
      icon: <Store size={18} />,
    },
    {
      id: "orders",
      label: "Orders & Deliveries",
      icon: <Package size={18} />,
    },
    {
      id: "disputes",
      label: "Disputes & Returns",
      icon: <Scale size={18} />,
    },
    {
      id: "finance",
      label: "Finance & Payouts",
      icon: <Landmark size={18} />,
    },
    {
      id: "catalog",
      label: "Products & Reviews",
      icon: <Tag size={18} />,
    },
    { id: "marts", label: "Marts AI Assistant", icon: <Bot size={18} /> },
    {
      id: "team",
      label:
        activeRole === "Super Admin"
          ? "Team & Activity Log"
          : "Activity Log & Notices",
      icon: <ShieldCheck size={18} />,
    },
  ];

  const visibleNav = navItems.filter((item) => allowed.includes(item.id));

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "var(--paper)", color: "var(--ink)" }}
    >
      {/* Sticky Dark Brand Header */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: "#1a1a1a",
          borderColor: "#2c2c2c",
          color: "#ffffff",
        }}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveSection("overview")}
              className="flex items-center gap-2 cursor-pointer"
              aria-label="MartsPlaza Admin Home"
            >
              <img
                src="/martsplaza-logo.svg"
                alt="MartsPlaza"
                className="h-9 w-auto"
                style={{ minWidth: 132 }}
              />
            </button>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: "#313c24", color: "#e1e28e" }}
            >
              Admin Control Room
            </span>
          </div>

          {/* Global Search */}
          <div className="relative hidden flex-1 max-w-md md:block">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b2baaf]"
            />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search current list"
              disabled={
                !["buyers", "merchants", "orders", "catalog"].includes(
                  activeSection || "",
                )
              }
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder={
                ["buyers", "merchants", "orders", "catalog"].includes(
                  activeSection || "",
                )
                  ? "Search the current list… (press /)"
                  : "Search is available on list screens"
              }
              className="w-full rounded-xl border border-[#3a3a3a] bg-[#25261f] py-1.5 pl-9 pr-3 text-sm text-white placeholder-[#a5a79e] focus:border-[#e1e28e] focus:outline-none"
            />
          </div>

          {/* Right Controls: Signed-in Admin + Role + Sign Out + Theme */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#3a3a3a] bg-[#25261f] px-2.5 py-1.5 text-xs text-[#d5d2c3]">
              <CheckCircle2 size={14} style={{ color: "#95d7af" }} />
              <span className="font-semibold text-white">{actorName}</span>
              <span className="text-[#e1e28e]">· {activeRole}</span>
            </div>

            <button
              type="button"
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-lg border border-[#3a3a3a] bg-[#25261f] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#ffb36d] cursor-pointer"
            >
              <LogOut size={14} /> Sign Out
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#3a3a3a] bg-[#25261f] text-white hover:border-[#e1e28e] cursor-pointer"
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Locked Hybrid Dark Sidebar + Warm Paper Canvas */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        <aside
          className="w-full shrink-0 border-b lg:w-[252px] lg:border-b-0 lg:border-r"
          style={{
            backgroundColor: "var(--sidebar-bg)",
            borderColor: "var(--sidebar-line)",
            color: "var(--sidebar-ink)",
          }}
        >
          <div
            className="hidden lg:block border-b p-4"
            style={{ borderColor: "var(--sidebar-line)" }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold"
                style={{
                  backgroundColor: "rgba(225, 226, 142, 0.14)",
                  color: "#e1e28e",
                  border: "1px solid rgba(225, 226, 142, 0.22)",
                }}
              >
                {actorName
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#f2f3ec]">
                  {actorName}
                </div>
                <div className="truncate text-xs font-medium text-[#e1e28e]">
                  {activeRole}
                </div>
              </div>
            </div>
          </div>

          <nav
            aria-label="Admin sections"
            className="flex gap-1.5 overflow-x-auto p-3 lg:flex-col lg:gap-1 lg:p-3"
          >
            {visibleNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className="flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "rgba(225, 226, 142, 0.14)"
                      : "transparent",
                    color: active ? "#e1e28e" : "var(--sidebar-muted)",
                  }}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <span
                      style={{
                        color: active ? "#e1e28e" : "var(--sidebar-muted)",
                      }}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.badge ? (
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: active
                          ? "#e1e28e"
                          : "rgba(255, 170, 163, 0.18)",
                        color: active ? "#1a1a1a" : "#ffaaa3",
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div
            className="hidden lg:block m-3 rounded-xl p-3 text-xs"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.04)",
              border: "1px solid var(--sidebar-line)",
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold text-[#f2f3ec]">
              <ShoppingBag size={14} style={{ color: "#e1e28e" }} />
              Role-Based Access
            </div>
            <p
              className="mt-1 leading-relaxed"
              style={{ color: "var(--sidebar-muted)" }}
            >
              Showing {visibleNav.length} of 9 sections permitted for{" "}
              <strong className="text-[#f2f3ec]">{activeRole}</strong>.
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {sessionError && <p role="alert">{sessionError}</p>}
          <BackendMfaBanner />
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
