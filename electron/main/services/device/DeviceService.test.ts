import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DevicesSnapshot } from '../../../../shared/ipc/contract'
import type { ProcessExit, RunResult, StartProcessOptions } from '../adb/runCommand'
import { DeviceService, type DeviceServiceDeps } from './DeviceService'

const GETPROP = '[ro.product.model]: [M2007J17I]\n[ro.product.marketname]: [Mi 10i]\n[ro.build.version.release]: [12]\n[ro.build.version.sdk]: [31]\n'

const okRun = (stdout = ''): RunResult => ({
  exitCode: 0,
  signal: null,
  stdout,
  stderr: '',
  timedOut: false,
  aborted: false,
  truncated: false
})

const frame = (payload: string) => Buffer.from(Buffer.byteLength(payload).toString(16).padStart(4, '0') + payload)

/** A fake `adb track-devices` process the test can feed and end. */
class FakeTracker {
  onStdout: StartProcessOptions['onStdout'] = () => {}
  killed = false
  private resolveExit!: (exit: ProcessExit) => void
  readonly exited = new Promise<ProcessExit>((resolve) => (this.resolveExit = resolve))

  send(payload: string) {
    this.onStdout(frame(payload))
  }
  sendRaw(text: string) {
    this.onStdout(Buffer.from(text))
  }
  exit(exit: Partial<ProcessExit> = {}) {
    this.resolveExit({ exitCode: 1, signal: null, stderr: '', ...exit })
  }
  kill = () => {
    this.killed = true
    this.exit({ exitCode: null, signal: 'SIGTERM' })
  }
}

function setup(overrides: Partial<DeviceServiceDeps> = {}) {
  const trackers: FakeTracker[] = []
  const snapshots: DevicesSnapshot[] = []
  const run = vi.fn<DeviceServiceDeps['run']>(async (_file, args) => (args.includes('getprop') ? okRun(GETPROP) : okRun()))
  const deps: DeviceServiceDeps = {
    getAdb: async () => '/sdk/adb',
    run,
    start: (_file, _args, options) => {
      const tracker = new FakeTracker()
      tracker.onStdout = options.onStdout
      trackers.push(tracker)
      return tracker
    },
    onChange: (snapshot) => snapshots.push(snapshot),
    ...overrides
  }
  const service = new DeviceService(deps)
  const latest = () => snapshots.at(-1) ?? service.getSnapshot()
  return { service, trackers, run, latest, snapshots }
}

/** Let pending promises settle. */
const flush = () => vi.advanceTimersByTimeAsync(0)

