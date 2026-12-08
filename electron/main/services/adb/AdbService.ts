import type { AdbStatus } from '../../../../shared/ipc/contract'

/**
 * Owns the selected adb executable. Discovery runs once, lazily, and is
 * shared by concurrent callers; `rediscover` replaces the cached result.
 */
export class AdbService {
  private status: Promise<AdbStatus> | null = null

  constructor(private readonly locate: () => Promise<AdbStatus>) {}

  getStatus(): Promise<AdbStatus> {
    this.status ??= this.start()
    return this.status
  }

  rediscover(): Promise<AdbStatus> {
    this.status = this.start()
    return this.status
  }

  /** Path of the adb to run, or null if none was found. */
  async getExecutable(): Promise<string | null> {
    const status = await this.getStatus()
    return status.state === 'found' ? status.adb.path : null
  }

  private start(): Promise<AdbStatus> {
    const attempt = this.locate().catch((error: unknown) => {
      // Don't cache a failure; the next call retries.
      if (this.status === attempt) this.status = null
      throw error
    })
    return attempt
  }
}
