const TOTP_SECRET_KEY = 'invoice_pro_totp_secret';
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const encodeBase32 = (bytes: Uint8Array) => {
  let bits = '';
  bytes.forEach(byte => { bits += byte.toString(2).padStart(8, '0'); });
  let result = '';
  for (let index = 0; index < bits.length; index += 5) {
    result += BASE32_ALPHABET[parseInt(bits.slice(index, index + 5).padEnd(5, '0'), 2)];
  }
  return result;
};

const decodeBase32 = (value: string) => {
  let bits = '';
  value.replace(/=|\s/g, '').toUpperCase().split('').forEach(char => {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index >= 0) bits += index.toString(2).padStart(5, '0');
  });
  const bytes: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) bytes.push(parseInt(bits.slice(index, index + 8), 2));
  return new Uint8Array(bytes);
};

const generateCode = async (secret: string, counter: number) => {
  const counterBytes = new Uint8Array(8);
  let remaining = counter;
  for (let index = 7; index >= 0; index -= 1) {
    counterBytes[index] = remaining & 255;
    remaining = Math.floor(remaining / 256);
  }
  const key = await crypto.subtle.importKey('raw', decodeBase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBytes));
  const offset = digest[digest.length - 1] & 15;
  const binary = ((digest[offset] & 127) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3];
  return String(binary % 1_000_000).padStart(6, '0');
};

export const createTotpSecret = () => encodeBase32(crypto.getRandomValues(new Uint8Array(20)));
export const getTotpUri = (secret: string) => `otpauth://totp/${encodeURIComponent('CAD SOLUTION:Administrator')}?secret=${secret}&issuer=${encodeURIComponent('CAD SOLUTION')}&algorithm=SHA1&digits=6&period=30`;
export const isTotpEnabled = () => Boolean(localStorage.getItem(TOTP_SECRET_KEY));

export const verifyTotpCode = async (code: string, secret = localStorage.getItem(TOTP_SECRET_KEY) || '') => {
  if (!secret || !/^\d{6}$/.test(code)) return false;
  const counter = Math.floor(Date.now() / 30_000);
  const candidates = await Promise.all([-1, 0, 1].map(offset => generateCode(secret, counter + offset)));
  return candidates.includes(code);
};

export const enableTotp = (secret: string) => localStorage.setItem(TOTP_SECRET_KEY, secret);
export const disableTotp = () => localStorage.removeItem(TOTP_SECRET_KEY);
