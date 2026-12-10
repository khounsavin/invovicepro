import React, { useState } from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import {
  generateRecoveryCode, hasRecoveryCode, resetForgottenPassword,
  setAdminPassword, startAuthenticatedSession, verifyAdminLogin
} from '../utils/auth';
import { isTotpEnabled, verifyTotpCode } from '../utils/totp';

export default function AuthView({ isSetup, onAuthenticated }: { isSetup: boolean; onAuthenticated: () => void }) {
  const [mode, setMode] = useState<'login' | 'recovery' | 'save-code'>('login');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [savedCode, setSavedCode] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [awaitingTotp, setAwaitingTotp] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const recovering = mode === 'recovery';
  const fieldClass = 'mt-2 w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface';
  const switchMode = (next: 'login' | 'recovery') => {
    setMode(next); setPassword(''); setConfirmPassword(''); setRecoveryCode('');
    setTotpCode(''); setAwaitingTotp(false); setError(''); setMessage('');
  };
  const signIn = () => { startAuthenticatedSession(); onAuthenticated(); };
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(''); setMessage(''); setSubmitting(true);
    try {
      if (recovering) {
        if (password.length < 8) { setError('Use at least 8 characters.'); return; }
        if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
        if (!(await resetForgottenPassword(username, recoveryCode, password, totpCode))) {
          setError('Check your username, recovery code and authenticator code, then try again.'); return;
        }
        switchMode('login');
        setMessage('Password reset. Sign in with your new password, then generate a new recovery code in Settings → Security.');
        return;
      }
      if (awaitingTotp) {
        if (!(await verifyTotpCode(totpCode))) { setError('Invalid or expired authenticator code.'); return; }
        signIn(); return;
      }
      if (isSetup) {
        if (!username.trim()) { setError('Enter a username.'); return; }
        if (password.length < 8) { setError('Use at least 8 characters.'); return; }
        if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
        await setAdminPassword(password, username);
        setRecoveryCode(await generateRecoveryCode(password));
        setPassword(''); setConfirmPassword(''); setMode('save-code');
        return;
      }
      if (!(await verifyAdminLogin(username, password))) { setError('Incorrect username or administrator password.'); return; }
      setPassword('');
      if (isTotpEnabled()) { setAwaitingTotp(true); return; }
      signIn();
    } catch {
      setError('Unable to complete this request. Please try again.');
    } finally { setSubmitting(false); }
  };

  return <main className="auth-screen min-h-screen flex items-center justify-center px-5 py-10 bg-surface">
    <form onSubmit={handleSubmit} className="auth-card rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-xl p-8 space-y-6" style={{ width: 'min(100%, 440px)' }}>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center"><Building2 className="w-6 h-6" /></div>
        <div><h1 className="font-display text-xl font-bold text-on-surface">Invoice Pro</h1><p className="text-xs text-secondary">{recovering ? 'Reset your password' : mode === 'save-code' ? 'Save your recovery code' : 'Welcome to your workspace'}</p></div>
      </div>
      <div className="p-md rounded-xl bg-primary/5 border border-primary/15 flex gap-3">
        <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
        <p className="text-xs text-secondary">{mode === 'save-code' ? 'Keep this code somewhere safe outside this browser. Use it once to recover a forgotten password.' : recovering ? 'Use your saved recovery code to reset your password. Your workspace records will be preserved.' : awaitingTotp ? 'Enter the six-digit code from your authenticator.' : isSetup ? 'Create your administrator account.' : 'Enter your administrator password to continue.'}</p>
      </div>
      {mode === 'save-code' ? <>
        <code className="block select-all break-all rounded-lg border border-outline-variant bg-surface-container p-4 text-sm font-mono text-primary">{recoveryCode}</code>
        <label className="flex items-center gap-2 text-xs text-secondary"><input type="checkbox" checked={savedCode} onChange={event => setSavedCode(event.target.checked)} /> I have saved my recovery code</label>
        <button type="button" disabled={!savedCode} onClick={signIn} className="w-full rounded-xl bg-primary text-white py-3 font-bold text-sm disabled:opacity-50">Continue to Workspace</button>
      </> : <>
        {!awaitingTotp && <label className="block text-xs font-bold text-on-surface">Username<input type="text" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} className={fieldClass} required /></label>}
        {recovering && <>
          {!hasRecoveryCode() && <p role="status" className="text-xs text-secondary">No recovery code is configured for this browser. If you can still sign in, generate one in Settings → Security. A password-reset email is not available for this local account.</p>}
          <label className="block text-xs font-bold text-on-surface">Recovery code<input type="text" autoComplete="off" spellCheck={false} value={recoveryCode} onChange={event => setRecoveryCode(event.target.value)} className={fieldClass} required /></label>
        </>}
        {!awaitingTotp && <label className="block text-xs font-bold text-on-surface">{recovering ? 'New password' : 'Password'}<input type="password" autoComplete={recovering || isSetup ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} className={fieldClass} required /></label>}
        {(recovering || isSetup) && !awaitingTotp && <label className="block text-xs font-bold text-on-surface">Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className={fieldClass} required /></label>}
        {(awaitingTotp || (recovering && isTotpEnabled())) && <label className="block text-xs font-bold text-on-surface">Authenticator code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totpCode} onChange={event => setTotpCode(event.target.value.replace(/\D/g, ''))} className={fieldClass} required /></label>}
        {error && <p role="alert" className="text-xs font-bold text-error">{error}</p>}
        {message && <p role="status" className="text-xs text-on-tertiary-container">{message}</p>}
        <button disabled={submitting || (recovering && !hasRecoveryCode())} className="w-full rounded-xl bg-primary text-white py-3 font-bold text-sm disabled:opacity-50">{submitting ? 'Please wait…' : recovering ? 'Reset Password' : awaitingTotp ? 'Verify Code' : isSetup ? 'Secure Account' : 'Sign In'}</button>
        {!isSetup && <button type="button" disabled={submitting} onClick={() => switchMode(recovering ? 'login' : 'recovery')} className="auth-text-link w-full text-center text-xs font-semibold text-primary hover:underline">{recovering ? 'Back to sign in' : 'Forgot password?'}</button>}
      </>}
    </form>
  </main>;
}
