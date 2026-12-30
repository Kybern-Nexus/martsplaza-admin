import { Download, Megaphone, UserPlus } from "lucide-react";
import { useState } from "react";
import {
  adminAuditApi,
  adminControlsApi,
  adminStaffApi,
  type BackendStaffRow,
} from "../api/client";
import { ConfirmActionModal } from "../components/ConfirmActionModal";
import { PageTitle, ResourcePanel, date } from "../components/ResourcePanel";
import { StatusPill } from "../components/StatusPill";
import { useAdmin } from "../context/AdminContext";

export function TeamAuditView() {
  const { hasPermission, access } = useAdmin();
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");

  // Invite Staff Slide-Over Drawer
  const [inviteOpen, setInviteOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);

  // Reset MFA Out-of-Band Verification Drawer
  const [resetMfaTarget, setResetMfaTarget] = useState<BackendStaffRow | null>(
    null,
  );
  const [oobVerified, setOobVerified] = useState(false);

  // Edit Permissions Matrix Drawer
  const [permTarget, setPermTarget] = useState<BackendStaffRow | null>(null);
  const [editedPerms, setEditedPerms] = useState<string[]>([]);

  // Platform Announcements Composer + Audited Publish Drawer
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annAudience, setAnnAudience] = useState<"all" | "buyers" | "merchants">(
    "all",
  );
  const [annDrawerOpen, setAnnDrawerOpen] = useState(false);
  const [annMsg, setAnnMsg] = useState("");

  const canManageStaff = hasPermission("staff.manage");

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Governance & Compliance"
        title="Team RBAC, Announcements & Audit Log"
        description="Manage staff invitations, out-of-band MFA resets, subset permissions, platform announcements, and immutable audit exports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageStaff && (
              <button
                type="button"
                onClick={() => {
                  setFirstName("");
                  setLastName("");
                  setEmail("");
                  setPassword("");
                  setChosen([]);
                  setInviteOpen(true);
                }}
                className="mp-btn-primary inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              >
                <UserPlus size={14} />
                <span>Invite staff member</span>
              </button>
            )}
            {hasPermission("audit.read") && (
              <a
                href={adminControlsApi.auditExportUrl(2000)}
                className="mp-btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
              >
                <Download size={14} />
                <span>Export Audit CSV</span>
              </a>
            )}
          </div>
        }
      />

      {message && (
        <p
          role="status"
          className="rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: "var(--green-soft)",
            borderColor: "var(--green)",
            color: "var(--green)",
          }}
        >
          {message}
        </p>
      )}

      {/* Platform Announcements Composer with Audience Pills + Live Banner Preview */}
      {canManageStaff && (
        <section
          className="mp-card p-6 space-y-4"
          style={{ boxShadow: "var(--card-shadow)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: "var(--peach)", color: "var(--orange)" }}
              >
                <Megaphone size={17} />
              </div>
              <div>
                <h2 className="text-base font-extrabold">
                  Platform Announcements
                </h2>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Broadcast verified operational notices to brands, merchants, and buyers.
                </p>
              </div>
            </div>

            {/* Audience Pill Selector */}
            <div
              className="inline-flex p-1 rounded-xl border gap-1"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
              }}
            >
              {(
                [
                  { id: "all", label: "All Users" },
                  { id: "merchants", label: "Merchants" },
                  { id: "buyers", label: "Buyers" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnnAudience(opt.id)}
                  className="px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                  style={
                    annAudience === opt.id
                      ? {
                          backgroundColor: "var(--featured-surface)",
                          color: "#E1E28E",
                        }
                      : { color: "var(--muted)" }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 space-y-3">
              <label className="block text-xs font-bold">
                Announcement headline
                <input
                  className="mp-input mt-1.5"
                  placeholder="e.g. Scheduled payout maintenance window"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                />
              </label>
              <label className="block text-xs font-bold">
                Message body
                <textarea
                  className="mp-input mt-1.5 min-h-[88px] resize-y"
                  placeholder="Share clear timing and action guidance for merchants or buyers..."
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                />
              </label>
              <button
                type="button"
                disabled={annTitle.trim().length < 3 || annBody.trim().length < 8}
                onClick={() => setAnnDrawerOpen(true)}
                className="mp-btn-primary text-xs font-bold cursor-pointer"
              >
                Review &amp; publish announcement
              </button>
              {annMsg && (
                <p role="status" className="text-xs font-semibold" style={{ color: "var(--green)" }}>
                  {annMsg}
                </p>
              )}
            </div>

            {/* Live In-App Banner Preview */}
            <div
              className="lg:col-span-5 rounded-2xl border p-4 space-y-2.5"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Live In-App Preview
                </span>
                <StatusPill label={`Audience: ${annAudience}`} tone="brand" />
              </div>
              <div
                className="rounded-xl border p-3.5 space-y-1"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--line)",
                }}
              >
                <p className="text-sm font-extrabold" style={{ color: "var(--ink)" }}>
                  {annTitle.trim() || "Announcement headline preview"}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                  {annBody.trim() ||
                    "Your broadcast message will appear here exactly as recipients see it inside MartsPlaza."}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {hasPermission("staff.read", "staff.manage") && (
        <ResourcePanel
          key={version}
          title="Staff"
          subtitle="Manage active staff grants, subset permissions, and out-of-band MFA resets."
          load={adminStaffApi.list}
          name={(r) => r.name}
          columns={[
            {
              label: "Staff member",
              render: (r) => (
                <div>
                  <div className="font-bold" style={{ color: "var(--ink)" }}>
                    {r.name}
                  </div>
                  <div
                    className="text-xs font-mono"
                    style={{ color: "var(--muted)" }}
                  >
                    {r.email_masked}
                  </div>
                </div>
              ),
            },
            {
              label: "State",
              render: (r) => (
                <StatusPill
                  label={r.state}
                  tone={
                    r.state === "active"
                      ? "green"
                      : r.state === "invited"
                        ? "amber"
                        : "red"
                  }
                />
              ),
            },
            {
              label: "Permissions",
              render: (r) => (
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  {r.permissions.length} granted ·{" "}
                  {r.permissions.slice(0, 3).join(", ")}
                  {r.permissions.length > 3
                    ? ` +${r.permissions.length - 3}`
                    : ""}
                </span>
              ),
            },
          ]}
          actions={(r) =>
            canManageStaff &&
            r.user_id !== access?.user_id &&
            r.state !== "revoked"
              ? [
                  {
                    label: "Reset MFA",
                    onClick: (row) => {
                      setOobVerified(false);
                      setResetMfaTarget(row);
                    },
                  },
                  {
                    label: "Edit permissions",
                    onClick: (row) => {
                      setPermTarget(row);
                      setEditedPerms(
                        row.permissions.filter((p) =>
                          access?.permissions.includes(p),
                        ),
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
          subtitle="Append-only immutable record of staff actions across the control plane."
          load={adminAuditApi.list}
          name={(r) => r.event}
          columns={[
            {
              label: "Action",
              render: (r) => (
                <span className="font-mono text-xs font-bold">
                  {r.event.replaceAll("_", " ")}
                </span>
              ),
            },
            {
              label: "Operator",
              render: (r) =>
                (r as typeof r & { actor_name?: string }).actor_name ??
                r.operator_ref ??
                "Staff operator",
            },
            {
              label: "Reason",
              render: (r) =>
                typeof r.facts.reason === "string"
                  ? r.facts.reason
                  : "Not applicable",
            },
            {
              label: "Recorded",
              render: (r) => (
                <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                  {date(r.occurred_at)}
                </span>
              ),
            },
          ]}
        />
      )}

      {/* Right Slide-Over Drawer: Invite Staff Member */}
      <ConfirmActionModal
        open={inviteOpen}
        title="Invite staff member"
        description="Provision a dedicated AdminUser account with subset-only permissions. Deliver the initial password privately out-of-band; the invitee will enroll local TOTP on first sign-in."
        confirmLabel="Record invitation"
        extraValid={
          email.trim().includes("@") &&
          chosen.length > 0 &&
          (!password || password.length >= 10)
        }
        extraContent={
          <div className="space-y-3.5">
            <label className="block text-xs font-bold">
              Work email
              <input
                className="mp-input mt-1.5"
                type="email"
                placeholder="teammate@martsplaza.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                First name
                <input
                  className="mp-input mt-1.5"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </label>
              <label className="block text-xs font-bold">
                Last name
                <input
                  className="mp-input mt-1.5"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </label>
            </div>
            <label className="block text-xs font-bold">
              Initial password (min 10 chars, private handoff)
              <input
                className="mp-input mt-1.5"
                type="password"
                autoComplete="new-password"
                placeholder="At least 10 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold">
                Explicit permissions ({chosen.length} selected · subset-only)
              </legend>
              <div
                className="grid gap-2 sm:grid-cols-2 max-h-44 overflow-y-auto rounded-xl border p-3"
                style={{
                  backgroundColor: "var(--paper)",
                  borderColor: "var(--line)",
                }}
              >
                {(access?.permissions ?? []).map((p) => (
                  <label
                    key={p}
                    className="text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      className="accent-[#ad5000]"
                      checked={chosen.includes(p)}
                      onChange={(e) =>
                        setChosen((cur) =>
                          e.target.checked
                            ? [...cur, p]
                            : cur.filter((x) => x !== p),
                        )
                      }
                    />
                    <span>{p}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        }
        onClose={() => setInviteOpen(false)}
        onConfirm={async () => {
          await adminStaffApi.invite(
            email.trim(),
            chosen,
            firstName.trim() || "Admin",
            lastName.trim() || "Staff",
            password || undefined,
          );
          setMessage(
            `Staff invitation recorded for ${email.trim()}. They can sign in and enroll their local TOTP authenticator.`,
          );
          setVersion((v) => v + 1);
        }}
      />

      {/* Right Slide-Over Drawer: Out-of-Band Reset MFA */}
      <ConfirmActionModal
        open={Boolean(resetMfaTarget)}
        title={`Reset MFA · ${resetMfaTarget?.name ?? ""}`}
        description="Clears the staff member's existing TOTP secret, invalidates active MFA elevations, and transitions their grant to invited so they must re-enroll a fresh authenticator."
        confirmLabel="Reset MFA"
        destructive
        extraValid={oobVerified}
        extraContent={
          <label
            className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs"
            style={{
              backgroundColor: "var(--peach)",
              borderColor: "var(--line)",
            }}
          >
            <input
              type="checkbox"
              checked={oobVerified}
              onChange={(e) => setOobVerified(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#ad5000]"
            />
            <span>
              I verified <strong>{resetMfaTarget?.name}</strong>&apos;s identity
              out-of-band (voice/video call or in-person confirmation) before
              resetting their 2FA.
            </span>
          </label>
        }
        onClose={() => setResetMfaTarget(null)}
        onConfirm={async (reason) => {
          if (!resetMfaTarget) return;
          await adminControlsApi.resetStaffMfa(resetMfaTarget.user_id, reason);
          setMessage(
            `MFA reset for ${resetMfaTarget.name}. They must scan a new local QR code on next sign-in.`,
          );
          setVersion((v) => v + 1);
        }}
      />

      {/* Right Slide-Over Drawer: Edit Staff Permissions */}
      <ConfirmActionModal
        open={Boolean(permTarget)}
        title={`Edit permissions · ${permTarget?.name ?? ""}`}
        description="Toggle explicit permissions for this staff member. You may only grant a subset of your own active permissions."
        confirmLabel="Save permissions"
        extraValid={editedPerms.length > 0}
        extraContent={
          <fieldset className="space-y-2">
            <legend
              className="text-xs font-bold uppercase tracking-wide mb-2"
              style={{ color: "var(--ink)" }}
            >
              Subset permissions ({editedPerms.length} selected)
            </legend>
            <div
              className="grid gap-2 sm:grid-cols-2 max-h-52 overflow-y-auto rounded-xl border p-3"
              style={{
                backgroundColor: "var(--paper)",
                borderColor: "var(--line)",
              }}
            >
              {(access?.permissions ?? []).map((p) => (
                <label
                  key={p}
                  className="text-xs flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    className="accent-[#ad5000]"
                    checked={editedPerms.includes(p)}
                    onChange={(e) =>
                      setEditedPerms((cur) =>
                        e.target.checked
                          ? [...cur, p]
                          : cur.filter((x) => x !== p),
                      )
                    }
                  />
                  <span>{p}</span>
                </label>
              ))}
            </div>
          </fieldset>
        }
        onClose={() => setPermTarget(null)}
        onConfirm={async (reason) => {
          if (!permTarget) return;
          await adminControlsApi.editStaffPermissions(
            permTarget.user_id,
            editedPerms,
            reason,
          );
          setMessage(`Updated permissions for ${permTarget.name}.`);
          setVersion((v) => v + 1);
        }}
      />

      {/* Right Slide-Over Drawer: Publish Platform Announcement */}
      <ConfirmActionModal
        open={annDrawerOpen}
        title="Publish platform announcement"
        description={`Broadcast "${annTitle.trim()}" to audience: ${annAudience}.`}
        confirmLabel="Publish announcement"
        onClose={() => setAnnDrawerOpen(false)}
        onConfirm={async () => {
          const res = await adminControlsApi.publishAnnouncement({
            title: annTitle.trim(),
            body: annBody.trim(),
            audience: annAudience,
          });
          setAnnMsg(`Announcement "${res.title}" published to ${res.audience}.`);
          setAnnTitle("");
          setAnnBody("");
        }}
      />
    </div>
  );
}
