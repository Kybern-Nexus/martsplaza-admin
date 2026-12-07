import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Megaphone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  adminAuditApi,
  adminStaffApi,
  type BackendAuditRow,
  type BackendStaffRow,
} from '../api/client';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { PlatformAnnouncement, StaffMember, StaffRoleTemplate } from '../types/admin';
import { ROLE_DESCRIPTIONS, roleCanWrite } from '../utils/format';

const ROLES: StaffRoleTemplate[] = [
  'Operations Lead',
  'Support Agent',
  'Trust & Safety',
  'Finance Specialist',
  'Read-Only Auditor',
  'Super Admin',
];

export function TeamAuditView() {
  const {
    staff,
    announcements,
    auditLogs,
    activeRole,
    inviteStaffMember,
    updateStaffRole,
    resetStaffMfa,
    toggleStaffRevoke,
    sendAnnouncement,
    resetDemoData,
  } = useAdmin();

  const canWrite = roleCanWrite(activeRole);
  const isSuper = activeRole === 'Super Admin';
  const [tab, setTab] = useState<'team' | 'audit' | 'announcements'>(isSuper ? 'team' : 'audit');

  // Audit filter
  const [auditFilter, setAuditFilter] = useState<string>('All');

  // Invite form (Super Admin only)
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRoleTemplate>('Support Agent');
  const [inviteError, setInviteError] = useState('');
  const [latestInvite, setLatestInvite] = useState<StaffMember | null>(null);
  const [copied, setCopied] = useState(false);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [liveStaff, setLiveStaff] = useState<BackendStaffRow[]>([]);
  const [liveAudit, setLiveAudit] = useState<BackendAuditRow[]>([]);
  const [liveReady, setLiveReady] = useState(false);
  const [liveMsg, setLiveMsg] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<BackendStaffRow | null>(null);

  const loadLiveTeamAudit = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([adminStaffApi.list(), adminAuditApi.list()]);
      setLiveStaff(s.items);
      setLiveAudit(a.items);
      setLiveReady(true);
    } catch {
      setLiveReady(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveTeamAudit();
  }, [loadLiveTeamAudit]);
  const [annAudience, setAnnAudience] = useState<PlatformAnnouncement['audience']>('All Merchants');

  // Staff modal
  const [staffModal, setStaffModal] = useState<{
    member: StaffMember;
    action: 'reset_mfa' | 'revoke';
  } | null>(null);

  const filteredLogs =
    auditFilter === 'All' ? auditLogs : auditLogs.filter((l) => l.category === auditFilter);

  const exportAuditJson = () => {
    const blob = new Blob([JSON.stringify(filteredLogs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `martsplaza-activity-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyInviteDetails = (member: StaffMember) => {
    const text = `MartsPlaza Admin Invitation\nEmail: ${member.email}\nRole: ${member.role}\nOne-Time Invite Code: ${member.inviteCode}\nGo to MartsPlaza Admin -> Accept Invitation to set your password and 2-step verification.`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mp-eyebrow">Governance &amp; Accountability</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
            {isSuper ? 'Team, Invitations & Activity Log' : 'Announcements & Activity Log'}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {isSuper
              ? 'Invite new admins by email, assign their role-based permissions, broadcast notices, and review the permanent Activity Log.'
              : 'Review the permanent Activity Log and marketplace notices. Only a Super Admin can invite or change admin accounts.'}
          </p>
        </div>
        {isSuper && (
          <button
            type="button"
            onClick={resetDemoData}
            className="mp-btn-secondary flex items-center gap-1.5 text-xs"
          >
            <RotateCcw size={14} /> Reset Seeded Data
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {isSuper && (
          <button
            type="button"
            onClick={() => setTab('team')}
            className="rounded-xl px-4 py-2 text-sm font-bold cursor-pointer"
            style={{
              backgroundColor: tab === 'team' ? 'var(--action-bg)' : 'var(--surface)',
              color: tab === 'team' ? 'var(--action-text)' : 'var(--ink)',
              border: `1px solid ${tab === 'team' ? 'transparent' : 'var(--line)'}`,
            }}
          >
            Team &amp; Invitations ({staff.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('audit')}
          className="rounded-xl px-4 py-2 text-sm font-bold cursor-pointer"
          style={{
            backgroundColor: tab === 'audit' ? 'var(--action-bg)' : 'var(--surface)',
            color: tab === 'audit' ? 'var(--action-text)' : 'var(--ink)',
            border: `1px solid ${tab === 'audit' ? 'transparent' : 'var(--line)'}`,
          }}
        >
          Activity Log ({auditLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('announcements')}
          className="rounded-xl px-4 py-2 text-sm font-bold cursor-pointer"
          style={{
            backgroundColor: tab === 'announcements' ? 'var(--action-bg)' : 'var(--surface)',
            color: tab === 'announcements' ? 'var(--action-text)' : 'var(--ink)',
            border: `1px solid ${tab === 'announcements' ? 'transparent' : 'var(--line)'}`,
          }}
        >
          Announcements ({announcements.length})
        </button>
      </div>

      {/* Tab: Team & Invitations (Super Admin Only) */}
      {tab === 'team' && isSuper && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setInviteError('');
              if (!inviteName.trim() || !inviteEmail.trim()) return;
              const res = inviteStaffMember(inviteName, inviteEmail, inviteRole);
              if (!res.ok) {
                setInviteError(res.error ?? 'Could not send invitation.');
                return;
              }
              setLatestInvite(res.member ?? null);
              setInviteName('');
              setInviteEmail('');
            }}
            className="mp-card p-5 space-y-4"
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <UserPlus size={16} style={{ color: 'var(--orange)' }} /> Invite New Admin (Super Admin Only)
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                Assign a role on invitation — the role automatically determines which pages and actions this admin can access.
              </p>
            </div>

            {inviteError && (
              <div
                className="flex items-center gap-2 rounded-xl p-3 text-xs font-medium"
                style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red)' }}
              >
                <AlertCircle size={15} /> {inviteError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <input
                type="text"
                required
                className="mp-input"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Full name"
              />
              <input
                type="email"
                required
                className="mp-input"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Work email"
              />
              <select
                className="mp-input"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as StaffRoleTemplate)}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    Role: {r}
                  </option>
                ))}
              </select>
              <button type="submit" className="mp-btn-primary">
                Create Invite
              </button>
            </div>

            {/* Live Role Access Preview */}
            <div
              className="rounded-xl p-3.5 text-xs space-y-1.5"
              style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
            >
              <div className="font-bold">
                Access granted to <span style={{ color: 'var(--orange)' }}>{inviteRole}</span>:
              </div>
              <p style={{ color: 'var(--muted)' }}>{ROLE_DESCRIPTIONS[inviteRole].summary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ROLE_DESCRIPTIONS[inviteRole].permissions.map((perm) => (
                  <span
                    key={perm}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)' }}
                  >
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </form>

          {/* Latest Invite Banner */}
          {latestInvite && (
            <div
              className="rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              style={{ backgroundColor: 'var(--green-soft)', border: '1px solid var(--green)' }}
            >
              <div className="text-xs space-y-1" style={{ color: 'var(--green)' }}>
                <div className="flex items-center gap-1.5 font-extrabold text-sm">
                  <CheckCircle2 size={16} /> Invitation Ready for {latestInvite.name}
                </div>
                <div>
                  Email: <strong>{latestInvite.email}</strong> · Role:{' '}
                  <strong>{latestInvite.role}</strong> · One-Time Invite Code:{' '}
                  <code className="rounded px-1.5 py-0.5 font-extrabold" style={{ backgroundColor: 'var(--surface)', color: 'var(--ink)' }}>
                    {latestInvite.inviteCode}
                  </code>
                </div>
                <div className="opacity-90">
                  Sign out and switch to &ldquo;Accept Invitation&rdquo; to test logging in as {latestInvite.name}.
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyInviteDetails(latestInvite)}
                className="mp-btn-secondary flex items-center gap-1.5 text-xs shrink-0"
              >
                <Copy size={14} /> {copied ? 'Copied!' : 'Copy Invite Details'}
              </button>
            </div>
          )}

          {/* Staff List */}
          <div className="mp-card divide-y" style={{ borderColor: 'var(--line)' }}>
            {staff.map((m) => (
              <div key={m.id} className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{m.name}</span>
                    {m.isSeededSuperAdmin && <StatusPill label="Seeded Super Admin" tone="brand" />}
                    <StatusPill
                      label={m.status}
                      tone={m.status === 'Active' ? 'green' : m.status === 'Invited' ? 'amber' : 'red'}
                    />
                    <StatusPill
                      label={m.mfaVerified ? '2-Step Active' : '2-Step Pending'}
                      tone={m.mfaVerified ? 'blue' : 'neutral'}
                    />
                  </div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                    {m.email} · <strong>{m.role}</strong> · {m.lastActive}
                    {m.invitedBy ? ` · Invited by ${m.invitedBy}` : ''}
                  </div>
                  {m.status === 'Invited' && m.inviteCode && (
                    <div className="mt-1.5 flex items-center gap-2 text-xs">
                      <span style={{ color: 'var(--amber)' }} className="font-semibold">
                        Pending Invite Code: <code>{m.inviteCode}</code>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyInviteDetails(m)}
                        className="underline font-semibold cursor-pointer"
                        style={{ color: 'var(--orange)' }}
                      >
                        Copy
                      </button>
                    </div>
                  )}
                </div>

                {!m.isSeededSuperAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Change role for ${m.name}`}
                      value={m.role}
                      onChange={(e) =>
                        updateStaffRole(m.id, e.target.value as StaffRoleTemplate, 'Updated team role permissions.')
                      }
                      className="mp-input w-auto py-1 text-xs"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setStaffModal({ member: m, action: 'reset_mfa' })}
                      className="mp-btn-secondary flex items-center gap-1 text-xs py-1.5 px-2.5"
                    >
                      <KeyRound size={13} /> Reset 2-Step
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffModal({ member: m, action: 'revoke' })}
                      className={`flex items-center gap-1 text-xs py-1.5 px-2.5 ${
                        m.status === 'Revoked' ? 'mp-btn-primary' : 'mp-btn-danger'
                      }`}
                    >
                      {m.status === 'Revoked' ? (
                        <>
                          <ShieldCheck size={13} /> Reinvite
                        </>
                      ) : (
                        <>
                          <UserX size={13} /> Revoke
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Live Activity Log */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="mp-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Buyers', 'Merchants', 'Orders', 'Disputes', 'Finance', 'Catalog & Reviews', 'Marts AI', 'Team'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAuditFilter(cat)}
                  className="rounded-full px-3 py-1 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: auditFilter === cat ? 'var(--action-bg)' : 'var(--paper)',
                    color: auditFilter === cat ? 'var(--action-text)' : 'var(--ink)',
                    border: `1px solid ${auditFilter === cat ? 'transparent' : 'var(--line)'}`,
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button type="button" onClick={exportAuditJson} className="mp-btn-secondary flex items-center gap-1.5 text-xs">
              <Download size={14} /> Export JSON
            </button>
          </div>

          <div className="mp-card divide-y" style={{ borderColor: 'var(--line)' }}>
            {filteredLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <StatusPill label={log.category} tone="brand" />
                    <span className="font-bold">{log.action}</span>
                    <span style={{ color: 'var(--muted)' }}>→</span>
                    <span className="font-semibold">{log.target}</span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                    Reason: {log.reason}
                  </p>
                </div>
                <div className="shrink-0 text-xs sm:text-right" style={{ color: 'var(--muted)' }}>
                  <div className="font-bold" style={{ color: 'var(--ink)' }}>
                    {log.actor} <span className="font-normal">({log.actorRole})</span>
                  </div>
                  <div>{log.timestamp}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Platform Announcements */}
      {tab === 'announcements' && (
        <div className="space-y-4">
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!annTitle.trim() || !annBody.trim()) return;
                sendAnnouncement(annTitle, annBody, annAudience);
                setAnnTitle('');
                setAnnBody('');
              }}
              className="mp-card p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Megaphone size={16} style={{ color: 'var(--orange)' }} /> Send Platform Announcement
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  className="mp-input sm:col-span-2"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                />
                <select
                  className="mp-input"
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as PlatformAnnouncement['audience'])}
                >
                  <option value="All Merchants">All Merchants</option>
                  <option value="All Buyers">All Buyers</option>
                  <option value="All Users">All Users (Buyers + Merchants)</option>
                </select>
              </div>
              <textarea
                required
                className="mp-input min-h-[80px]"
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Write a clear message to deliver to in-app notification feeds..."
              />
              <button type="submit" className="mp-btn-primary text-xs">
                Publish Announcement
              </button>
            </form>
          )}

          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="mp-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{a.title}</span>
                    <StatusPill label={a.audience} tone="brand" />
                  </div>
                  <span className="text-xs" style={{ color: 'var(--muted)' }}>
                    Sent by {a.sentBy} · {a.sentAt}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {a.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {staffModal && (
        <ConfirmActionModal
          open={Boolean(staffModal)}
          title={
            staffModal.action === 'reset_mfa'
              ? `Reset 2-step authenticator for ${staffModal.member.name}?`
              : staffModal.member.status === 'Revoked'
                ? `Reinvite ${staffModal.member.name}?`
                : `Revoke admin access for ${staffModal.member.name}?`
          }
          description={
            staffModal.action === 'reset_mfa'
              ? 'Signs out their admin session and generates a new activation code so they must set up a new 2-step authenticator.'
              : staffModal.member.status === 'Revoked'
                ? 'Generates a new one-time invite code so this admin can re-activate their account.'
                : 'Immediately removes all admin permissions and blocks them from signing in.'
          }
          confirmLabel={
            staffModal.action === 'reset_mfa'
              ? 'Reset 2-Step Auth'
              : staffModal.member.status === 'Revoked'
                ? 'Reinvite Admin'
                : 'Revoke Access'
          }
          destructive={staffModal.action === 'revoke' && staffModal.member.status !== 'Revoked'}
          onClose={() => setStaffModal(null)}
          onConfirm={(reason) =>
            staffModal.action === 'reset_mfa'
              ? resetStaffMfa(staffModal.member.id, reason)
              : toggleStaffRevoke(staffModal.member.id, reason)
          }
        />
      )}
      {liveReady && (
        <section className="mp-card overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: 'var(--line)' }}
          >
            <div>
              <h2 className="text-base font-bold">Live Backend Staff &amp; Audit Log</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Real staff grants and immutable audit entries from /api/v1/admin/staff &amp; /audit
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveTeamAudit()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ border: '1px solid var(--line)' }}
            >
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>
          {liveMsg && (
            <div className="px-5 py-2 text-xs font-semibold" style={{ color: 'var(--orange)' }}>
              {liveMsg}
            </div>
          )}
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {liveStaff.map((m) => (
              <div
                key={m.user_id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-sm">
                    {m.name} ({m.state})
                  </div>
                  <div style={{ color: 'var(--muted)' }}>
                    {m.email_masked} · {m.permissions.join(', ')}
                  </div>
                </div>
                {canWrite && m.state !== 'revoked' && (
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(m)}
                    className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer"
                    style={{ border: '1px solid var(--line)' }}
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
            {liveAudit.slice(0, 15).map((a) => (
              <div key={a.id} className="px-5 py-2.5 text-xs" style={{ color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--ink)' }}>{a.event}</strong> · {a.operator_ref} ·{' '}
                {new Date(a.occurred_at).toLocaleString()}
              </div>
            ))}
          </div>
        </section>
      )}

      {revokeTarget && (
        <ConfirmActionModal
          open={Boolean(revokeTarget)}
          title={`Revoke ${revokeTarget.name}`}
          description="Requires fresh 6-digit MFA (<= 5 min). Revokes staff grant and signs out all active sessions."
          confirmLabel="Revoke Access"
          destructive
          onClose={() => setRevokeTarget(null)}
          onConfirm={(reason) => {
            const target = revokeTarget;
            setLiveMsg('');
            void (async () => {
              try {
                await adminStaffApi.revoke(target.user_id, reason);
                setLiveMsg(`Revoked ${target.name}.`);
                await loadLiveTeamAudit();
              } catch (err) {
                setLiveMsg(err instanceof Error ? err.message : 'Revoke failed');
              }
            })();
          }}
        />
      )}
    </div>
  );
}
