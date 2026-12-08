import type { DroidVaultApi } from '../../shared/ipc/contract'

declare global {
  interface Window {
    /** Exposed by electron/preload/index.ts. */
    readonly droidvault: DroidVaultApi
  }
}

export {}
