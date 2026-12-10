import React, { useState } from 'react';
import { downloadWorkspace, emptyWorkspace, normalizeWorkspace, readBrowserWorkspace, type WorkspaceData } from './workspaceData';
import { hasAdminCredentials, verifyAdminPassword } from '../utils/auth';
import { isTotpEnabled, verifyTotpCode } from '../utils/totp';

export default function WorkspaceMigration({ onCreate, onSignOut }: { onCreate: (data: WorkspaceData) => Promise<void>; onSignOut: () => void }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  let localData: WorkspaceData | null = null;
  try { localData = readBrowserWorkspace(); } catch { /* Keep the original browser records intact; allow file restore. */ }
  const count = localData ? localData.clients.length + localData.invoices.length + localData.quotations.length + localData.products.length : 0;
  const create = async (data: WorkspaceData, verifyLocal = false) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      if (verifyLocal && hasAdminCredentials() && !(await verifyAdminPassword(password))) throw new Error('Enter the password for your previous local administrator account.');
      if (verifyLocal && isTotpEnabled() && !(await verifyTotpCode(code))) throw new Error('Enter your local authenticator code.');
      await onCreate(data);
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to create the cloud workspace.'); }
    finally { setBusy(false); }
  };
  return <main className="auth-screen min-h-screen flex items-center justify-center p-5"><section className="auth-card w-full max-w-lg rounded-2xl border border-outline-variant bg-surface p-8 space-y-5">
    <h1 className="text-xl font-bold">Move your workspace to the cloud</h1>
    <p className="text-sm text-secondary">Your account is signed in. Choose how to initialize its workspace. Existing browser data stays in this browser.</p>
    {count > 0 && <div className="space-y-3 rounded-xl border border-outline-variant p-4">
      <p className="text-xs text-secondary">Found {localData!.clients.length} clients, {localData!.invoices.length} invoices, {localData!.quotations.length} quotations and {localData!.products.length} products in this browser.</p>
      {hasAdminCredentials() && <label className="block text-xs font-semibold">Previous local password<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" className="mt-2 w-full rounded-lg border border-outline-variant p-3" /></label>}
      {isTotpEnabled() && <label className="block text-xs font-semibold">Local authenticator code<input inputMode="numeric" value={code} onChange={event => setCode(event.target.value)} className="mt-2 w-full rounded-lg border border-outline-variant p-3" /></label>}
      <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => { void create(localData!, true); }} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">Import This Browser’s Data</button><button onClick={() => downloadWorkspace(localData!)} className="rounded-lg border border-outline-variant px-4 py-2 text-xs">Download Local Backup</button></div>
    </div>}
    <label className="block text-xs font-semibold">Or import an exported JSON backup<input type="file" accept=".json,application/json" disabled={busy} className="mt-2 block w-full text-xs" onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
      try { const data = normalizeWorkspace(JSON.parse(await file.text())); await create(data); }
      catch (error) { setError(error instanceof Error ? error.message : 'Invalid backup.'); }
    }} /></label>
    {error && <p role="alert" className="text-xs text-error">{error}</p>}
    <button disabled={busy} onClick={() => { void create(emptyWorkspace()); }} className="rounded-lg border border-outline-variant px-4 py-2 text-xs font-semibold">{busy ? 'Saving…' : 'Start with an Empty Workspace'}</button>
    <button disabled={busy} onClick={onSignOut} className="block text-xs font-semibold text-primary">Sign Out</button>
  </section></main>;
}
