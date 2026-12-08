import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const CSP_META = /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")[^"]*(")/

/**
 * Dev server only: relaxes the CSP in src/index.html so Vite HMR works
 * (inline React Refresh preamble, injected <style> tags, HMR websocket).
 * Production builds keep the strict policy written in index.html. If the
 * meta tag is missing, fail loudly instead of running without a CSP.
 */
function devCsp(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' ws://localhost:* http://localhost:*",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'"
  ].join('; ')

  return {
    name: 'droidvault:dev-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      if (!CSP_META.test(html)) throw new Error('src/index.html is missing its CSP meta tag')
      return html.replace(CSP_META, `$1${policy}$2`)
    }
  }
}

export default defineConfig({
  main: {
    build: {
      lib: { entry: resolve('electron/main/index.ts') }
    }
  },
  preload: {
    build: {
      lib: { entry: resolve('electron/preload/index.ts') },
      rollupOptions: {
        // Sandboxed preload scripts must be CommonJS and cannot require
        // node_modules, so the preload is bundled into a single CJS file.
        output: { format: 'cjs' }
      }
    }
  },
  renderer: {
    root: resolve('src'),
    build: {
      rollupOptions: { input: resolve('src/index.html') }
    },
    plugins: [react(), tailwindcss(), devCsp()]
  }
})
