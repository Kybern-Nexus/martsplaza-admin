import { useState, type FormEvent } from "react";
import { adminStaffApi, adminAuditApi } from "../api/client";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
export function TeamAuditView() {
  const { hasPermission, access } = useAdmin();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState(""),
    [chosen, setChosen] = useState<string[]>([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  async function invite(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await adminStaffApi.invite(
        email,
        chosen,
        firstName || "Admin",
        lastName || "Staff",
        password || undefined,
      );
      setMessage(
        "Staff invitation recorded. The admin account owner can sign in and enroll their authenticator.",
      );
      setEmail("");
      setPassword("");
      setChosen([]);
      setVersion((v) => v + 1);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Invitation failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageTitle
        title="Team & Activity Log"
        description="Verified staff grants and server-recorded operator activity."
      />
      {hasPermission("staff.manage") && (
        <form onSubmit={invite} className="mp-card p-5 space-y-4">
          <h2 className="font-bold">Invite an admin account</h2>
          <label className="block">
            Work email
            <input
              className="mp-input mt-2"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block">
            First name
            <input
              className="mp-input mt-2"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </label>
          <label className="block">
            Last name
            <input
              className="mp-input mt-2"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </label>
          <label className="block">
            Initial password for a new admin account
            <input
              className="mp-input mt-2"
              type="password"
              minLength={10}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="font-bold mb-2">Explicit permissions</legend>
            {access?.permissions.map((p) => (
              <label key={p} className="text-sm flex gap-2">
                <input
                  type="checkbox"
                  checked={chosen.includes(p)}
                  onChange={(e) =>
                    setChosen((values) =>
                      e.target.checked
                        ? [...values, p]
                        : values.filter((v) => v !== p),
                    )
                  }
                />
                {p.replaceAll(".", " — ")}
              </label>
            ))}
          </fieldset>
          <button className="mp-btn-primary" disabled={busy || !chosen.length}>
            {busy ? "Recording…" : "Record invitation"}
          </button>
          {message && <p role="status">{message}</p>}
        </form>
      )}
      {hasPermission("staff.read", "staff.manage") && (
        <ResourcePanel
          key={version}
          title="Staff"
          load={adminStaffApi.list}
          name={(r) => r.name}
          columns={[
            { label: "Name", render: (r) => r.name },
            { label: "Email", render: (r) => r.email_masked },
            { label: "State", render: (r) => r.state },
            { label: "Permissions", render: (r) => r.permissions.join(", ") },
          ]}
          actions={(r) =>
            hasPermission("staff.manage") &&
            r.user_id !== access?.user_id &&
            r.state !== "revoked"
              ? [
                  {
                    label: "Revoke access",
                    destructive: true,
                    run: (_row, reason) =>
                      adminStaffApi.revoke(r.user_id, reason),
                  },
                ]
              : []
          }
        />
      )}
      {hasPermission("audit.read") && (
        <ResourcePanel
          title="Activity log"
          load={adminAuditApi.list}
          name={(r) => r.event}
          columns={[
            { label: "Action", render: (r) => r.event.replaceAll("_", " ") },
            {
              label: "Operator",
              render: (r) =>
                (r as typeof r & { actor_name?: string }).actor_name ??
                "Staff operator",
            },
            {
              label: "Reason",
              render: (r) =>
                typeof r.facts.reason === "string"
                  ? r.facts.reason
                  : "Not applicable",
            },
            { label: "Recorded", render: (r) => date(r.occurred_at) },
          ]}
        />
      )}
    </div>
  );
}
