import React, { useState } from 'react';
import { generateRecoveryCode, hasRecoveryCode } from '../utils/auth';

export default function PasswordRecoverySettings() {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(hasRecoveryCode());
  const generate = async () => {
    setError(''); setBusy(true);
    try { setCode(await generateRecoveryCode(password)); setPassword(''); setEnabled(true); }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to generate a recovery code.'); }
    finally { setBusy(false); }
  };
  return <div className="rounded-xl border border-outline-variant bg-surface-container-low p-md space-y-3">
    <h4 className="text-sm font-bold text-on-surface">Password recovery</h4>
    <p className="text-xs text-secondary">{enabled ? 'Recovery is configured. Generating a new code replaces your previous code.' : 'Generate a recovery code to reset a forgotten password without losing your invoices.'} Save the code somewhere outside this browser.</p>
    <label className="block text-xs font-semibold text-secondary">Current password
      <input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border border-outline-variant p-3" />
    </label>
    <button type="button" disabled={busy || !password} onClick={generate} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? 'Generating…' : 'Generate Recovery Code'}</button>
    {error && <p role="alert" className="text-xs text-error">{error}</p>}
    {code && <div role="status" className="space-y-2 rounded-lg border border-outline-variant bg-surface p-3">
      <p className="text-xs font-semibold">Save this code now. It is shown only here and can be used once.</p>
      <code className="block break-all select-all text-sm font-mono text-primary">{code}</code>
    </div>}
  </div>;
}
