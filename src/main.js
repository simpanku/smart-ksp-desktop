import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow, ipcMain, session } from 'electron'
import { loadConfig } from './config.js'
import { createHandlers, guarded, isTrustedSender } from './ipc.js'
import { confine } from './navigation.js'
import { listPrinters, printPdf, sweep } from './printer.js'
import { openSettings } from './settings.js'

const config = loadConfig()
const printDir = path.join(app.getPath('temp'), `${app.getName()}-print`)
let mainWindow = null

const isTrusted = (event) => isTrustedSender(event, mainWindow?.webContents, config.origin)

function createWindow(deviceName) {
  const pass = (name, value) => `--simpanku-${name}=${encodeURIComponent(value)}`
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      additionalArguments: [pass('origin', config.origin), pass('version', app.getVersion()), pass('device', deviceName)]
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })
  mainWindow.loadURL(`${config.origin}/signin`).catch((error) => {
    // The code only: a failed URL may carry data that does not belong in a log.
    console.error('Halaman masuk gagal dimuat:', error.code ?? 'UNKNOWN')
  })
}

function start() {
  sweep(printDir).catch((error) => console.error('Sisa file cetak belum terhapus:', error.code ?? 'UNKNOWN'))
  confine({ appOrigin: config.origin, session: session.defaultSession, getMainWindow: () => mainWindow })

  const settings = openSettings(path.join(app.getPath('userData'), 'settings.json'))
  const handlers = createHandlers({
    settings,
    printer: { listPrinters, printPdf: (job) => printPdf({ ...job, dir: printDir }) },
    testPdf: (format) => readFile(new URL(`../assets/test-${format}.pdf`, import.meta.url))
  })
  for (const [channel, handler] of Object.entries(handlers)) ipcMain.handle(channel, guarded(handler, isTrusted))

  createWindow(settings.deviceName)
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })
  app.whenReady().then(start)
  // No window-all-closed listener beyond macOS: Electron's default quits the app, which later installs updates.
  if (process.platform === 'darwin') app.on('window-all-closed', () => app.quit())
} else {
  app.quit()
}
