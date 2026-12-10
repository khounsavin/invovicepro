import { existsSync, readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({ command, mode }) => {
  const cloudEnv = loadEnv(mode, __dirname, 'VITE_SUPABASE_');
  const publicKey = cloudEnv.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  let privilegedKey = publicKey.startsWith('sb_secret_');
  try { privilegedKey ||= JSON.parse(Buffer.from(publicKey.split('.')[1] || '', 'base64').toString()).role === 'service_role'; } catch {}
  if (privilegedKey) throw new Error('Refusing to publish a privileged Supabase key. Use a publishable or anon key.');
  if (Boolean(cloudEnv.VITE_SUPABASE_URL) !== Boolean(publicKey)) throw new Error('Configure both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
  // Private recovery data is available only on the local development server.
  const recoveryPath = path.resolve(__dirname, 'src/cadsolution-import.json');
  const recoveredData = command === 'serve' && existsSync(recoveryPath)
    ? JSON.parse(readFileSync(recoveryPath, 'utf8'))
    : null;
  return {
    plugins: [react(), tailwindcss()],
    define: { __LOCAL_RECOVERED_DATA__: JSON.stringify(recoveredData) },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
