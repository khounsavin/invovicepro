import React, { useState } from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import { supabase } from './client';

export default function CloudAuth({ factorId, recovering = false, onVerified, onReset }: {
  factorId?: string; recovering?: boolean; onVerified: () => void; onReset: () => Promise<void>;
}) {
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (factorId) {
        const { error } = await supabase!.auth.mfa.challengeAndVerify({ factorId, code });
        if (error) throw error;
        onVerified();
      } else if (recovering) {
        if (password.length < 8) throw new Error('Use at least 8 characters.');
        if (password !== confirm) throw new Error('Passwords do not match.');
        const { error } = await supabase!.auth.updateUser({ password });
        if (error) throw error;
        await onReset();
      } else if (forgot) {
        const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset-password` });
        if (error) throw error;
        setMessage('If this email has an account, a password-reset link will be sent. Check your inbox and spam folder.');
      } else {
        const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error('Unable to sign in. Check your email and password.');
        onVerified();
      }
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to complete this request.'); }
    finally { setBusy(false); }
  };
  const field = 'mt-2 w-full rounded-lg border border-outline-variant px-4 py-3 text-sm';
  return <main className="auth-screen min-h-screen flex items-center justify-center px-5 py-10">
    <form onSubmit={submit} className="auth-card w-full max-w-md rounded-2xl border border-outline-variant bg-surface p-8 space-y-5">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-primary p-3 text-white"><Building2 /></div><div><h1 className="font-display font-bold text-xl">Invoice Pro</h1><p className="text-xs text-secondary">{factorId ? 'Authenticator verification' : recovering ? 'Choose a new password' : forgot ? 'Reset your password' : 'Sign in to your cloud workspace'}</p></div></div>
      <div className="flex gap-3 rounded-lg bg-surface-container p-3 text-xs text-secondary"><ShieldCheck className="shrink-0 w-5 h-5" /><p>{factorId ? 'Enter the code from your authenticator app.' : 'Use the same account in any browser to access your saved workspace.'}</p></div>
      {factorId ? <label className="block text-xs font-semibold">Authenticator code<input className={field} autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} required /></label> : <>
        {!recovering && <label className="block text-xs font-semibold">Email<input className={field} type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required /></label>}
        {!forgot && <label className="block text-xs font-semibold">{recovering ? 'New password' : 'Password'}<input className={field} type="password" autoComplete={recovering ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} required /></label>}
        {recovering && <label className="block text-xs font-semibold">Confirm password<input className={field} type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required /></label>}
      </>}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
      {message && <p role="status" className="text-xs text-on-tertiary-container">{message}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Please wait…' : factorId ? 'Verify Code' : recovering ? 'Save New Password' : forgot ? 'Send Reset Link' : 'Sign In'}</button>
      {!recovering && !factorId && <button type="button" disabled={busy} onClick={() => { setForgot(!forgot); setError(''); setMessage(''); setPassword(''); }} className="auth-text-link w-full text-xs font-semibold text-primary hover:underline">{forgot ? 'Back to sign in' : 'Forgot password?'}</button>}
      {factorId && <button type="button" onClick={() => { void supabase!.auth.signOut(); }} className="auth-text-link w-full text-xs text-primary">Back to sign in</button>}
    </form>
  </main>;
}
