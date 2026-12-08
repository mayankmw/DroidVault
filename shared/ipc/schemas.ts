import { z } from 'zod'

/**
 * Zod schemas for IPC inputs. Validated in the main process (the trust
 * boundary) before any handler runs.
 */

/** `app:get-info` takes no arguments. */
export const AppGetInfoInput = z.undefined()
