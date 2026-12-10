import React, { useState } from 'react';
import { Building2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { setAdminPassword, startAuthenticatedSession, verifyAdminLogin } from '../utils/auth';
import { isTotpEnabled, verifyTotpCode } from '../utils/totp';

export default function AuthView({ isSetup, onAuthenticated }: { isSetup: boolean; onAuthenticated: () => void }) {
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('admin');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [awaitingTotp, setAwaitingTotp] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (awaitingTotp) {
      setSubmitting(true);
      const validCode = await verifyTotpCode(totpCode);
      setSubmitting(false);
      if (!validCode) return setError('Invalid or expired Google Authenticator code.');
      startAuthenticatedSession();
      onAuthenticated();
      return;
    }
    if (isSetup && password.length < 8) return setError('Use at least 8 characters.');
    if (isSetup && password !== confirmPassword) return setError('Passwords do not match.');
    setSubmitting(true);
    const success = isSetup ? (await setAdminPassword(password, username), true) : await verifyAdminLogin(username, password);
    setSubmitting(false);
    if (!success) return setError('Incorrect username or administrator password.');
    if (!isSetup && isTotpEnabled()) {
      setPassword('');
      setAwaitingTotp(true);
      return;
    }
    startAuthenticatedSession();
    onAuthenticated();
  };

  return (
    <main className="auth-screen min-h-screen flex items-center justify-center px-5 py-10 bg-surface">
      <form
        onSubmit={handleSubmit}
        className="auth-card rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-xl p-8 space-y-6"
        style={{ width: 'min(100%, 440px)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-primary text-on-primary flex items-center justify-center"><Building2 className="w-6 h-6" /></div>
          <div><h1 className="font-display text-xl font-bold text-on-surface">Invoice Pro</h1><p className="text-xs text-secondary">Welcome to your workspace</p></div>
        </div>
        <div className="p-md rounded-xl bg-primary/5 border border-primary/15 flex gap-3">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
          <p className="text-xs text-secondary">{awaitingTotp ? 'Enter the six-digit code from Google Authenticator.' : isSetup ? 'Create the administrator password required to access this system.' : 'Enter your administrator password to continue.'}</p>
        </div>
        {!awaitingTotp && <label className="block"><span className="block text-xs font-bold text-on-surface mb-2">Username</span><input type="text" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface" required /></label>}
        {awaitingTotp ? (
          <label className="block"><span className="block text-xs font-bold text-on-surface mb-2">Authentication Code</span><input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totpCode} onChange={e => setTotpCode(e.target.value.replace(/\D/g, ''))} className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-center tracking-[0.4em] font-mono text-lg text-on-surface" required /></label>
        ) : <label className="block"><span className="block text-xs font-bold text-on-surface mb-2">Password</span><div className="relative"><LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" /><input autoFocus type="password" autoComplete={isSetup ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-outline-variant bg-surface px-10 py-3 text-sm text-on-surface" required /></div></label>}
        {isSetup && !awaitingTotp && <label className="block"><span className="block text-xs font-bold text-on-surface mb-2">Confirm Password</span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface" required /></label>}
        {error && <p className="text-xs font-bold text-error">{error}</p>}
        <button disabled={submitting} className="w-full rounded-xl bg-primary text-on-primary py-3 font-bold text-sm disabled:opacity-60">{submitting ? 'Please wait…' : awaitingTotp ? 'Verify Code' : isSetup ? 'Secure Account' : 'Sign In'}</button>
      </form>
    </main>
  );
}
