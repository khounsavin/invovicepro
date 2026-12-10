import React, { useEffect, useState, lazy } from 'react';
import type { Session } from '@supabase/supabase-js';
const App = lazy(() => import('../App'));
import CloudAuth from './CloudAuth';
import WorkspaceMigration from './WorkspaceMigration';
import { cloudConfigured, cloudConfigurationError, supabase } from './client';
import { activateWorkspace, fetchWorkspace, saveCloudWorkspace } from './storage';
import { WorkspaceSync, type SyncState } from './WorkspaceSync';
import { downloadWorkspace, normalizeWorkspace, type WorkspaceData } from './workspaceData';

type Row = { data: WorkspaceData; revision: number };
export default function ApplicationRoot() {
  if (!cloudConfigured) {
    if (import.meta.env.DEV && !cloudConfigurationError) return <App />;
    return <main className="auth-screen min-h-screen flex items-center justify-center p-5"><section className="auth-card max-w-md rounded-2xl border border-outline-variant bg-surface p-8 space-y-3"><h1 className="text-xl font-bold">Cloud workspace not connected</h1><p className="text-sm text-secondary">The administrator needs to finish connecting cloud sign-in and storage before this site can be used. Your existing browser records have not been changed.</p></section></main>;
  }
  return <CloudWorkspace />;
}