describe('DeviceService', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('starts the adb server, then tracks devices', async () => {
    const { service, trackers, run, latest } = setup()
    service.start()
    await flush()

    expect(run).toHaveBeenCalledWith('/sdk/adb', ['start-server'], expect.anything())
    expect(trackers).toHaveLength(1)
    expect(latest().tracker).toBe('starting')

    trackers[0]!.send('')
    expect(latest()).toMatchObject({ tracker: 'running', devices: [] })
  })

  it('reports no-adb without starting anything', async () => {
    const { service, trackers, run, latest } = setup({ getAdb: async () => null })
    service.start()
    await flush()
    expect(latest().tracker).toBe('no-adb')
    expect(run).not.toHaveBeenCalled()
    expect(trackers).toHaveLength(0)
  })

  it('follows a device from unauthorized to authorized and loads its info', async () => {
    const { service, trackers, run, latest } = setup()
    service.start()
    await flush()

    trackers[0]!.send('a1b2c3\tunauthorized\n')
    expect(latest().devices).toEqual([
      { serial: 'a1b2c3', state: 'unauthorized', rawState: 'unauthorized', info: { status: 'unavailable' } }
    ])
    expect(run).not.toHaveBeenCalledWith('/sdk/adb', expect.arrayContaining(['getprop']), expect.anything())

    trackers[0]!.send('a1b2c3\tdevice\n')
    expect(latest().devices[0]?.info).toEqual({ status: 'loading' })
    await flush()

    expect(run).toHaveBeenCalledWith('/sdk/adb', ['-s', 'a1b2c3', 'shell', 'getprop'], expect.anything())
    expect(latest().devices[0]).toMatchObject({
      state: 'device',
      info: { status: 'ready', data: { marketName: 'Mi 10i', model: 'M2007J17I', androidRelease: '12', sdkLevel: 31 } }
    })
  })

  it('removes disconnected devices and discards their late info', async () => {
    let finishGetprop!: (result: RunResult) => void
    const { service, trackers, latest } = setup({
      run: async (_file, args) =>
        args.includes('getprop') ? new Promise<RunResult>((resolve) => (finishGetprop = resolve)) : okRun()
    })
    service.start()
    await flush()

    trackers[0]!.send('a1b2c3\tdevice\n')
    trackers[0]!.send('')
    expect(latest().devices).toEqual([])

    finishGetprop(okRun(GETPROP))
    await flush()
    expect(latest().devices).toEqual([])
  })

  it('lists multiple devices without picking one', async () => {
    const { service, trackers, latest } = setup()
    service.start()
    await flush()
    trackers[0]!.send('a1b2c3\tdevice\nemulator-5554\toffline\n')
    await flush()
    expect(latest().devices.map((d) => [d.serial, d.state])).toEqual([
      ['a1b2c3', 'device'],
      ['emulator-5554', 'offline']
    ])
  })

  it('does not query devices with duplicate or unsafe serials', async () => {
    const { service, trackers, run, latest } = setup()
    service.start()
    await flush()
    trackers[0]!.send('dup\tdevice\ndup\tdevice\n-evil\tdevice\n')
    await flush()

    expect(run).not.toHaveBeenCalledWith('/sdk/adb', expect.arrayContaining(['getprop']), expect.anything())
    const infos = latest().devices.map((d) => d.info.status)
    expect(infos).toEqual(['error', 'error'])
  })

  it('reports getprop failures honestly', async () => {
    const { service, trackers, latest } = setup({
      run: async (_file, args) =>
        args.includes('getprop') ? { ...okRun(), exitCode: 1, stderr: 'error: device offline\n' } : okRun()
    })
    service.start()
    await flush()
    trackers[0]!.send('a1b2c3\tdevice\n')
    await flush()
    expect(latest().devices[0]?.info).toEqual({
      status: 'error',
      message: 'Could not read device properties: error: device offline.'
    })
  })

  it('restarts with backoff when tracking stops, clearing stale devices', async () => {
    const { service, trackers, latest } = setup()
    service.start()
    await flush()
    trackers[0]!.send('a1b2c3\tdevice\n')
    await flush()

    trackers[0]!.exit({ exitCode: 1, stderr: "adb server version (41) doesn't match this client (41); killing...\n" })
    await flush()
    expect(latest()).toMatchObject({ tracker: 'restarting', devices: [] })
    expect(latest().trackerMessage).toMatch(/doesn't match this client.*Retrying in 1s/)

    await vi.advanceTimersByTimeAsync(1000)
    expect(trackers).toHaveLength(2)
    trackers[1]!.send('a1b2c3\tdevice\n')
    expect(latest().tracker).toBe('running')
  })

  it('backs off progressively while failures continue', async () => {
    const { service, trackers, latest } = setup()
    service.start()
    await flush()
    trackers[0]!.exit()
    await flush()
    expect(latest().trackerMessage).toMatch(/1s/)
    await vi.advanceTimersByTimeAsync(1000)
    trackers[1]!.exit()
    await flush()
    expect(latest().trackerMessage).toMatch(/2s/)
  })

  it('restarts when adb prints something that is not track-devices framing', async () => {
    const { service, trackers, latest } = setup()
    service.start()
    await flush()
    trackers[0]!.sendRaw('* daemon not running')
    await flush()
    expect(trackers[0]!.killed).toBe(true)
    expect(latest().tracker).toBe('restarting')
    expect(latest().trackerMessage).toMatch(/Unexpected output/)
  })

  it('reports a failing adb start-server and retries', async () => {
    const { service, trackers, latest } = setup({
      run: async () => ({ ...okRun(), exitCode: 1, stderr: 'cannot bind to port 5037\n' })
    })
    service.start()
    await flush()
    expect(trackers).toHaveLength(0)
    expect(latest()).toMatchObject({ tracker: 'restarting' })
    expect(latest().trackerMessage).toMatch(/cannot bind to port 5037/)
  })

  it('stop() kills the tracker and cancels pending restarts', async () => {
    const { service, trackers } = setup()
    service.start()
    await flush()
    service.stop()
    expect(trackers[0]!.killed).toBe(true)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(trackers).toHaveLength(1)
  })

  it('start() again replaces the running tracker', async () => {
    const { service, trackers, latest } = setup()
    service.start()
    await flush()
    service.start()
    await flush()
    expect(trackers[0]!.killed).toBe(true)
    expect(trackers).toHaveLength(2)
    trackers[1]!.send('')
    expect(latest().tracker).toBe('running')
  })

  it('increments seq on every change', async () => {
    const { service, trackers, snapshots } = setup()
    service.start()
    await flush()
    trackers[0]!.send('')
    const seqs = snapshots.map((s) => s.seq)
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b))
    expect(new Set(seqs).size).toBe(seqs.length)
  })
})
