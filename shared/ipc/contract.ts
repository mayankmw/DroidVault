/**
 * IPC contract shared by main, preload and renderer.
 *
 * This file must stay dependency-free (types and constants only): it is
 * bundled into the sandboxed preload script, which cannot load
 * node_modules. Runtime validation schemas live in `schemas.ts` and are
 * used only by the main process.
 */

export const IpcChannel = {
  AppGetInfo: 'app:get-info'
} as const

export type IpcChannel = (typeof IpcChannel)[keyof typeof IpcChannel]

export type IpcErrorCode =
  /** The renderer sent input that failed validation. */
  | 'INVALID_INPUT'
  /** The request came from an unexpected frame or origin. */
  | 'FORBIDDEN'
  /** An unexpected failure in the main process. Details are logged, not returned. */
  | 'INTERNAL'

export interface IpcError {
  code: IpcErrorCode
  message: string
}

/** Every IPC call resolves to a result; handlers never reject across the bridge. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export interface AppInfo {
  appVersion: string
  electronVersion: string
  chromeVersion: string
  nodeVersion: string
  platform: string
  arch: string
}

/** The API exposed to the renderer as `window.droidvault`. */
export interface DroidVaultApi {
  app: {
    getInfo(): Promise<IpcResult<AppInfo>>
  }
}
