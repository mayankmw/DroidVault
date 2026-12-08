import { describe, expect, it, vi } from 'vitest'
import type { AdbStatus } from '../../../../shared/ipc/contract'
import { AdbService } from './AdbService'

const found: AdbStatus = {
  state: 'found',
  adb: { path: '/opt/homebrew/bin/adb', source: 'homebrew', adbVersion: '1.0.41', platformToolsVersion: null },
  checked: []
}
const notFound: AdbStatus = { state: 'not-found', checked: [] }

describe('AdbService', () => {
  it('runs discovery once and shares it between concurrent callers', async () => {
    const locate = vi.fn(async () => found)
    const service = new AdbService(locate)
    const [a, b] = await Promise.all([service.getStatus(), service.getStatus()])
    expect(a).toBe(found)
    expect(b).toBe(found)
    expect(locate).toHaveBeenCalledOnce()
  })

  it('rediscover replaces the cached result', async () => {
    const locate = vi.fn<() => Promise<AdbStatus>>().mockResolvedValueOnce(notFound).mockResolvedValueOnce(found)
    const service = new AdbService(locate)
    expect(await service.getExecutable()).toBeNull()
    await service.rediscover()
    expect(await service.getExecutable()).toBe('/opt/homebrew/bin/adb')
  })

  it('does not cache a discovery error', async () => {
    const locate = vi.fn<() => Promise<AdbStatus>>().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(found)
    const service = new AdbService(locate)
    await expect(service.getStatus()).rejects.toThrow('boom')
    await expect(service.getStatus()).resolves.toBe(found)
    expect(locate).toHaveBeenCalledTimes(2)
  })
})
