import path from 'node:path'
import { app, BrowserWindow, session } from 'electron'
import { loadConfig } from './config.js'
import { confine } from './navigation.js'
import { installPrintTestMenu } from './print-test-menu.js'
import { sweep } from './printer.js'

const config = loadConfig()
const printDir = path.join(app.getPath('temp'), `${app.getName()}-print`)
let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })
  if (config.channel === 'testing') installPrintTestMenu(mainWindow, printDir)
  mainWindow.loadURL(`${config.origin}/signin`).catch((error) => {
    // The code only: a failed URL may carry data that does not belong in a log.
    console.error('Halaman masuk gagal dimuat:', error.code ?? 'UNKNOWN')
  })
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })
  app.whenReady().then(() => {
    sweep(printDir).catch((error) => console.error('Sisa file cetak belum terhapus:', error.code ?? 'UNKNOWN'))
    confine({ appOrigin: config.origin, session: session.defaultSession, getMainWindow: () => mainWindow })
    createWindow()
  })
  // No window-all-closed listener beyond macOS: Electron's default quits the app, which later installs updates.
  if (process.platform === 'darwin') app.on('window-all-closed', () => app.quit())
} else {
  app.quit()
}
