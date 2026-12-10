import React, { useEffect, useState } from 'react';
import { supabase } from './client';

export default function CloudSecuritySettings({ onMfaChange }: { onMfaChange?: (enabled: boolean) => void }) {
  const [email, setEmail] = useState('');
  const [factor, setFactor] = useState('');
  const [pending, setPending] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    const { data, error } = await supabase!.auth.mfa.listFactors();
    if (error) throw error;
    const verified = data.totp.find(factor => factor.status === 'verified')?.id || '';
    setFactor(verified); onMfaChange?.(Boolean(verified));
    const { data: { user } } = await supabase!.auth.getUser(); setEmail(user?.email || '');
  };
  useEffect(() => { void refresh().catch(error => setError(error.message)); }, []);
  const action = async (work: () => Promise<void>) => {
    if (busy) return; setBusy(true); setError(''); setMessage('');
    try { await work(); } catch (error) { setError(error instanceof Error ? error.message : 'Unable to update security settings.'); }
    finally { setBusy(false); }
  };
  const start = () => action(async () => {
    const { data: existing, error: listError } = await supabase!.auth.mfa.listFactors();
    if (listError) throw listError;
    for (const factor of existing.all.filter(factor => factor.status === 'unverified')) {
      const { error } = await supabase!.auth.mfa.unenroll({ factorId: factor.id }); if (error) throw error;
    }
    const { data, error } = await supabase!.auth.mfa.enroll({ factorType: 'totp', issuer: 'CAD SOLUTION', friendlyName: `CAD SOLUTION ${Date.now()}` });
    if (error) throw error;
    setPending({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret }); setCode('');
  });
  const verify = () => action(async () => {
    const id = pending?.id || factor;
    const { error } = await supabase!.auth.mfa.challengeAndVerify({ factorId: id, code });
    if (error) throw error;
    if (!pending) { const { error } = await supabase!.auth.mfa.unenroll({ factorId: id }); if (error) throw error; }
    setPending(null); setCode(''); await refresh(); setMessage('Authenticator settings updated for your account.');
  });
  const field = 'mt-2 w-full rounded-lg border border-outline-variant p-3 text-sm';
  return <div className="space-y-lg">
    <p className="text-sm text-secondary">Signed in as <strong>{email}</strong>. Your sign-in and authenticator settings apply in every browser.</p>
    <div className="space-y-3 rounded-xl border border-outline-variant p-4">
      <h4 className="text-sm font-bold">Change Password</h4>
      <label className="block text-xs font-semibold">New password<input type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className={field} /></label>
      <label className="block text-xs font-semibold">Confirm password<input type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} className={field} /></label>
      <button disabled={busy} onClick={() => { void action(async () => {
        if (password.length < 8) throw new Error('Use at least 8 characters.');
        if (password !== confirm) throw new Error('Passwords do not match.');
        const { error } = await supabase!.auth.updateUser({ password }); if (error) throw error;
        setPassword(''); setConfirm(''); setMessage('Password updated.');
      }); }} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">Update Password</button>
    </div>
    <div className="space-y-3 rounded-xl border border-outline-variant p-4">
      <h4 className="text-sm font-bold">Authenticator {factor ? 'Enabled' : 'Not Enabled'}</h4>
      <p className="text-xs text-secondary">Password recovery uses your account email. Local recovery codes and local authenticator enrollment do not transfer to your cloud account.</p>
      {!factor && !pending && <button disabled={busy} onClick={() => { void start(); }} className="rounded-lg border border-outline-variant px-4 py-2 text-xs text-primary">Set Up Authenticator</button>}
      {pending && <><img src={pending.qr.startsWith('data:') ? pending.qr : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pending.qr)}`} width={200} height={200} alt="Scan with your authenticator" /><code className="block break-all text-xs">{pending.secret}</code></>}
      {(pending || factor) && <><label className="block text-xs font-semibold">Authenticator code<input inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} className={field} /></label><button disabled={busy} onClick={() => { void verify(); }} className="rounded-lg border border-outline-variant px-4 py-2 text-xs text-primary">{pending ? 'Verify and Enable' : 'Verify and Disable'}</button></>}
    </div>
    {error && <p role="alert" className="text-xs text-error">{error}</p>}{message && <p role="status" className="text-xs text-on-tertiary-container">{message}</p>}
  </div>;
}
