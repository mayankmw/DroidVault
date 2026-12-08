import { describe, expect, it } from 'vitest'
import { listAdbCandidates, type AdbLocationContext } from './adbLocations'

const mac: AdbLocationContext = {
  platform: 'darwin',
  arch: 'arm64',
  homeDir: '/Users/dev',
  env: { PATH: '/usr/bin:/bin:/opt/homebrew/bin' },
  bundledRoot: '/App/Resources/adb'
}

describe('listAdbCandidates', () => {
  it('orders macOS candidates: bundled → SDK → Homebrew → PATH', () => {
    expect(listAdbCandidates(mac)).toEqual([
      { path: '/App/Resources/adb/darwin-arm64/adb', source: 'bundled' },
      { path: '/Users/dev/Library/Android/sdk/platform-tools/adb', source: 'android-sdk' },
      { path: '/opt/homebrew/bin/adb', source: 'homebrew' },
      { path: '/usr/local/bin/adb', source: 'homebrew' },
      { path: '/usr/bin/adb', source: 'path' },
      { path: '/bin/adb', source: 'path' }
      // /opt/homebrew/bin/adb from PATH is deduplicated (already listed as homebrew)
    ])
  })

  it('puts a user-configured path first', () => {
    const list = listAdbCandidates({ ...mac, userPath: '/custom/adb' })
    expect(list[0]).toEqual({ path: '/custom/adb', source: 'settings' })
  })

  it('checks ANDROID_HOME and ANDROID_SDK_ROOT before the default SDK folder', () => {
    const list = listAdbCandidates({
      ...mac,
      env: { ANDROID_HOME: '/sdk/home', ANDROID_SDK_ROOT: '/sdk/root' }
    })
    expect(list.filter((c) => c.source === 'android-sdk').map((c) => c.path)).toEqual([
      '/sdk/home/platform-tools/adb',
      '/sdk/root/platform-tools/adb',
      '/Users/dev/Library/Android/sdk/platform-tools/adb'
    ])
  })

  it('ignores relative PATH entries and relative SDK variables', () => {
    const list = listAdbCandidates({
      ...mac,
      env: { PATH: '.:bin::/usr/bin', ANDROID_HOME: 'relative/sdk' }
    })
    const paths = list.map((c) => c.path)
    expect(paths).toContain('/usr/bin/adb')
    expect(paths).not.toContain('adb')
    expect(paths).not.toContain('bin/adb')
    expect(paths).not.toContain('relative/sdk/platform-tools/adb')
  })

  it('handles a missing PATH', () => {
    const list = listAdbCandidates({ ...mac, env: {} })
    expect(list.some((c) => c.source === 'path')).toBe(false)
  })

  it('builds Windows paths with adb.exe and LOCALAPPDATA, without Homebrew', () => {
    const list = listAdbCandidates({
      platform: 'win32',
      arch: 'x64',
      homeDir: 'C:\\Users\\dev',
      env: { PATH: 'C:\\Windows\\System32;C:\\tools', LOCALAPPDATA: 'C:\\Users\\dev\\AppData\\Local' },
      bundledRoot: 'C:\\Program Files\\DroidVault\\resources\\adb'
    })
    expect(list).toEqual([
      { path: 'C:\\Program Files\\DroidVault\\resources\\adb\\win32-x64\\adb.exe', source: 'bundled' },
      { path: 'C:\\Users\\dev\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe', source: 'android-sdk' },
      { path: 'C:\\Windows\\System32\\adb.exe', source: 'path' },
      { path: 'C:\\tools\\adb.exe', source: 'path' }
    ])
  })
})
