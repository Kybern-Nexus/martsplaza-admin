import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAdmin } from "../context/AdminContext";
import { ConfirmActionModal } from "./ConfirmActionModal";

export function money(minor: string | null | undefined): string {
  if (minor == null) return "Not confirmed";
  const n = BigInt(minor),
    v = n < 0n ? -n : n;
  return `${n < 0n ? "-" : ""}₦${(v / 100n).toLocaleString("en-NG")}.${(v % 100n).toString().padStart(2, "0")}`;
}

export function date(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}

export function useResource<T>(load: () => Promise<T>, enabled = true) {
  const { currentAdmin, access } = useAdmin();
  const identity = `${currentAdmin?.id}:${access?.permissions.join(",")}`;
  const latest = useRef(load);
  latest.current = load;
  const generation = useRef(0);
  const [state, setState] = useState<{
    data?: T;
    error: string;
    loading: boolean;
  }>({ error: "", loading: true });

  async function reload() {
    const run = ++generation.current;
    setState((prev) => ({ data: prev.data, error: "", loading: true }));
    try {
      const data = await latest.current();
      if (run === generation.current)
        setState({ data, error: "", loading: false });
    } catch (e) {
      if (run === generation.current)
        setState({
          error:
            e instanceof Error ? e.message : "Unable to load this information.",
          loading: false,
        });
    }
  }

  useEffect(() => {
    if (enabled) void reload();
    return () => {
      generation.current++;
    };
  }, [identity, enabled]);

  return { ...state, reload };
}

type Action<T> = {
  label: string;
  destructive?: boolean;
  onClick?: (row: T) => void;
  run?: (row: T, reason: string, clientId: string) => Promise<unknown>;
};

export function ResourcePanel<T>({
  title,
  subtitle,
  load,
  columns,
  actions,
  name,
  emptyMessage,
  headerSlot,
}: {
  title: string;
  subtitle?: string;
  load: () => Promise<{ items: T[] }>;
  columns: { label: string; render: (row: T) => ReactNode; align?: "left" | "right" }[];
  actions?: (row: T) => Action<T>[];
  name: (row: T) => string;
  emptyMessage?: string;
  headerSlot?: ReactNode;
}) {
  const resource = useResource(load);
  const [selection, setSelection] = useState<{
    row: T;
    action: Action<T>;
    clientId: string;
  } | null>(null);

  const items = resource.data?.items ?? [];
  const rowsWithActions = items.map((row) => ({
    row,
    rowActions: actions ? actions(row) : [],
  }));
  const showActions = rowsWithActions.some((entry) => entry.rowActions.length > 0);

  return (
    <section
      className="mp-card overflow-hidden"
      style={{ boxShadow: "var(--card-shadow)" }}
    >
      {/* Card Header */}
      <div
        className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
              {title}
            </h2>
            {!resource.loading && !resource.error && (
              <span
                className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                style={{
                  backgroundColor: "var(--paper)",
                  color: "var(--muted)",
                  border: "1px solid var(--line)",
                }}
              >
                {items.length}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {headerSlot}
          <button
            type="button"
            className="mp-btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            disabled={resource.loading}
            onClick={() => void resource.reload()}
          >
            <RefreshCw size={13} className={resource.loading ? "animate-spin" : ""} />
            <span>{resource.loading ? "Loading…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      {resource.loading && !resource.data ? (
        <div role="status" className="p-5 space-y-3">
          <span className="sr-only">Loading {title.toLowerCase()}…</span>
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-11 rounded-xl animate-pulse"
              style={{ backgroundColor: "var(--paper)" }}
            />
          ))}
        </div>
      ) : resource.error ? (
        <div className="p-5">
          <div
            role="alert"
            className="rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--red-soft)",
              borderColor: "var(--red)",
              color: "var(--red)",
            }}
          >
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <AlertCircle size={16} className="shrink-0" />
              <span>{resource.error}</span>
            </div>
            <button
              type="button"
              onClick={() => void resource.reload()}
              className="text-xs font-bold underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      ) : !items.length ? (
        <div className="px-6 py-12 text-center space-y-2">
          <div
            className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: "var(--paper)", color: "var(--muted)" }}
          >
            <Inbox size={18} />
          </div>
          <p className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
            {emptyMessage ?? "No records to show."}
          </p>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Records matching your current view and permissions appear here automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr
                className="border-b"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                {columns.map((c) => (
                  <th
                    key={c.label}
                    scope="col"
                    className={`px-4 py-3 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                      c.align === "right" ? "text-right" : "text-left"
                    }`}
                    style={{ color: "var(--muted)" }}
                  >
                    {c.label}
                  </th>
                ))}
                {showActions && (
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider whitespace-nowrap"
                    style={{ color: "var(--muted)" }}
                  >
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rowsWithActions.map(({ row, rowActions }, i) => {
                return (
                  <tr
                    key={
                      (row as { id?: string; user_id?: string }).id ??
                      (row as { user_id?: string }).user_id ??
                      i
                    }
                    className="border-t transition-colors hover:bg-[var(--paper)]/70"
                    style={{ borderColor: "var(--line)" }}
                  >
                    {columns.map((c) => (
                      <td
                        key={c.label}
                        className={`px-4 py-3.5 align-middle ${
                          c.align === "right" ? "text-right tabular-nums" : ""
                        }`}
                      >
                        {c.render(row)}
                      </td>
                    ))}
                    {showActions && (
                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          {rowActions.map((action) => (
                            <button
                              type="button"
                              key={action.label}
                              className="rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer transition-colors"
                              style={
                                action.destructive
                                  ? {
                                      backgroundColor: "var(--red-soft)",
                                      borderColor: "var(--red)",
                                      color: "var(--red)",
                                    }
                                  : {
                                      backgroundColor: "var(--surface)",
                                      borderColor: "var(--line-strong)",
                                      color: "var(--ink)",
                                    }
                              }
                              onClick={() => {
                                if (action.onClick) {
                                  action.onClick(row);
                                  return;
                                }
                                setSelection({
                                  row,
                                  action,
                                  clientId: crypto.randomUUID(),
                                });
                              }}
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(selection)}
        title={selection?.action.label ?? "Confirm action"}
        description={
          selection
            ? `${selection.action.label} for ${name(selection.row)}. Your reason will be recorded.`
            : ""
        }
        confirmLabel={selection?.action.label ?? "Confirm"}
        destructive={selection?.action.destructive}
        onClose={() => setSelection(null)}
        onConfirm={async (reason) => {
          if (!selection?.action.run) return;
          await selection.action.run(selection.row, reason, selection.clientId);
          await resource.reload();
        }}
      />
    </section>
  );
}

export function PageTitle({
  title,
  description,
  eyebrow = "MartsPlaza Admin",
  actions,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  const { activeSection, globalSearch, setGlobalSearch } = useAdmin();
  return (
    <header className="space-y-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mp-eyebrow">{eyebrow}</p>
          <h1
            className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1"
            style={{ color: "var(--ink)" }}
          >
            {title}
          </h1>
          <p className="text-sm mt-1.5 max-w-2xl" style={{ color: "var(--muted)" }}>
            {description}
          </p>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {["buyers", "merchants", "orders", "catalog"].includes(
        activeSection || "",
      ) && (
        <label className="md:hidden block text-xs font-bold mt-4">
          Search the current list
          <input
            type="search"
            className="mp-input mt-1.5"
            placeholder="Search by name, email, or reference…"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
          />
        </label>
      )}
    </header>
  );
}
