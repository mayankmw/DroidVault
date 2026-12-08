import { constants } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { app } from 'electron'
import { listAdbCandidates } from '../../platform/adbLocations'
import { AdbService } from './AdbService'
import { discoverAdb, type FileCheck } from './discoverAdb'
import { runCommand } from './runCommand'

export { AdbService }

/** Folder holding bundled adb binaries as `<platform>-<arch>/adb`. */
function bundledAdbRoot(): string {
  return app.isPackaged ? join(process.resourcesPath, 'adb') : join(app.getAppPath(), 'resources', 'adb')
}

async function checkFile(path: string): Promise<FileCheck> {
  try {
    const info = await stat(path)
    if (!info.isFile()) return 'not-executable'
    await access(path, constants.X_OK)
    return 'executable'
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'not-executable'
  }
}

export function createAdbService(): AdbService {
  return new AdbService(() =>
    discoverAdb(
      listAdbCandidates({
        platform: process.platform,
        arch: process.arch,
        homeDir: homedir(),
        env: process.env,
        bundledRoot: bundledAdbRoot()
        // userPath: wired up when the settings service exists.
      }),
      { checkFile, run: runCommand }
    )
  )
}
