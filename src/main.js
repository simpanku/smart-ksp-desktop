import { app, BrowserWindow } from 'electron'
import { loadConfig } from './config.js'

const config = loadConfig()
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
  app.whenReady().then(createWindow)
  // No window-all-closed listener beyond macOS: Electron's default quits the app, which later installs updates.
  if (process.platform === 'darwin') app.on('window-all-closed', () => app.quit())
} else {
  app.quit()
}
