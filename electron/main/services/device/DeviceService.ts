import type { DeviceSummary, DevicesSnapshot, TrackerState } from '../../../../shared/ipc/contract'
import type { ProcessExit, ProcessHandle, RunOptions, RunResult, StartProcessOptions } from '../adb/runCommand'
import { parseGetprop, toDeviceInfo } from './getprop'
import { TrackDevicesDecoder, isValidSerial, parseDeviceList, toConnectionState, type RawDevice } from './trackDevices'

export interface DeviceServiceDeps {
  /** Path of the adb to use, or null if none is available. */
  getAdb: () => Promise<string | null>
  run: (file: string, args: readonly string[], options: RunOptions) => Promise<RunResult>
  start: (file: string, args: readonly string[], options: StartProcessOptions) => ProcessHandle
  /** Called with a fresh snapshot after every change. */
  onChange: (snapshot: DevicesSnapshot) => void
  log?: (message: string, detail?: unknown) => void
}

const START_SERVER_TIMEOUT_MS = 20_000
const GETPROP_TIMEOUT_MS = 15_000
const RESTART_DELAYS_MS = [1000, 2000, 4000, 8000, 10_000]

interface Entry {
  summary: DeviceSummary
  /** Bumped whenever an in-flight info request becomes stale. */
  infoToken: number
}

/**
 * Tracks connected devices with a long-running `adb track-devices`
 * process and reads basic properties of authorized devices.
 *
 * Lifecycle: start() → (find adb → start-server → track-devices). If the
 * tracker exits unexpectedly (adb server killed, version mismatch, USB
 * stack hiccup) it restarts with backoff. stop() ends tracking but leaves
 * the adb server running, since other tools may be using it.
 */
export class DeviceService {
  private readonly entries = new Map<string, Entry>()
  private tracker: TrackerState = 'starting'
  private trackerMessage: string | null = null
  private seq = 0
  private adbPath: string | null = null
  private handle: ProcessHandle | null = null
  private restartTimer: NodeJS.Timeout | null = null
  private restartAttempt = 0
  /** Incremented by start/stop so async work from an older run can tell it is obsolete. */
  private runId = 0

  constructor(private readonly deps: DeviceServiceDeps) {}

  getSnapshot(): DevicesSnapshot {
    return {
      seq: this.seq,
      tracker: this.tracker,
      trackerMessage: this.trackerMessage,
      devices: [...this.entries.values()].map((entry) => entry.summary)
    }
  }

  /** Starts tracking, or restarts it (e.g. after a different adb was selected). */
  start(): void {
    this.halt()
    this.restartAttempt = 0
    void this.run(this.runId)
  }

  stop(): void {
    this.halt()
  }

  private halt(): void {
    this.runId++
    if (this.restartTimer) clearTimeout(this.restartTimer)
    this.restartTimer = null
    this.handle?.kill()
    this.handle = null
  }

  private async run(runId: number): Promise<void> {
    this.setTracker('starting', null)

    const adb = await this.deps.getAdb().catch(() => null)
    if (runId !== this.runId) return
    this.adbPath = adb
    if (!adb) {
      this.clearDevices()
      this.setTracker('no-adb', null)
      return
    }

    // Start the server explicitly so a failure is reported clearly and its
    // startup banner never mixes into track-devices output.
    const failure = await this.startServer(adb)
    if (runId !== this.runId) return
    if (failure) {
      this.scheduleRestart(runId, failure)
      return
    }

    const decoder = new TrackDevicesDecoder()
    let receivedList = false
    let protocolError: string | null = null

    const handle = this.deps.start(adb, ['track-devices'], {
      onStdout: (chunk) => {
        if (runId !== this.runId || protocolError) return
        let payloads: string[]
        try {
          payloads = decoder.push(chunk)
        } catch (error) {
          protocolError = error instanceof Error ? error.message : 'Unexpected output from adb.'
          handle.kill()
          return
        }
        for (const payload of payloads) {
          if (!receivedList) {
            receivedList = true
            this.restartAttempt = 0
            this.setTracker('running', null)
          }
          this.applyDeviceList(parseDeviceList(payload))
        }
      }
    })
    this.handle = handle

    const exit = await handle.exited
    if (runId !== this.runId) return
    this.handle = null
    this.scheduleRestart(runId, protocolError ?? describeExit(exit))
  }

