import { existsSync, readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ command }) => {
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
