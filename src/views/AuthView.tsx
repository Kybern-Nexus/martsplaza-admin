import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  TicketCheck,
} from 'lucide-react';
import { authApi, supportAccessApi } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { useAdmin } from '../context/AdminContext';
import type { StaffMember } from '../types/admin';
import { ROLE_DESCRIPTIONS } from '../utils/format';

export function AuthView() {
  const {
    theme,
    toggleTheme,
    staff,
    signInWithCredentials,
    completeMfaSignIn,
    verifyInvite,
    completeInviteActivation,
  } = useAdmin();

  const [mode, setMode] = useState<'signin' | 'invite'>('signin');
  const [error, setError] = useState('');

  // Sign-In state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pendingMfaMember, setPendingMfaMember] = useState<StaffMember | null>(null);
  const [backendMode, setBackendMode] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  // Accept Invite state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [verifiedInvite, setVerifiedInvite] = useState<StaffMember | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupCode, setSetupCode] = useState('');

  const handleSignInStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = signInWithCredentials(email, password);
    if (res.ok && res.member) {
      setBackendMode(false);
      setPendingMfaMember(res.member);
      setTotpCode('');
      return;
    }
    try {
      await authApi.login(email, password);
      const access = await supportAccessApi.status();
      setBackendMode(true);
      const liveMember: StaffMember = {
        ...(staff[0] as StaffMember),
        name: access.staff_name || email,
        email,
        role: access.permissions.includes('staff.manage')
          ? 'Super Admin'
          : access.permissions.includes('finance.operate')
            ? 'Finance Specialist'
            : 'Operations Lead',
      };
      setPendingMfaMember(liveMember);
      setTotpCode('');
      if (access.mfa_verified) {
        completeMfaSignIn(staff[0].id, '000000');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : res.error ?? 'Unable to sign in.');
    }
  };

  const handleSignInMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingMfaMember) return;
    setError('');
    if (backendMode) {
      try {
        await supportAccessApi.verifyMfa(totpCode);
        completeMfaSignIn(staff[0].id, '000000');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Verification failed.');
      }
      return;
    }
    const res = completeMfaSignIn(pendingMfaMember.id, totpCode);
    if (!res.ok) {
      setError(res.error ?? 'Verification failed.');
    }
  };

  const handleVerifyInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = verifyInvite(inviteEmail, inviteCode);
    if (!res.ok || !res.member) {
      setError(res.error ?? 'Invalid invitation.');
      return;
    }
    setVerifiedInvite(res.member);
    setNewPassword('');
    setConfirmPassword('');
    setSetupCode('');
  };

  const handleActivateInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedInvite) return;
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = completeInviteActivation(verifiedInvite.id, newPassword, setupCode);
    if (!res.ok) {
      setError(res.error ?? 'Could not activate account.');
    }
  };

  const invitedStaff = staff.filter((s) => s.status === 'Invited');
  const activeStaff = staff.filter((s) => s.status === 'Active');

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
    >
      {/* Top Dark Brand Bar */}
      <header
        className="border-b"
        style={{ backgroundColor: '#1a1a1a', borderColor: '#2c2c2c', color: '#ffffff' }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="/martsplaza-logo.svg" alt="MartsPlaza" className="h-9 w-auto" style={{ minWidth: 132 }} />
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: '#313c24', color: '#e1e28e' }}
            >
              Admin Access
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#3a3a3a] bg-[#25261f] text-white cursor-pointer"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center p-4 sm:p-8">
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Auth Card */}
          <div className="mp-card p-6 sm:p-8 lg:col-span-7 space-y-6">
            <div>
              <p className="mp-eyebrow">Invite-Only Control Room</p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
                {mode === 'signin'
                  ? pendingMfaMember
                    ? '2-Step Verification'
                    : 'Sign in to MartsPlaza Admin'
                  : verifiedInvite
                    ? 'Activate Your Admin Account'
                    : 'Accept Super Admin Invitation'}
              </h1>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--muted)' }}>
                Public sign-up is disabled. Only the seeded Super Admin and admins explicitly invited by a Super Admin can access this dashboard.
              </p>
            </div>

            {/* Mode Tabs */}
            {!pendingMfaMember && !verifiedInvite && (
              <div
                className="grid grid-cols-2 gap-1.5 rounded-xl p-1"
                style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                  className="rounded-lg py-2 text-sm font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === 'signin' ? 'var(--surface)' : 'transparent',
                    color: mode === 'signin' ? 'var(--orange)' : 'var(--muted)',
                    boxShadow: mode === 'signin' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  Admin Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('invite');
                    setError('');
                  }}
                  className="rounded-lg py-2 text-sm font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === 'invite' ? 'var(--surface)' : 'transparent',
                    color: mode === 'invite' ? 'var(--orange)' : 'var(--muted)',
                    boxShadow: mode === 'invite' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  Accept Invitation
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl p-3.5 text-xs font-medium"
                style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red)' }}
              >
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* SIGN IN STEP 1 */}
            {mode === 'signin' && !pendingMfaMember && (
              <form onSubmit={handleSignInStep1} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide">Work Email</label>
                  <div className="relative mt-1.5">
                    <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="godson@martsplaza.com"
                      className="mp-input pl-9"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide">Password</label>
                  <div className="relative mt-1.5">
                    <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your admin password"
                      className="mp-input pl-9"
                    />
                  </div>
                </div>
                <button type="submit" className="mp-btn-primary w-full py-2.5">
                  Continue to 2-Step Verification
                </button>
              </form>
            )}

            {/* SIGN IN STEP 2 (MFA) */}
            {mode === 'signin' && pendingMfaMember && (
              <form onSubmit={handleSignInMfa} className="space-y-4">
                <div
                  className="rounded-xl p-4 flex items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
                >
                  <div>
                    <div className="text-sm font-bold">{pendingMfaMember.name}</div>
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>
                      {pendingMfaMember.email}
                    </div>
                  </div>
                  <StatusPill label={pendingMfaMember.role} tone="brand" />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide">
                    6-Digit Authenticator Code
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="mp-input pl-9 tracking-[0.25em] font-bold"
                    />
                  </div>
                  <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
                    Local preview tip: enter any 6 digits (e.g., <strong>123456</strong>) to verify your session.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingMfaMember(null);
                      setError('');
                    }}
                    className="mp-btn-secondary flex items-center gap-1.5"
                  >
                    <ArrowLeft size={15} /> Back
                  </button>
                  <button type="submit" className="mp-btn-primary flex-1">
                    Verify & Open Dashboard
                  </button>
                </div>
              </form>
            )}

            {/* ACCEPT INVITATION STEP 1 */}
            {mode === 'invite' && !verifiedInvite && (
              <form onSubmit={handleVerifyInvite} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide">Invited Email</label>
                  <div className="relative mt-1.5">
                    <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="name@martsplaza.com"
                      className="mp-input pl-9"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide">
                    One-Time Invite Code
                  </label>
                  <div className="relative mt-1.5">
                    <TicketCheck size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="MP-INV-4410"
                      className="mp-input pl-9 font-bold tracking-wider uppercase"
                    />
                  </div>
                </div>
                <button type="submit" className="mp-btn-primary w-full py-2.5">
                  Verify Invitation
                </button>
              </form>
            )}

            {/* ACCEPT INVITATION STEP 2: SET PASSWORD + 2-STEP SETUP */}
            {mode === 'invite' && verifiedInvite && (
              <form onSubmit={handleActivateInvite} className="space-y-4">
                <div
                  className="rounded-xl p-4 space-y-2"
                  style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold" style={{ color: 'var(--orange)' }}>
                      Welcome, {verifiedInvite.name}!
                    </span>
                    <StatusPill label={`Assigned Role: ${verifiedInvite.role}`} tone="brand" />
                  </div>
                  <p className="text-xs" style={{ color: 'var(--ink)' }}>
                    Invited by <strong>{verifiedInvite.invitedBy ?? 'Super Admin'}</strong>.{' '}
                    {ROLE_DESCRIPTIONS[verifiedInvite.role].summary}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {ROLE_DESCRIPTIONS[verifiedInvite.role].permissions.map((p) => (
                      <span
                        key={p}
                        className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)' }}
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide">
                      Create Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="mp-input mt-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mp-input mt-1.5"
                    />
                  </div>
                </div>

                <div
                  className="rounded-xl p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <ShieldCheck size={15} style={{ color: 'var(--green)' }} />
                    Set Up 2-Step Authenticator
                  </div>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    Authenticator setup key:{' '}
                    <code className="rounded px-1.5 py-0.5 font-bold" style={{ backgroundColor: 'var(--surface)', color: 'var(--ink)' }}>
                      MPZA-NEW-{verifiedInvite.inviteCode?.slice(-4) ?? '8821'}
                    </code>
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit code to finish (e.g. 123456)"
                    className="mp-input font-bold tracking-widest"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVerifiedInvite(null);
                      setError('');
                    }}
                    className="mp-btn-secondary flex items-center gap-1.5"
                  >
                    <ArrowLeft size={15} /> Back
                  </button>
                  <button type="submit" className="mp-btn-primary flex-1">
                    Activate Account & Enter Dashboard
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right: How Invite-Only Auth Works + Quick Test Accounts */}
          <div className="space-y-4 lg:col-span-5">
            <div className="mp-featured-card p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--lime)' }}>
                <ShieldCheck size={16} /> How Admin Access Works
              </div>
              <ol className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--featured-muted)' }}>
                <li>
                  <strong className="text-white">1. Seeded Super Admin:</strong> The first Super Admin account is seeded directly into the system.
                </li>
                <li>
                  <strong className="text-white">2. Invite & Assign Role:</strong> The Super Admin invites other team members from <em>Team &amp; Permissions</em> and assigns their role.
                </li>
                <li>
                  <strong className="text-white">3. Role Controls Access:</strong> Each invited admin sets their password + 2-step authenticator and only sees the pages allowed for their role.
                </li>
              </ol>
            </div>

            {/* Quick Local Test Accounts */}
            <div className="mp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Seeded &amp; Active Test Accounts</h2>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  Click to autofill
                </span>
              </div>
              <div className="space-y-2">
                {activeStaff.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setPendingMfaMember(null);
                      setVerifiedInvite(null);
                      setEmail(member.email);
                      setPassword(member.password ?? '');
                      setError('');
                    }}
                    className="w-full rounded-xl p-2.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--paper)', border: '1px solid var(--line)' }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span className="truncate">{member.name}</span>
                        {member.isSeededSuperAdmin && (
                          <CheckCircle2 size={13} style={{ color: 'var(--orange)' }} />
                        )}
                      </div>
                      <div className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                        {member.email} · {member.password}
                      </div>
                    </div>
                    <StatusPill
                      label={member.role}
                      tone={member.role === 'Super Admin' ? 'brand' : 'neutral'}
                    />
                  </button>
                ))}
              </div>

              {invitedStaff.length > 0 && (
                <div className="border-t pt-3 space-y-2" style={{ borderColor: 'var(--line)' }}>
                  <div className="text-xs font-extrabold">Pending Invitations (Test Activation)</div>
                  {invitedStaff.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setMode('invite');
                        setPendingMfaMember(null);
                        setVerifiedInvite(null);
                        setInviteEmail(inv.email);
                        setInviteCode(inv.inviteCode ?? '');
                        setError('');
                      }}
                      className="w-full rounded-xl p-2.5 text-left cursor-pointer flex items-center justify-between gap-2"
                      style={{ backgroundColor: 'var(--amber-soft)', border: '1px solid var(--line)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold">{inv.name} ({inv.role})</div>
                        <div className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                          {inv.email} · Code: <strong>{inv.inviteCode}</strong>
                        </div>
                      </div>
                      <StatusPill label="Accept Invite" tone="amber" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
