import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, ipcMain, session } from 'electron'
import { registerIpcHandlers } from './ipc'
import { isAllowedRendererUrl } from './security'
import { IpcChannel, type DevicesSnapshot } from '../../shared/ipc/contract'
import { createAdbService } from './services/adb'
import { createDeviceService } from './services/device'

// Sandbox every renderer process, regardless of per-window settings.
app.enableSandbox()

/**
 * Where the renderer is loaded from. The dev-server URL is honored only in
 * unpackaged builds, so a packaged app can never be pointed at a remote page.
 */
const devServerUrl = process.env['ELECTRON_RENDERER_URL']
const rendererUrl =
  !app.isPackaged && devServerUrl
    ? new URL(devServerUrl)
    : pathToFileURL(join(__dirname, '../renderer/index.html'))

const isTrustedSender = (url: string | undefined): boolean => isAllowedRendererUrl(url, rendererUrl)

/** Pushes device updates to our own windows only. */
function broadcastDevices(snapshot: DevicesSnapshot): void {
  for (const window of BrowserWindow.getAllWindows()) {
    const contents = window.webContents
    if (!contents.isDestroyed() && isTrustedSender(contents.getURL())) {
      contents.send(IpcChannel.DevicesChanged, snapshot)
    }
  }
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 800,
    minHeight: 500,
    title: 'DroidVault',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false
    }
  })

  window.once('ready-to-show', () => window.show())

  if (rendererUrl.protocol === 'file:') {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  } else {
    void window.loadURL(rendererUrl.href)
  }

  return window
}

// Lock down every web contents the app ever creates.
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event, url) => {
    if (!isTrustedSender(url)) event.preventDefault()
  })
  contents.on('will-redirect', (event, url) => {
    if (!isTrustedSender(url)) event.preventDefault()
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
})

void app.whenReady().then(() => {
  // DroidVault needs no web permissions (camera, notifications, etc.).
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false)
  )
  session.defaultSession.setPermissionCheckHandler(() => false)

  const adb = createAdbService()
  const devices = createDeviceService(adb, broadcastDevices)
  registerIpcHandlers(ipcMain, { adb, devices }, isTrustedSender)
  createMainWindow()
  devices.start()

  // Stop our tracker process on quit. The adb server itself is left
  // running because other tools (Android Studio, a terminal) may share it.
  app.on('will-quit', () => devices.stop())

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
