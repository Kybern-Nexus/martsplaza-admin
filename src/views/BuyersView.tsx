import { adminUsersApi } from "../api/client";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

export function BuyersView() {
  const { hasPermission, globalSearch } = useAdmin();

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Marketplace Directory"
        title="Buyers (Users)"
        description="Search registered accounts, inspect masked contact details, and manage account access with an audited reason."
      />
      <ResourcePanel
        key={globalSearch}
        title="Registered accounts"
        subtitle="Showing masked contact information to protect customer PII."
        load={() => adminUsersApi.list(globalSearch)}
        name={(r) => r.name}
        emptyMessage="No buyer accounts match your current search."
        columns={[
          {
            label: "Account",
            render: (r) => (
              <div className="min-w-0">
                <div className="font-bold" style={{ color: "var(--ink)" }}>
                  {r.name}
                </div>
                <div className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                  {r.email_masked}
                </div>
              </div>
            ),
          },
          {
            label: "Phone",
            render: (r) => (
              <span className="font-mono text-xs" style={{ color: "var(--muted)" }}>
                {r.phone_masked || "Not set"}
              </span>
            ),
          },
          {
            label: "Role",
            render: (r) => (
              <StatusPill
                label={r.role}
                tone={r.role.toLowerCase() === "merchant" ? "brand" : "neutral"}
              />
            ),
          },
          {
            label: "Status",
            render: (r) => (
              <StatusPill
                label={r.is_active ? "Active" : "Suspended"}
                tone={r.is_active ? "green" : "red"}
              />
            ),
          },
          {
            label: "Joined",
            render: (r) => (
              <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                {date(r.created_at)}
              </span>
            ),
          },
        ]}
        actions={(r) =>
          hasPermission("users.manage")
            ? [
                {
                  label: r.is_active ? "Suspend" : "Reactivate",
                  destructive: r.is_active,
                  run: (_row, reason) =>
                    r.is_active
                      ? adminUsersApi.suspend(r.id, reason)
                      : adminUsersApi.reactivate(r.id, reason),
                },
              ]
            : []
        }
      />
    </div>
  );
}
