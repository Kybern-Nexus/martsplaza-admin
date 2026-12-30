import { Download, Megaphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  adminAuditApi,
  adminControlsApi,
  adminStaffApi,
} from "../api/client";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";

export function TeamAuditView() {
  const { hasPermission, access } = useAdmin();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annAudience, setAnnAudience] = useState<"all" | "buyers" | "merchants">(
    "all",
  );
  const [annMsg, setAnnMsg] = useState("");
  const [annBusy, setAnnBusy] = useState(false);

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

  async function publishAnnouncement(e: FormEvent) {
    e.preventDefault();
    setAnnBusy(true);
    setAnnMsg("");
    try {
      const res = await adminControlsApi.publishAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        audience: annAudience,
      });
      setAnnMsg(`Announcement "${res.title}" published to ${res.audience}.`);
      setAnnTitle("");
      setAnnBody("");
    } catch (err) {
      setAnnMsg(
        err instanceof Error ? err.message : "Could not publish announcement.",
      );
    } finally {
      setAnnBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle
          title="Team RBAC, Announcements & Audit Log"
          description="Manage staff invitations, MFA resets, subset permissions, platform announcements, and immutable audit exports."
        />
        {hasPermission("audit.read") && (
          <a
            href={adminControlsApi.auditExportUrl(2000)}
            className="mp-btn-secondary inline-flex items-center gap-2 text-xs font-semibold"
          >
            <Download size={14} /> Export Audit CSV
          </a>
        )}
      </div>

      {hasPermission("staff.manage") && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={invite} className="mp-card p-5 space-y-4">
            <h2 className="text-base font-extrabold">Invite an admin account</h2>
            <label className="block text-xs font-bold">
              Work email
              <input
                className="mp-input mt-1.5 w-full"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                First name
                <input
                  className="mp-input mt-1.5 w-full"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </label>
              <label className="block text-xs font-bold">
                Last name
                <input
                  className="mp-input mt-1.5 w-full"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </label>
            </div>
            <label className="block text-xs font-bold">
              Initial password for a new admin account
              <input
                className="mp-input mt-1.5 w-full"
                type="password"
                minLength={10}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="text-xs font-bold mb-2">
                Explicit permissions (subset-only)
              </legend>
              {access?.permissions.map((p) => (
                <label key={p} className="text-xs flex items-center gap-2">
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
            <button
              className="mp-btn-primary text-xs font-bold cursor-pointer"
              disabled={busy || !chosen.length}
            >
              {busy ? "Recording…" : "Record invitation"}
            </button>
            {message && (
              <p role="status" className="text-xs font-semibold">
                {message}
              </p>
            )}
          </form>

          <form
            onSubmit={publishAnnouncement}
            className="mp-card p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone size={16} style={{ color: "var(--orange)" }} />
              <h2 className="text-base font-extrabold">
                Platform Announcements
              </h2>
            </div>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Send official Kybern Nexus / MartsPlaza operational notices
              (maintenance windows, holiday courier cutoffs).
            </p>
            <label className="block text-xs font-bold">
              Headline
              <input
                className="mp-input mt-1.5 w-full"
                required
                minLength={3}
                maxLength={140}
                placeholder="e.g. Public Holiday Courier Schedule"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
              />
            </label>
            <label className="block text-xs font-bold">
              Audience
              <select
                className="mp-input mt-1.5 w-full"
                value={annAudience}
                onChange={(e) =>
                  setAnnAudience(
                    e.target.value as "all" | "buyers" | "merchants",
                  )
                }
              >
                <option value="all">All Marketplace Users</option>
                <option value="buyers">Buyers Only</option>
                <option value="merchants">Merchants &amp; Stores Only</option>
              </select>
            </label>
            <label className="block text-xs font-bold">
              Announcement message
              <textarea
                className="mp-input mt-1.5 w-full py-2.5"
                rows={4}
                required
                minLength={10}
                maxLength={2000}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
              />
            </label>
            <button
              type="submit"
              disabled={annBusy}
              className="mp-btn-primary text-xs font-bold cursor-pointer"
            >
              {annBusy ? "Publishing…" : "Publish announcement"}
            </button>
            {annMsg && (
              <p role="status" className="text-xs font-semibold">
                {annMsg}
              </p>
            )}
          </form>
        </div>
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
                    label: "Reset MFA",
                    run: (_row, reason) =>
                      adminControlsApi.resetStaffMfa(r.user_id, reason),
                  },
                  {
                    label: "Edit permissions",
                    run: async (_row, reason) => {
                      const raw = window.prompt(
                        `Comma-separated permissions for ${r.name}:`,
                        r.permissions.join(", "),
                      );
                      if (!raw) return;
                      const perms = raw
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (!perms.length) return;
                      await adminControlsApi.editStaffPermissions(
                        r.user_id,
                        perms,
                        reason,
                      );
                    },
                  },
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
