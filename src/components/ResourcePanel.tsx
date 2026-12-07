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
    setState({ error: "", loading: true });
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
  run: (row: T, reason: string, clientId: string) => Promise<unknown>;
};
export function ResourcePanel<T>({
  title,
  load,
  columns,
  actions,
  name,
}: {
  title: string;
  load: () => Promise<{ items: T[] }>;
  columns: { label: string; render: (row: T) => ReactNode }[];
  actions?: (row: T) => Action<T>[];
  name: (row: T) => string;
}) {
  const resource = useResource(load);
  const [selection, setSelection] = useState<{
    row: T;
    action: Action<T>;
    clientId: string;
  } | null>(null);
  return (
    <section className="mp-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button
          className="mp-btn-secondary"
          disabled={resource.loading}
          onClick={() => void resource.reload()}
        >
          Refresh
        </button>
      </div>
      {resource.loading ? (
        <p role="status">Loading {title.toLowerCase()}…</p>
      ) : resource.error ? (
        <p role="alert" style={{ color: "var(--red)" }}>
          {resource.error}
        </p>
      ) : !resource.data?.items.length ? (
        <p>No records to show.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th className="p-3" key={c.label} scope="col">
                    {c.label}
                  </th>
                ))}
                {actions && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {resource.data.items.map((row, i) => (
                <tr
                  key={
                    (row as { id?: string; user_id?: string }).id ??
                    (row as { user_id?: string }).user_id ??
                    i
                  }
                  className="border-t"
                  style={{ borderColor: "var(--line)" }}
                >
                  {columns.map((c) => (
                    <td className="p-3" key={c.label}>
                      {c.render(row)}
                    </td>
                  ))}
                  {actions && (
                    <td className="p-3">
                      <div className="flex flex-wrap gap-2">
                        {actions(row).map((action) => (
                          <button
                            className="mp-btn-secondary"
                            key={action.label}
                            onClick={() =>
                              setSelection({
                                row,
                                action,
                                clientId: crypto.randomUUID(),
                              })
                            }
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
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
          if (!selection) return;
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
}: {
  title: string;
  description: string;
}) {
  const { activeSection, globalSearch, setGlobalSearch } = useAdmin();
  return (
    <header>
      <p className="mp-eyebrow">MartsPlaza Admin</p>
      <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">{title}</h1>
      <p className="text-sm mt-2" style={{ color: "var(--muted)" }}>
        {description}
      </p>
      {["buyers", "merchants", "orders", "catalog"].includes(
        activeSection || "",
      ) && (
        <label className="md:hidden block text-sm font-bold mt-4">
          Search the current list
          <input
            type="search"
            className="mp-input mt-2"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
          />
        </label>
      )}
    </header>
  );
}
