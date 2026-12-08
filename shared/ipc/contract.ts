/**
 * IPC contract shared by main, preload and renderer.
 *
 * This file must stay dependency-free (types and constants only): it is
 * bundled into the sandboxed preload script, which cannot load
 * node_modules. Runtime validation schemas live in `schemas.ts` and are
 * used only by the main process.
 */

export const IpcChannel = {
  AppGetInfo: 'app:get-info',
  AdbGetStatus: 'adb:get-status',
  AdbRediscover: 'adb:rediscover',
  DevicesGetSnapshot: 'devices:get-snapshot',
  /** Main → renderer push event carrying a DevicesSnapshot. */
  DevicesChanged: 'devices:changed'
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

/** Where an adb candidate came from, in discovery order (spec §4.4). */
export type AdbSource = 'settings' | 'bundled' | 'android-sdk' | 'homebrew' | 'path'

export interface AdbInfo {
  /** Absolute path of the adb executable DroidVault will run. */
  path: string
  source: AdbSource
  /** ADB client version, e.g. "1.0.41". */
  adbVersion: string
  /** Platform-tools release, e.g. "36.0.0-13206524"; null for very old builds. */
  platformToolsVersion: string | null
}

export type AdbCandidateOutcome =
  /** No file at this path. */
  | 'not-found'
  /** A file exists but is not an executable regular file. */
  | 'not-executable'
  /** It ran, but did not identify itself as adb. */
  | 'not-adb'
  /** It could not be run, timed out, or exited with an error. */
  | 'failed'
  /** This is the adb DroidVault will use. */
  | 'selected'

export interface AdbCandidateResult {
  path: string
  source: AdbSource
  outcome: AdbCandidateOutcome
  detail?: string
}

export type AdbStatus =
  | { state: 'found'; adb: AdbInfo; checked: AdbCandidateResult[] }
  | { state: 'not-found'; checked: AdbCandidateResult[] }

/**
 * ADB connection states (see `adb devices`). Anything unrecognized maps to
 * 'unknown'; the raw text is kept in `DeviceSummary.rawState`.
 */
export type DeviceConnectionState =
  | 'device'
  | 'unauthorized'
  | 'authorizing'
  | 'connecting'
  | 'offline'
  | 'bootloader'
  | 'recovery'
  | 'sideload'
  | 'rescue'
  | 'no-permissions'
  | 'unknown'

/** Read from `getprop`. Any value may be missing on some OEMs/versions. */
export interface DeviceInfo {
  manufacturer: string | null
  brand: string | null
  model: string | null
  /** Retail name, e.g. "Mi 10i", when the OEM provides one. */
  marketName: string | null
  /** e.g. "12" */
  androidRelease: string | null
  /** API level, e.g. 31 */
  sdkLevel: number | null
}

export type DeviceInfoState =
  | { status: 'unavailable' }
  | { status: 'loading' }
  | { status: 'ready'; data: DeviceInfo }
  | { status: 'error'; message: string }

export interface DeviceSummary {
  serial: string
  state: DeviceConnectionState
  /** State text exactly as adb reported it. */
  rawState: string
  /** Properties are only readable once the device is in the 'device' state. */
  info: DeviceInfoState
}

export type TrackerState =
  /** Looking for adb / starting the adb server and tracker. */
  | 'starting'
  /** Receiving live device updates. */
  | 'running'
  /** Tracking stopped unexpectedly; retrying automatically. */
  | 'restarting'
  /** No usable adb executable; see the adb status panel. */
  | 'no-adb'

export interface DevicesSnapshot {
  /** Increases with every update, so a stale snapshot can be ignored. */
  seq: number
  tracker: TrackerState
  /** Human-readable detail for 'restarting'. */
  trackerMessage: string | null
  devices: DeviceSummary[]
}

/** The API exposed to the renderer as `window.droidvault`. */
export interface DroidVaultApi {
  app: {
    getInfo(): Promise<IpcResult<AppInfo>>
  }
  adb: {
    /** Locates adb on first call; later calls return the cached result. */
    getStatus(): Promise<IpcResult<AdbStatus>>
    /** Searches again, e.g. after the user installs platform-tools. Restarts device tracking. */
    rediscover(): Promise<IpcResult<AdbStatus>>
  }
  devices: {
    getSnapshot(): Promise<IpcResult<DevicesSnapshot>>
    /** Subscribes to live updates. Returns an unsubscribe function. */
    onChanged(listener: (snapshot: DevicesSnapshot) => void): () => void
  }
}
