import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IpcChannel, type DevicesSnapshot, type DroidVaultApi } from '../../shared/ipc/contract'

/**
 * The only bridge between the renderer and the main process.
 *
 * Expose narrow, named functions only. Never expose `ipcRenderer` itself,
 * a generic `invoke(channel, ...)`, the IPC event object, or anything that
 * runs commands.
 */
const api: DroidVaultApi = {
  app: {
    getInfo: () => ipcRenderer.invoke(IpcChannel.AppGetInfo)
  },
  adb: {
    getStatus: () => ipcRenderer.invoke(IpcChannel.AdbGetStatus),
    rediscover: () => ipcRenderer.invoke(IpcChannel.AdbRediscover)
  },
  devices: {
    getSnapshot: () => ipcRenderer.invoke(IpcChannel.DevicesGetSnapshot),
    onChanged: (listener) => {
      const handler = (_event: IpcRendererEvent, snapshot: DevicesSnapshot): void => listener(snapshot)
      ipcRenderer.on(IpcChannel.DevicesChanged, handler)
      return () => {
        ipcRenderer.removeListener(IpcChannel.DevicesChanged, handler)
      }
    }
  }
}

contextBridge.exposeInMainWorld('droidvault', api)
