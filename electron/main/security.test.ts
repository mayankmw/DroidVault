import { describe, expect, it } from 'vitest'
import { isAllowedRendererUrl } from './security'

describe('isAllowedRendererUrl', () => {
  describe('dev server', () => {
    const allowed = new URL('http://localhost:5173/')

    it('accepts any path on the same origin', () => {
      expect(isAllowedRendererUrl('http://localhost:5173/', allowed)).toBe(true)
      expect(isAllowedRendererUrl('http://localhost:5173/some/route?x=1#y', allowed)).toBe(true)
    })

    it('rejects other ports, hosts and schemes', () => {
      expect(isAllowedRendererUrl('http://localhost:5174/', allowed)).toBe(false)
      expect(isAllowedRendererUrl('http://127.0.0.1:5173/', allowed)).toBe(false)
      expect(isAllowedRendererUrl('https://localhost:5173/', allowed)).toBe(false)
      expect(isAllowedRendererUrl('https://example.com/', allowed)).toBe(false)
    })
  })

  describe('packaged file', () => {
    const allowed = new URL('file:///Applications/DroidVault.app/Contents/Resources/app/out/renderer/index.html')

    it('accepts our index.html, with or without hash/query', () => {
      expect(isAllowedRendererUrl(allowed.href, allowed)).toBe(true)
      expect(isAllowedRendererUrl(`${allowed.href}#/explorer`, allowed)).toBe(true)
    })

    it('rejects other local files', () => {
      expect(isAllowedRendererUrl('file:///etc/passwd', allowed)).toBe(false)
      expect(
        isAllowedRendererUrl('file:///Applications/DroidVault.app/Contents/Resources/app/out/renderer/other.html', allowed)
      ).toBe(false)
    })

    it('rejects non-file URLs', () => {
      expect(isAllowedRendererUrl('https://example.com/index.html', allowed)).toBe(false)
    })
  })

  it('rejects missing and malformed URLs', () => {
    const allowed = new URL('http://localhost:5173/')
    expect(isAllowedRendererUrl(undefined, allowed)).toBe(false)
    expect(isAllowedRendererUrl('', allowed)).toBe(false)
    expect(isAllowedRendererUrl('not a url', allowed)).toBe(false)
  })
})
