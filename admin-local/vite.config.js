import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  server: { host: '127.0.0.1', port: 4173, strictPort: true, fs: { strict: true, allow: [fileURLToPath(new URL('.', import.meta.url))] } },
  preview: {
    host: '127.0.0.1', port: 4173, strictPort: true,
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://*.googleapis.com https://*.workers.dev; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    }
  },
  build: { sourcemap: false }
});
