import { adminUsersApi } from "../api/client";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
export function BuyersView() {
  const { hasPermission, globalSearch } = useAdmin();
  return (
    <div className="space-y-6">
      <PageTitle
        title="Buyers (Users)"
        description="Search registered accounts and manage access with an accountable reason."
      />
      <ResourcePanel
        key={globalSearch}
        title="Registered accounts"
        load={() => adminUsersApi.list(globalSearch)}
        name={(r) => r.name}
        columns={[
          { label: "Name", render: (r) => r.name },
          { label: "Email", render: (r) => r.email_masked },
          { label: "Phone", render: (r) => r.phone_masked },
          { label: "Account type", render: (r) => r.role },
          {
            label: "Status",
            render: (r) => (r.is_active ? "Active" : "Suspended"),
          },
          { label: "Joined", render: (r) => date(r.created_at) },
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
