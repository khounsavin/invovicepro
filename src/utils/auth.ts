import { isTotpEnabled, verifyTotpCode } from './totp';
const CREDENTIAL_KEY = 'invoice_pro_admin_credentials';
const SESSION_KEY = 'invoice_pro_authenticated';
const ITERATIONS = 210_000;

type StoredCredentials = { salt: string; hash: string; username?: string };

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0));

const deriveHash = async (password: string, salt: Uint8Array) => {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: ITERATIONS },
    material,
    256
  );
  return toBase64(new Uint8Array(bits));
};

export const hasAdminCredentials = () => Boolean(localStorage.getItem(CREDENTIAL_KEY));
export const hasAuthenticatedSession = () => sessionStorage.getItem(SESSION_KEY) === 'true';
export const startAuthenticatedSession = () => sessionStorage.setItem(SESSION_KEY, 'true');

export const setAdminPassword = async (password: string, username?: string) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  let existingUsername = 'admin';
  try { existingUsername = (JSON.parse(localStorage.getItem(CREDENTIAL_KEY) || '') as StoredCredentials).username || 'admin'; } catch {}
  const credentials: StoredCredentials = { salt: toBase64(salt), hash: await deriveHash(password, salt), username: (username || existingUsername).trim().toLowerCase() };
  localStorage.setItem(CREDENTIAL_KEY, JSON.stringify(credentials));
  sessionStorage.setItem(SESSION_KEY, 'true');
};

export const verifyAdminPassword = async (password: string) => {
  try {
    const credentials = JSON.parse(localStorage.getItem(CREDENTIAL_KEY) || '') as StoredCredentials;
    const candidate = await deriveHash(password, fromBase64(credentials.salt));
    return candidate === credentials.hash;
  } catch {
    return false;
  }
};

export const verifyAdminLogin = async (username: string, password: string) => {
  try {
    const credentials = JSON.parse(localStorage.getItem(CREDENTIAL_KEY) || '') as StoredCredentials;
    if ((credentials.username || 'admin').toLowerCase() !== username.trim().toLowerCase()) return false;
    return verifyAdminPassword(password);
  } catch {
    return false;
  }
};

export const updateAdminUsername = (username: string) => {
  const credentials = JSON.parse(localStorage.getItem(CREDENTIAL_KEY) || '') as StoredCredentials;
  localStorage.setItem(CREDENTIAL_KEY, JSON.stringify({ ...credentials, username: username.trim().toLowerCase() }));
};

export const getAdminUsername = () => {
  try { return (JSON.parse(localStorage.getItem(CREDENTIAL_KEY) || '') as StoredCredentials).username || 'admin'; } catch { return 'admin'; }
};

export const login = async (password: string) => {
  const valid = await verifyAdminPassword(password);
  if (valid) sessionStorage.setItem(SESSION_KEY, 'true');
  return valid;
};

export const logout = () => sessionStorage.removeItem(SESSION_KEY);

export const changeAdminPassword = async (currentPassword: string, newPassword: string) => {
  if (!(await verifyAdminPassword(currentPassword))) return false;
  await setAdminPassword(newPassword);
  return true;
};

const RECOVERY_KEY = 'invoice_pro_password_recovery';

export const hasRecoveryCode = () => Boolean(localStorage.getItem(RECOVERY_KEY));

// Only the hash is persisted; the displayed recovery code must be saved by its owner.
export const generateRecoveryCode = async (currentPassword: string) => {
  if (!(await verifyAdminPassword(currentPassword))) throw new Error('Incorrect current password.');
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  const code = raw.match(/.{4}/g)!.join('-');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(RECOVERY_KEY, JSON.stringify({ salt: toBase64(salt), hash: await deriveHash(raw, salt) }));
  return code;
};

export const resetForgottenPassword = async (username: string, recoveryCode: string, newPassword: string, totpCode = '') => {
  if (username.trim().toLowerCase() !== getAdminUsername() || newPassword.length < 8) return false;
  const normalizedCode = recoveryCode.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[0-9A-F]{32}$/.test(normalizedCode)) return false;
  try {
    const recovery = JSON.parse(localStorage.getItem(RECOVERY_KEY) || '');
    if (await deriveHash(normalizedCode, fromBase64(recovery.salt)) !== recovery.hash) return false;
    if (isTotpEnabled() && !(await verifyTotpCode(totpCode))) return false;
    await setAdminPassword(newPassword);
    localStorage.removeItem(RECOVERY_KEY);
    logout();
    return true;
  } catch {
    return false;
  }
};
