import { z } from 'zod'

/**
 * Zod schemas for IPC inputs. Validated in the main process (the trust
 * boundary) before any handler runs.
 */

/** `app:get-info` takes no arguments. */
export const AppGetInfoInput = z.undefined()

/** `adb:get-status` takes no arguments. */
export const AdbGetStatusInput = z.undefined()

/** `adb:rediscover` takes no arguments. */
export const AdbRediscoverInput = z.undefined()

/** `devices:get-snapshot` takes no arguments. */
export const DevicesGetSnapshotInput = z.undefined()
