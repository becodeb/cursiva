import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { precacheManifest } from './scripts/precacheManifest.mjs'

// vitest is the FIRST test runner in this repository (see client/README.md).
// The `test` block is a workspace-level vitest config; focused unit suites
// for canvas/letters/progress modules arrive with their own work units.
// `npm run dev` proxies `/api` to the Node server (`server/`, `PORT=8787 npm start`), so progress
// sync can be tried locally. Without it running, the game simply plays offline.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
const API_TARGET = env?.CURSIVA_API ?? 'http://127.0.0.1:8787'

export default defineConfig({
  plugins: [react(), precacheManifest()],
  server: { proxy: { '/api': API_TARGET } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // A few suites sample whole drawings; on a machine busy with something else they pass 5 s.
    testTimeout: 20_000,
  },
})
