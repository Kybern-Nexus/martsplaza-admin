import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { supportAccessApi, type SupportAccessStatus } from '../api/client';

export function BackendMfaBanner() {
  const [access, setAccess] = useState<SupportAccessStatus | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setAccess(await supportAccessApi.status());
    } catch {
      setAccess(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!access || access.mfa_verified) return null;

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(code.trim())) return;
    setBusy(true);
    setError('');
    try {
      await supportAccessApi.verifyMfa(code.trim());
      setCode('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid authenticator code');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleVerify(e)}
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
      style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}
    >
      <div className="flex items-center gap-2">
        <ShieldCheck size={16} style={{ color: 'var(--orange)' }} />
        <span>
          <strong>Backend MFA required</strong> ({access.staff_name}) — enter your 6-digit
          authenticator code to unlock live admin actions.
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          pattern="[0-9]{6}"
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-24 rounded-xl px-2.5 py-1.5 text-xs font-mono"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)' }}
        />
        <button
          type="submit"
          disabled={busy || !/^[0-9]{6}$/.test(code.trim())}
          className="rounded-xl px-3 py-1.5 font-semibold text-white cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: 'var(--orange)' }}
        >
          {busy ? 'Verifying…' : 'Verify MFA'}
        </button>
        {error && <span className="text-rose-600 font-semibold">{error}</span>}
      </div>
    </form>
  );
}