function CloudWorkspace() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [factorId, setFactorId] = useState<string | undefined>();
  const [recovering, setRecovering] = useState(location.pathname === '/reset-password' || new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [sync, setSync] = useState<WorkspaceSync | null>(null);
  const [syncState, setSyncState] = useState<SyncState>({ status: 'saved', message: '', conflict: false });
  const [workspaceKey, setWorkspaceKey] = useState(0);
  const [remoteUpdate, setRemoteUpdate] = useState(false);
  const [pendingConflict, setPendingConflict] = useState<{ pending: WorkspaceData; latest: Row } | null>(null);
  const pendingKey = session ? `invoice_pro_cloud_pending_${session.user.id}` : '';
  const refreshAuth = async () => {
    try {
      const { data: { session }, error } = await supabase!.auth.getSession();
      if (error) throw error;
      let factor: string | undefined;
      if (session) {
        const { data: { user }, error: userError } = await supabase!.auth.getUser();
        if (userError || !user) throw new Error('Please sign in again.');
        const verifiedFactors = user.factors?.filter(factor => factor.status === 'verified') || [];
        const { data, error } = await supabase!.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error) throw error;
        if ((data.nextLevel === 'aal2' || verifiedFactors.length > 0) && data.currentLevel !== 'aal2') {
          const { data, error } = await supabase!.auth.mfa.listFactors(); if (error) throw error;
          factor = data.totp.find(factor => factor.status === 'verified')?.id;
          if (!factor) throw new Error('Unable to verify this account’s authenticator. Please sign in again.');
        }
      }
      setFactorId(factor); setSession(session); setError('');
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to load your account.'); }
    finally { setAuthReady(true); }
  };
  useEffect(() => {
    void refreshAuth();
    const { data: { subscription } } = supabase!.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      // Auth API calls run outside the auth event callback to avoid lock contention.
      setTimeout(() => { void refreshAuth(); }, 0);
    });
    return () => subscription.unsubscribe();
  }, []);
  const install = (row: Row) => {
    const next = new WorkspaceSync(row.data, row.revision, saveCloudWorkspace);
    activateWorkspace(next); setSync(next); setWorkspaceKey(key => key + 1); setLoaded(true); setError(''); setRemoteUpdate(false);
    return next;
  };
  useEffect(() => {
    let cancelled = false;
    setLoaded(false); setSync(null); setPendingConflict(null); activateWorkspace(null);
    if (!session || factorId || recovering) return;
    void fetchWorkspace().then(row => {
      if (cancelled) return;
      const rawPending = localStorage.getItem(pendingKey);
      const pending = rawPending ? JSON.parse(rawPending) : null;
      if (row && pending) {
        const pendingData = normalizeWorkspace(pending.data);
        if (pending.revision !== row.revision) {
          setPendingConflict({ pending: pendingData, latest: row }); setLoaded(true); return;
        }
        const next = install(row);
        for (const key of Object.keys(pendingData) as (keyof WorkspaceData)[]) next.update(key, pendingData[key] as never);
      } else if (row) install(row);
      else if (pending) throw new Error('Pending changes were found but the cloud workspace is missing. Keep this browser open and contact the administrator.');
      else setLoaded(true);
    }).catch(error => { if (!cancelled) { setError(error instanceof Error ? error.message : 'Unable to load the cloud workspace.'); setLoaded(true); } });
    return () => { cancelled = true; activateWorkspace(null); };
  }, [session?.user.id, factorId, recovering]);
  useEffect(() => {
    if (!sync) return;
    const update = () => {
      setSyncState(sync.getState());
      try {
        if (sync.dirty) localStorage.setItem(pendingKey, JSON.stringify({ revision: sync.revision, data: sync.snapshot() }));
        else localStorage.removeItem(pendingKey);
      } catch { setError('This browser could not keep a pending backup. Download a backup before closing it.'); }
    };
    update(); const unsubscribe = sync.subscribe(update);
    const beforeUnload = (event: BeforeUnloadEvent) => { if (sync.dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    let polling = false; let cancelled = false;
    const canRefresh = () => !/^\/(settings|invoices\/|quotations\/)/.test(location.pathname)
      && !document.querySelector('.workspace-shell form')
      && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '');
    const checkRemote = async () => {
      if (polling || sync.dirty || document.hidden || sync.getState().status === 'error') return;
      polling = true;
      try {
        const row = await fetchWorkspace();
        if (!cancelled && row && row.revision !== sync.revision && !sync.dirty) {
          if (canRefresh()) install(row);
          else setRemoteUpdate(true);
        }
      } catch { /* Save errors are reported separately; retain the loaded workspace. */ }
      finally { polling = false; }
    };
    const onReturn = () => { if (!document.hidden) void checkRemote(); };
    const onNavigate = () => { setTimeout(() => { if (!cancelled) void checkRemote(); }, 0); };
    const timer = setInterval(() => { void checkRemote(); }, 3000);
    window.addEventListener('focus', onReturn);
    window.addEventListener('popstate', onNavigate);
    window.addEventListener('invoice-pro:navigation', onNavigate);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      cancelled = true; unsubscribe(); clearInterval(timer); sync.dispose();
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('popstate', onNavigate);
      window.removeEventListener('invoice-pro:navigation', onNavigate);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [sync, pendingKey]);
  const signOut = async () => {
    try { await sync?.flush(); const { error } = await supabase!.auth.signOut(); if (error) throw error; }
    catch (error) { setError(error instanceof Error ? error.message : 'Save pending changes before signing out.'); }
  };
  if (!authReady) return <Loading />;
  if (!session) return <><CloudAuth onVerified={() => { void refreshAuth(); }} onReset={async () => {}} />{error && <Notice message={error} onRetry={() => { void refreshAuth(); }} />}</>;
  if (factorId) return <CloudAuth factorId={factorId} onVerified={() => { void refreshAuth(); }} onReset={async () => {}} />;
  if (recovering) return <CloudAuth recovering onVerified={() => { void refreshAuth(); }} onReset={async () => {
    const { error } = await supabase!.auth.signOut(); if (error) throw error;
    history.replaceState(null, '', '/dashboard'); setRecovering(false);
  }} />;
  if (pendingConflict) return <main className="auth-screen min-h-screen flex items-center justify-center p-5"><section className="auth-card max-w-lg rounded-2xl bg-surface p-8 space-y-4"><h1 className="text-xl font-bold">Recover pending changes</h1><p className="text-sm text-secondary">This browser has unsaved changes, and another browser has updated the cloud workspace. Download the pending version before choosing the latest cloud data.</p><button onClick={() => downloadWorkspace(pendingConflict.pending)} className="rounded-lg bg-primary px-4 py-2 text-white text-xs">Download Pending Backup</button><button onClick={() => { localStorage.removeItem(pendingKey); install(pendingConflict.latest); setPendingConflict(null); }} className="block rounded-lg border border-outline-variant px-4 py-2 text-xs">Discard Pending Changes and Load Cloud Data</button></section></main>;
  if (!loaded) return <Loading />;
  if (error && !sync) return <main className="auth-screen min-h-screen flex items-center justify-center p-5"><section className="auth-card max-w-lg rounded-2xl bg-surface p-8 space-y-4"><h1 className="text-xl font-bold">Unable to open the cloud workspace</h1><p role="alert" className="text-sm text-error">{error}</p><button onClick={() => location.reload()} className="rounded-lg bg-primary px-4 py-2 text-white text-xs">Retry</button><button onClick={() => { void signOut(); }} className="ml-3 text-xs text-primary">Sign Out</button></section></main>;
  if (!sync) return <WorkspaceMigration onSignOut={() => { void signOut(); }} onCreate={async data => {
    const owner = session.user.id;
    const revision = await saveCloudWorkspace(data, 0);
    const { data: { session: currentSession } } = await supabase!.auth.getSession();
    if (currentSession?.user.id === owner) install({ data, revision });
  }} />;
  return <>
    <div key={workspaceKey}><App cloud loginEmail={session.user.email} onCloudSignOut={() => { void signOut(); }} /></div>
    {syncState.status !== 'saved' && <div role={syncState.status === 'error' ? 'alert' : 'status'} className="cloud-sync-notice fixed bottom-4 right-4 z-[80] rounded-xl border border-outline-variant bg-surface p-4 shadow-lg text-xs">
      <p className={syncState.status === 'error' ? 'text-error' : 'text-secondary'}>{syncState.status === 'saving' ? 'Saving to cloud…' : syncState.message}</p>
      {syncState.status === 'error' && <div className="mt-3 flex flex-wrap gap-3"><button onClick={() => downloadWorkspace(sync.snapshot())} className="text-primary font-semibold">Download Pending Backup</button>{!syncState.conflict && <button onClick={() => { void sync.retry().catch(() => {}); }} className="text-primary font-semibold">Retry Save</button>}<button onClick={() => location.reload()} className="text-primary font-semibold">Reload</button></div>}
    </div>}
    {remoteUpdate && syncState.status === 'saved' && <div role="status" className="cloud-sync-notice fixed bottom-4 right-4 z-[80] rounded-xl border border-outline-variant bg-surface p-4 shadow-lg text-xs">
      <p className="font-semibold text-on-surface">Newer cloud data is available.</p>
      <p className="mt-1 text-secondary">Save any current edits before loading the latest version.</p>
      <button className="mt-3 font-semibold text-primary" onClick={async () => {
        if (sync.dirty) return;
        try { const row = await fetchWorkspace(); if (row && !sync.dirty) install(row); }
        catch (error) { setError(error instanceof Error ? error.message : 'Unable to refresh cloud data.'); }
      }}>Load Latest Data</button>
    </div>}
    {error && <Notice message={error} onRetry={() => setError('')} />}
  </>;
}
function Loading() { return <main className="auth-screen min-h-screen flex items-center justify-center"><p role="status" className="text-sm text-secondary">Connecting to your workspace…</p></main>; }
function Notice({ message, onRetry }: { message: string; onRetry: () => void }) { return <div role="alert" className="cloud-sync-notice fixed bottom-4 right-4 z-[90] rounded-xl border border-outline-variant bg-surface p-4 text-xs text-error">{message}<button className="block mt-2 text-primary" onClick={onRetry}>Dismiss / Retry</button></div>; }
