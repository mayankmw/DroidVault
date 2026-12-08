import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannel, type DroidVaultApi } from '../../shared/ipc/contract'

/**
 * The only bridge between the renderer and the main process.
 *
 * Expose narrow, named functions only. Never expose `ipcRenderer` itself,
 * a generic `invoke(channel, ...)`, or anything that runs commands.
 */
const api: DroidVaultApi = {
  app: {
    getInfo: () => ipcRenderer.invoke(IpcChannel.AppGetInfo)
  },
  adb: {
    getStatus: () => ipcRenderer.invoke(IpcChannel.AdbGetStatus),
    rediscover: () => ipcRenderer.invoke(IpcChannel.AdbRediscover)
  }
}

contextBridge.exposeInMainWorld('droidvault', api)
