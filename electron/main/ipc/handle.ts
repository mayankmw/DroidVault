import type { ZodType } from 'zod'
import type { IpcResult } from '../../../shared/ipc/contract'

/** The part of Electron's IpcMainInvokeEvent this module relies on. */
export interface InvokeEventLike {
  senderFrame: { url: string } | null
}

export interface InvokeHandlerOptions<I, O> {
  channel: string
  input: ZodType<I>
  isTrustedSender: (url: string | undefined) => boolean
  handler: (input: I) => O | Promise<O>
  logError?: (message: string, error: unknown) => void
}

/**
 * Wraps an IPC handler so that every call:
 * 1. is rejected unless it comes from our own renderer,
 * 2. has its input validated with Zod before the handler runs,
 * 3. resolves to an IpcResult instead of throwing across the bridge.
 *
 * Unexpected errors are logged in the main process and reported to the
 * renderer with a generic message so internal details are not leaked.
 */
export function createInvokeHandler<I, O>(
  options: InvokeHandlerOptions<I, O>
): (event: InvokeEventLike, rawInput?: unknown) => Promise<IpcResult<O>> {
  const { channel, input, isTrustedSender, handler, logError = defaultLogError } = options

  return async (event, rawInput) => {
    if (!isTrustedSender(event.senderFrame?.url)) {
      return { ok: false, error: { code: 'FORBIDDEN', message: 'Request rejected.' } }
    }

    const parsed = input.safeParse(rawInput)
    if (!parsed.success) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: `Invalid input for ${channel}.` } }
    }

    try {
      return { ok: true, data: await handler(parsed.data) }
    } catch (error) {
      logError(`IPC handler failed: ${channel}`, error)
      return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong.' } }
    }
  }
}

function defaultLogError(message: string, error: unknown): void {
  console.error(message, error)
}
