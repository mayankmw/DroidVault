import { spawn } from 'node:child_process'

export interface RunOptions {
  /** Kill the process if it runs longer than this. */
  timeoutMs: number
  /** Per-stream cap; output beyond it is discarded and `truncated` is set. Default 1 MiB. */
  maxOutputBytes?: number
  /** Aborting kills the process. */
  signal?: AbortSignal
  env?: NodeJS.ProcessEnv
}

export interface RunResult {
  /** Null when the process was terminated by a signal. */
  exitCode: number | null
  signal: NodeJS.Signals | null
  stdout: string
  stderr: string
  timedOut: boolean
  aborted: boolean
  /** True if either stream exceeded `maxOutputBytes`. */
  truncated: boolean
}

const DEFAULT_MAX_OUTPUT_BYTES = 1024 * 1024
const KILL_GRACE_MS = 2000

/**
 * Runs an executable with an argument array — never through a shell — and
 * collects its output.
 *
 * Resolves for every outcome of a started process (including non-zero
 * exit, timeout and abort); check the result fields. Rejects only when
 * the process could not be started (e.g. ENOENT, EACCES, bad CPU type).
 */
export function runCommand(file: string, args: readonly string[], options: RunOptions): Promise<RunResult> {
  const { timeoutMs, maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES, signal, env } = options

  if (signal?.aborted) {
    return Promise.resolve({
      exitCode: null,
      signal: null,
      stdout: '',
      stderr: '',
      timedOut: false,
      aborted: true,
      truncated: false
    })
  }

  return new Promise((resolve, reject) => {
    const child = spawn(file, [...args], {
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env
    })

    const stdout = new BoundedBuffer(maxOutputBytes)
    const stderr = new BoundedBuffer(maxOutputBytes)
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk))

    let timedOut = false
    let aborted = false
    let settled = false
    let killTimer: NodeJS.Timeout | undefined

    const terminate = (): void => {
      child.kill('SIGTERM')
      killTimer = setTimeout(() => child.kill('SIGKILL'), KILL_GRACE_MS)
      killTimer.unref()
    }

    const timeoutTimer = setTimeout(() => {
      timedOut = true
      terminate()
    }, timeoutMs)

    const onAbort = (): void => {
      aborted = true
      terminate()
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    const cleanup = (): void => {
      clearTimeout(timeoutTimer)
      if (killTimer) clearTimeout(killTimer)
      signal?.removeEventListener('abort', onAbort)
    }

    child.once('error', (error) => {
      if (settled) return
      settled = true
      cleanup()
      reject(error)
    })

    child.once('close', (exitCode, exitSignal) => {
      if (settled) return
      settled = true
      cleanup()
      resolve({
        exitCode,
        signal: exitSignal,
        stdout: stdout.toString(),
        stderr: stderr.toString(),
        timedOut,
        aborted,
        truncated: stdout.truncated || stderr.truncated
      })
    })
  })
}

/** Collects chunks up to a byte limit; decodes once at the end so multi-byte characters are not split. */
class BoundedBuffer {
  private readonly chunks: Buffer[] = []
  private size = 0
  truncated = false

  constructor(private readonly limit: number) {}

  push(chunk: Buffer): void {
    const room = this.limit - this.size
    if (room <= 0) {
      this.truncated = true
      return
    }
    if (chunk.length > room) {
      this.chunks.push(chunk.subarray(0, room))
      this.size = this.limit
      this.truncated = true
      return
    }
    this.chunks.push(chunk)
    this.size += chunk.length
  }

  toString(): string {
    return Buffer.concat(this.chunks).toString('utf8')
  }
}
