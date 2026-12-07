import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { supportAccessApi, type SupportAccessStatus } from '../api/client';

export function BackendMfaBanner() {
  const [access, setAccess] = useState<SupportAccessStatus | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [enrollData, setEnrollData] = useState<{
    secret: string;
    authenticator_uri: string;
  } | null>(null);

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
      setEnrollData(null);
      await load();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid authenticator code');
    } finally {
      setBusy(false);
    }
  }

  async function handleEnroll() {
    setBusy(true);
    setError('');
    try {
      const res = await supportAccessApi.enrollMfa();
      setEnrollData({ secret: res.secret, authenticator_uri: res.authenticator_uri });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start MFA enrollment');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="mb-5 rounded-2xl px-4 py-3 text-xs space-y-2.5"
      style={{ backgroundColor: 'var(--peach)', border: '1px solid var(--line)' }}
    >
      <form
        onSubmit={(e) => void handleVerify(e)}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} style={{ color: 'var(--orange)' }} />
          <span>
            <strong>Backend MFA required</strong> ({access.staff_name}) — enter your 6-digit
            authenticator code to unlock live admin actions.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEnroll()}
            className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)' }}
          >
            Set up Authenticator
          </button>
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
      {enrollData && (
        <div
          className="rounded-xl p-3 space-y-2"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)' }}
        >
          <div className="font-bold">
            Scan this QR code with Google Authenticator / 1Password / Authy:
          </div>
          <div className="inline-block rounded-lg bg-white p-2">
            <QRCodeSVG value={enrollData.authenticator_uri} size={148} />
          </div>
          <div className="font-mono select-all break-all">{enrollData.secret}</div>
          <div>
            <a
              href={enrollData.authenticator_uri}
              className="font-semibold underline"
              style={{ color: 'var(--orange)' }}
            >
              Open in Authenticator App
            </a>{' '}
            · Then enter the 6-digit code above and click Verify MFA.
          </div>
        </div>
      )}
    </div>
  );
}