  private async startServer(adb: string): Promise<string | null> {
    try {
      const result = await this.deps.run(adb, ['start-server'], { timeoutMs: START_SERVER_TIMEOUT_MS })
      if (result.timedOut) return 'Timed out starting the adb server.'
      if (result.exitCode !== 0) return `Could not start the adb server${firstLine(result.stderr, ': ')}.`
      return null
    } catch (error) {
      this.deps.log?.('adb start-server failed to launch', error)
      return 'Could not run adb.'
    }
  }

  private scheduleRestart(runId: number, reason: string): void {
    // Tracking is lost, so the device list can no longer be trusted.
    this.clearDevices()
    const delay = RESTART_DELAYS_MS[Math.min(this.restartAttempt, RESTART_DELAYS_MS.length - 1)] ?? 10_000
    this.restartAttempt++
    this.setTracker('restarting', `${reason} Retrying in ${Math.round(delay / 1000)}s…`)
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null
      if (runId === this.runId) void this.run(runId)
    }, delay)
  }

  private applyDeviceList(list: RawDevice[]): void {
    const counts = new Map<string, number>()
    for (const { serial } of list) counts.set(serial, (counts.get(serial) ?? 0) + 1)

    // Remove devices that disappeared.
    for (const [serial, entry] of this.entries) {
      if (!counts.has(serial)) {
        entry.infoToken++
        this.entries.delete(serial)
      }
    }

    for (const { serial, rawState } of list) {
      const state = toConnectionState(rawState)
      const existing = this.entries.get(serial)
      const becameReady = state === 'device' && existing?.summary.state !== 'device'

      const entry: Entry = existing ?? {
        summary: { serial, state, rawState, info: { status: 'unavailable' } },
        infoToken: 0
      }
      entry.summary = { ...entry.summary, state, rawState }
      this.entries.set(serial, entry)

      if (state !== 'device') {
        entry.infoToken++
        entry.summary = { ...entry.summary, info: { status: 'unavailable' } }
      } else if ((counts.get(serial) ?? 0) > 1) {
        entry.infoToken++
        entry.summary = {
          ...entry.summary,
          info: { status: 'error', message: 'Several devices share this serial number, so DroidVault cannot tell them apart.' }
        }
      } else if (!isValidSerial(serial)) {
        entry.summary = { ...entry.summary, info: { status: 'error', message: 'This device reports an unsupported serial number.' } }
      } else if (becameReady) {
        void this.loadInfo(entry)
      }
    }

    this.emit()
  }

  private async loadInfo(entry: Entry): Promise<void> {
    const adb = this.adbPath
    if (!adb) return
    const token = ++entry.infoToken
    const serial = entry.summary.serial
    entry.summary = { ...entry.summary, info: { status: 'loading' } }

    let info: DeviceSummary['info']
    try {
      const result = await this.deps.run(adb, ['-s', serial, 'shell', 'getprop'], {
        timeoutMs: GETPROP_TIMEOUT_MS,
        maxOutputBytes: 1024 * 1024
      })
      if (result.timedOut) info = { status: 'error', message: 'The device took too long to respond.' }
      else if (result.exitCode !== 0) info = { status: 'error', message: `Could not read device properties${firstLine(result.stderr, ': ')}.` }
      else info = { status: 'ready', data: toDeviceInfo(parseGetprop(result.stdout)) }
    } catch (error) {
      this.deps.log?.('adb getprop failed to launch', error)
      info = { status: 'error', message: 'Could not run adb.' }
    }

    // Ignore the result if the device disconnected or changed state meanwhile.
    if (entry.infoToken !== token || this.entries.get(serial) !== entry) return
    entry.summary = { ...entry.summary, info }
    this.emit()
  }

  private clearDevices(): void {
    for (const entry of this.entries.values()) entry.infoToken++
    const hadDevices = this.entries.size > 0
    this.entries.clear()
    if (hadDevices) this.emit()
  }

  private setTracker(state: TrackerState, message: string | null): void {
    if (this.tracker === state && this.trackerMessage === message) return
    this.tracker = state
    this.trackerMessage = message
    this.emit()
  }

  private emit(): void {
    this.seq++
    this.deps.onChange(this.getSnapshot())
  }
}

function describeExit(exit: ProcessExit): string {
  if (exit.error) return `Could not run adb (${exit.error.code ?? 'error'}).`
  const detail = firstLine(exit.stderr, ': ')
  if (exit.signal) return `Device tracking stopped (${exit.signal})${detail}.`
  return `Lost connection to the adb server (exit code ${exit.exitCode ?? 'unknown'})${detail}.`
}

function firstLine(text: string, prefix: string): string {
  const line = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0)
  if (!line) return ''
  return prefix + (line.length > 200 ? `${line.slice(0, 200)}…` : line).replace(/[.\s]+$/, '')
}
