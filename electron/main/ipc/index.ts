import { app, type IpcMain } from 'electron'
import { IpcChannel, type AppInfo } from '../../../shared/ipc/contract'
import { AdbGetStatusInput, AdbRediscoverInput, AppGetInfoInput } from '../../../shared/ipc/schemas'
import type { AdbService } from '../services/adb'
import { createInvokeHandler } from './handle'

export interface Services {
  adb: AdbService
}

/** Registers every IPC handler. Called once at startup. */
export function registerIpcHandlers(
  ipcMain: IpcMain,
  services: Services,
  isTrustedSender: (url: string | undefined) => boolean
): void {
  ipcMain.handle(
    IpcChannel.AppGetInfo,
    createInvokeHandler({
      channel: IpcChannel.AppGetInfo,
      input: AppGetInfoInput,
      isTrustedSender,
      handler: (): AppInfo => ({
        appVersion: app.getVersion(),
        electronVersion: process.versions.electron,
        chromeVersion: process.versions.chrome,
        nodeVersion: process.versions.node,
        platform: process.platform,
        arch: process.arch
      })
    })
  )

  ipcMain.handle(
    IpcChannel.AdbGetStatus,
    createInvokeHandler({
      channel: IpcChannel.AdbGetStatus,
      input: AdbGetStatusInput,
      isTrustedSender,
      handler: () => services.adb.getStatus()
    })
  )

  ipcMain.handle(
    IpcChannel.AdbRediscover,
    createInvokeHandler({
      channel: IpcChannel.AdbRediscover,
      input: AdbRediscoverInput,
      isTrustedSender,
      handler: () => services.adb.rediscover()
    })
  )
}
