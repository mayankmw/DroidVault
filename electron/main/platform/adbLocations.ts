import path from 'node:path'
import type { AdbSource } from '../../../shared/ipc/contract'

export interface AdbCandidate {
  path: string
  source: AdbSource
}

export interface AdbLocationContext {
  platform: NodeJS.Platform
  arch: string
  homeDir: string
  env: Readonly<Record<string, string | undefined>>
  /** Folder holding bundled binaries as `<platform>-<arch>/adb[.exe]`. */
  bundledRoot: string
  /** Path the user configured in settings, if any. */
  userPath?: string
}

export function adbExecutableName(platform: NodeJS.Platform): string {
  return platform === 'win32' ? 'adb.exe' : 'adb'
}

/**
 * Lists where to look for adb, in priority order (spec §4.4):
 * settings → bundled → Android SDK → Homebrew (macOS) → PATH.
 *
 * Pure: it only builds paths, so it is unit-testable for every platform.
 * Relative PATH entries are skipped so a working directory can never
 * supply an "adb". Duplicates keep their first (highest-priority) entry.
 */
export function listAdbCandidates(ctx: AdbLocationContext): AdbCandidate[] {
  const p = ctx.platform === 'win32' ? path.win32 : path.posix
  const exe = adbExecutableName(ctx.platform)
  const candidates: AdbCandidate[] = []

  if (ctx.userPath) candidates.push({ path: ctx.userPath, source: 'settings' })

  candidates.push({ path: p.join(ctx.bundledRoot, `${ctx.platform}-${ctx.arch}`, exe), source: 'bundled' })

  for (const sdkRoot of androidSdkRoots(ctx, p)) {
    candidates.push({ path: p.join(sdkRoot, 'platform-tools', exe), source: 'android-sdk' })
  }

  if (ctx.platform === 'darwin') {
    candidates.push({ path: '/opt/homebrew/bin/adb', source: 'homebrew' })
    candidates.push({ path: '/usr/local/bin/adb', source: 'homebrew' })
  }

  for (const dir of (ctx.env['PATH'] ?? '').split(p.delimiter)) {
    if (dir && p.isAbsolute(dir)) candidates.push({ path: p.join(dir, exe), source: 'path' })
  }

  return dedupe(candidates, p)
}

function androidSdkRoots(ctx: AdbLocationContext, p: typeof path.posix): string[] {
  const roots: string[] = []
  for (const name of ['ANDROID_HOME', 'ANDROID_SDK_ROOT']) {
    const value = ctx.env[name]
    if (value && p.isAbsolute(value)) roots.push(value)
  }

  switch (ctx.platform) {
    case 'darwin':
      roots.push(p.join(ctx.homeDir, 'Library', 'Android', 'sdk'))
      break
    case 'win32': {
      const localAppData = ctx.env['LOCALAPPDATA']
      if (localAppData) roots.push(p.join(localAppData, 'Android', 'Sdk'))
      break
    }
    default:
      roots.push(p.join(ctx.homeDir, 'Android', 'Sdk'))
  }

  return roots
}

function dedupe(candidates: AdbCandidate[], p: typeof path.posix): AdbCandidate[] {
  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    const key = p.normalize(candidate.path)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
