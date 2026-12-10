import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
export const cloudConfigured = Boolean(url && key);
export const cloudConfigurationError = Boolean(url) !== Boolean(key) ? 'Both Supabase connection values are required.' : '';
let privilegedKey = key.startsWith('sb_secret_');
try { privilegedKey ||= JSON.parse(atob(key.split('.')[1] || '')).role === 'service_role'; } catch { /* Publishable keys are not JWTs. */ }
if (privilegedKey) throw new Error('Use a Supabase publishable key, never a service-role or secret key in the browser.');
export const supabase = cloudConfigured ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;
