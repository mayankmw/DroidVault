import { describe, expect, it, vi } from 'vitest'
import type { AdbCandidate } from '../../platform/adbLocations'
import { discoverAdb, type DiscoverDeps, type FileCheck } from './discoverAdb'
import type { RunResult } from './runCommand'

const ADB_OUTPUT = 'Android Debug Bridge version 1.0.41\nVersion 36.0.0-13206524\nInstalled as /x/adb\n'

const ok = (stdout: string): RunResult => ({
  exitCode: 0,
  signal: null,
  stdout,
  stderr: '',
  timedOut: false,
  aborted: false,
  truncated: false
})

const candidates: AdbCandidate[] = [
  { path: '/bundled/adb', source: 'bundled' },
  { path: '/sdk/adb', source: 'android-sdk' },
  { path: '/opt/homebrew/bin/adb', source: 'homebrew' }
]

function deps(files: Record<string, FileCheck>, run: DiscoverDeps['run']): DiscoverDeps {
  return { checkFile: async (path) => files[path] ?? 'missing', run }
}

describe('discoverAdb', () => {
  it('selects the first working candidate and stops searching', async () => {
    const run = vi.fn(async () => ok(ADB_OUTPUT))
    const status = await discoverAdb(candidates, deps({ '/sdk/adb': 'executable', '/opt/homebrew/bin/adb': 'executable' }, run))

    expect(status).toEqual({
      state: 'found',
      adb: { path: '/sdk/adb', source: 'android-sdk', adbVersion: '1.0.41', platformToolsVersion: '36.0.0-13206524' },
      checked: [
        { path: '/bundled/adb', source: 'bundled', outcome: 'not-found' },
        { path: '/sdk/adb', source: 'android-sdk', outcome: 'selected' }
      ]
    })
    expect(run).toHaveBeenCalledOnce()
    expect(run).toHaveBeenCalledWith('/sdk/adb', ['version'], expect.objectContaining({ timeoutMs: expect.any(Number) }))
  })

  it('reports not-found with every candidate checked', async () => {
    const run = vi.fn()
    const status = await discoverAdb(candidates, deps({}, run))
    expect(status.state).toBe('not-found')
    expect(status.checked.map((c) => c.outcome)).toEqual(['not-found', 'not-found', 'not-found'])
    expect(run).not.toHaveBeenCalled()
  })

  it('skips non-executable files without running them', async () => {
    const run = vi.fn(async () => ok(ADB_OUTPUT))
    const status = await discoverAdb(
      candidates,
      deps({ '/bundled/adb': 'not-executable', '/sdk/adb': 'executable' }, run)
    )
    expect(status.checked[0]).toMatchObject({ outcome: 'not-executable' })
    expect(status.state).toBe('found')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('falls through executables that are not adb, fail, or time out', async () => {
    const files: Record<string, FileCheck> = {
      '/bundled/adb': 'executable',
      '/sdk/adb': 'executable',
      '/opt/homebrew/bin/adb': 'executable'
    }
    const run: DiscoverDeps['run'] = async (file) => {
      if (file === '/bundled/adb') return ok('some other tool 2.0\n')
      if (file === '/sdk/adb') return { ...ok(''), exitCode: null, signal: 'SIGTERM', timedOut: true }
      return ok(ADB_OUTPUT)
    }
    const status = await discoverAdb(candidates, deps(files, run))
    expect(status.checked.map((c) => c.outcome)).toEqual(['not-adb', 'failed', 'selected'])
    expect(status.checked[1]?.detail).toMatch(/timed out/i)
  })

  it('treats a non-zero exit as failed', async () => {
    const run: DiscoverDeps['run'] = async () => ({ ...ok(ADB_OUTPUT), exitCode: 1 })
    const status = await discoverAdb([candidates[0]!], deps({ '/bundled/adb': 'executable' }, run))
    expect(status).toMatchObject({ state: 'not-found', checked: [{ outcome: 'failed', detail: '"adb version" exited with code 1.' }] })
  })

  it('explains spawn errors such as a wrong-architecture binary', async () => {
    const run: DiscoverDeps['run'] = async () => {
      throw Object.assign(new Error('spawn EBADARCH'), { code: 'EBADARCH' })
    }
    const status = await discoverAdb([candidates[0]!], deps({ '/bundled/adb': 'executable' }, run))
    expect(status.checked[0]).toMatchObject({ outcome: 'failed', detail: expect.stringMatching(/architecture/) })
  })
})
