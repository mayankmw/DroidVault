import type { AdbCandidateResult, AdbStatus } from '../../../../shared/ipc/contract'
import type { AdbCandidate } from '../../platform/adbLocations'
import { parseAdbVersion } from './parseAdbVersion'
import type { RunOptions, RunResult } from './runCommand'

export type FileCheck = 'executable' | 'missing' | 'not-executable'

export interface DiscoverDeps {
  checkFile: (path: string) => Promise<FileCheck>
  run: (file: string, args: readonly string[], options: RunOptions) => Promise<RunResult>
}

const VERSION_TIMEOUT_MS = 5000
const VERSION_MAX_OUTPUT = 64 * 1024

/**
 * Tries candidates in order and selects the first one that runs and
 * identifies itself as adb. Only `adb version` is executed: it does not
 * start the adb server or touch any device.
 */
export async function discoverAdb(candidates: readonly AdbCandidate[], deps: DiscoverDeps): Promise<AdbStatus> {
  const checked: AdbCandidateResult[] = []

  for (const candidate of candidates) {
    const fileCheck = await deps.checkFile(candidate.path)
    if (fileCheck === 'missing') {
      checked.push({ ...candidate, outcome: 'not-found' })
      continue
    }
    if (fileCheck === 'not-executable') {
      checked.push({ ...candidate, outcome: 'not-executable' })
      continue
    }

    let result: RunResult
    try {
      result = await deps.run(candidate.path, ['version'], {
        timeoutMs: VERSION_TIMEOUT_MS,
        maxOutputBytes: VERSION_MAX_OUTPUT
      })
    } catch (error) {
      checked.push({ ...candidate, outcome: 'failed', detail: describeSpawnError(error) })
      continue
    }

    if (result.timedOut) {
      checked.push({ ...candidate, outcome: 'failed', detail: 'Timed out running "adb version".' })
      continue
    }
    if (result.exitCode !== 0) {
      const how = result.exitCode === null ? `was killed (${result.signal ?? 'unknown signal'})` : `exited with code ${result.exitCode}`
      checked.push({ ...candidate, outcome: 'failed', detail: `"adb version" ${how}.` })
      continue
    }

    const parsed = parseAdbVersion(result.stdout)
    if (!parsed) {
      checked.push({ ...candidate, outcome: 'not-adb', detail: 'Output did not look like adb.' })
      continue
    }

    checked.push({ ...candidate, outcome: 'selected' })
    return {
      state: 'found',
      adb: { path: candidate.path, source: candidate.source, ...parsed },
      checked
    }
  }

  return { state: 'not-found', checked }
}

function describeSpawnError(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | undefined)?.code
  switch (code) {
    case 'EACCES':
      return 'Permission denied.'
    case 'ENOENT':
      return 'File disappeared before it could be run.'
    case 'EBADARCH':
    case 'ENOEXEC':
      return 'Not built for this Mac (wrong CPU architecture or not a program).'
    default:
      return code ? `Could not run it (${code}).` : 'Could not run it.'
  }
}
