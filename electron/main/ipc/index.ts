import { app, type IpcMain } from 'electron'
import { IpcChannel, type AppInfo } from '../../../shared/ipc/contract'
import { AppGetInfoInput } from '../../../shared/ipc/schemas'
import { createInvokeHandler } from './handle'

/** Registers every IPC handler. Called once at startup. */
export function registerIpcHandlers(
  ipcMain: IpcMain,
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
}
