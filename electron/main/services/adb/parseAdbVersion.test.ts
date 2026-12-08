import { describe, expect, it } from 'vitest'
import { parseAdbVersion } from './parseAdbVersion'

describe('parseAdbVersion', () => {
  it('parses current platform-tools output', () => {
    const out = [
      'Android Debug Bridge version 1.0.41',
      'Version 36.0.0-13206524',
      'Installed as /opt/homebrew/bin/adb',
      'Running on Darwin 25.6.0 (arm64)',
      ''
    ].join('\n')
    expect(parseAdbVersion(out)).toEqual({ adbVersion: '1.0.41', platformToolsVersion: '36.0.0-13206524' })
  })

  it('handles CRLF line endings (Windows)', () => {
    const out = 'Android Debug Bridge version 1.0.41\r\nVersion 35.0.2-12147458\r\nInstalled as C:\\adb\\adb.exe\r\n'
    expect(parseAdbVersion(out)).toEqual({ adbVersion: '1.0.41', platformToolsVersion: '35.0.2-12147458' })
  })

  it('accepts old builds without a Version line', () => {
    const out = 'Android Debug Bridge version 1.0.39\nRevision 3db08f2c6889-android\n'
    expect(parseAdbVersion(out)).toEqual({ adbVersion: '1.0.39', platformToolsVersion: null })
  })

  it.each([
    ['empty output', ''],
    ['unrelated program', 'usage: adb-wrapper [options]\n'],
    ['banner not on first line', 'Warning: something\nAndroid Debug Bridge version 1.0.41\n'],
    ['malformed version', 'Android Debug Bridge version one\n']
  ])('rejects %s', (_label, out) => {
    expect(parseAdbVersion(out)).toBeNull()
  })
})
