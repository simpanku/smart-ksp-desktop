import { appendFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain, session } from 'electron'
import electronUpdater from 'electron-updater'
import { runClose } from './close.js'
import { loadConfig } from './config.js'
import { createConnectionLog } from './connection-log.js'
import { createHandlers, guarded, isTrustedSender } from './ipc.js'
import { installMenu } from './menu.js'
import { confine } from './navigation.js'
import { listPrinters, printPdf, sweep } from './printer.js'
import { openSettings } from './settings.js'
import { startUpdates } from './updater.js'

const config = loadConfig()
const signinUrl = `${config.origin}/signin`
const printDir = path.join(app.getPath('temp'), `${app.getName()}-print`)
const userFile = (name) => path.join(app.getPath('userData'), name)
let mainWindow = null
// True while the page has something to finish before the app closes: a running print and the sign-out.
let hasHook = false
let closing = false
let failedWhileClosing = false
let printing = 0

const isTrusted = (event) => isTrustedSender(event, mainWindow?.webContents, config.origin)

/** Cookies and cached answers may not survive the app. Printers and paper choice live elsewhere and do. */
async function clearData() {
  await session.defaultSession.clearStorageData({ storages: ['cookies'] })
  await session.defaultSession.clearCache()
}

/** The pages mark unsaved work through `beforeunload`; a synthetic event asks them without leaving the page. */
const hasDraft = () =>
  mainWindow.webContents.executeJavaScript("!window.dispatchEvent(new Event('beforeunload', { cancelable: true }))")

const askPage = () =>
  new Promise((resolve) => {
    const ready = (event) => {
      if (!isTrusted(event)) return
      ipcMain.off('desktop:close-ready', ready)
      resolve()
    }
    ipcMain.on('desktop:close-ready', ready)
    mainWindow.webContents.send('desktop:before-close')
  })

const confirmDiscard = async () => {
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    message: 'Perubahan belum disimpan. Tutup aplikasi?',
    buttons: ['Kembali', 'Tutup'],
    defaultId: 0,
    cancelId: 0
  })
  return response === 1
}

/** The page reports a failed print itself, but not in the moment it disappears. */
async function tellFailedPrint() {
  if (!failedWhileClosing && printing === 0) return
  await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    message: 'Kwitansi terakhir belum berhasil dikirim ke printer.',
    detail: 'Kwitansi sudah tercatat. Cetak lagi akan bertanda SALINAN.'
  })
}

async function printForPage(job) {
  printing += 1
  try {
    await printPdf({ ...job, dir: printDir })
  } catch (error) {
    if (closing) failedWhileClosing = true
    throw error
  } finally {
    printing -= 1
  }
}

function closeProperly(window) {
  window.on('close', async (event) => {
    event.preventDefault()
    if (closing) return
    closing = true
    failedWhileClosing = false
    closing = await runClose({ hasDraft, confirmDiscard, hasHook, askPage, clearData })
    if (!closing) return
    await tellFailedPrint()
    for (const open of BrowserWindow.getAllWindows()) open.destroy()
  })
  window.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: 'question',
      message: 'Perubahan belum disimpan. Muat ulang?',
      buttons: ['Kembali', 'Muat ulang'],
      defaultId: 0,
      cancelId: 0
    })
    // Preventing this event lets the page go.
    if (choice === 1) event.preventDefault()
  })
}

function showOfflinePage(contents) {
  contents.on('did-fail-load', (_event, code, _description, url, isMainFrame) => {
    const ABORTED = -3
    if (!isMainFrame || code === ABORTED) return
    const next = url.startsWith(`${config.origin}/`) ? url : signinUrl
    contents.loadFile(fileURLToPath(new URL('./offline.html', import.meta.url)), { query: { next } }).catch(() => {})
  })
}

function createWindow(deviceName) {
  const pass = (name, value) => `--simpanku-${name}=${encodeURIComponent(value)}`
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: config.channel === 'testing',
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      additionalArguments: [pass('origin', config.origin), pass('version', app.getVersion()), pass('device', deviceName)]
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })
  const forgetHook = () => {
    hasHook = false
  }
  mainWindow.webContents.on('did-navigate', forgetHook)
  mainWindow.webContents.on('render-process-gone', forgetHook)
  closeProperly(mainWindow)
  showOfflinePage(mainWindow.webContents)
}

function logConnection() {
  const log = createConnectionLog({ append: (line) => appendFileSync(userFile('connection.log'), line) })
  const ours = { urls: [`${config.origin}/*`] }
  session.defaultSession.webRequest.onErrorOccurred(ours, ({ error }) => log.failed(error))
  session.defaultSession.webRequest.onCompleted(ours, ({ fromCache }) => {
    if (!fromCache) log.succeeded()
  })
  app.on('quit', () => log.close())
}

async function start() {
  sweep(printDir).catch((error) => console.error('Sisa file cetak belum terhapus:', error.code ?? 'UNKNOWN'))
  confine({ appOrigin: config.origin, session: session.defaultSession, getMainWindow: () => mainWindow })
  logConnection()

  const settings = openSettings(userFile('settings.json'))
  const handlers = createHandlers({
    settings,
    printer: { listPrinters, printPdf: printForPage },
    testPdf: (format) => readFile(new URL(`../assets/test-${format}.pdf`, import.meta.url))
  })
  for (const [channel, handler] of Object.entries(handlers)) ipcMain.handle(channel, guarded(handler, isTrusted))
  ipcMain.on('desktop:close-hook', (event, active) => {
    if (isTrusted(event)) hasHook = active === true
  })

  installMenu({ ...config, getWindow: () => mainWindow })
  createWindow(settings.deviceName)
  // After a crash or a power cut the last session is still here, so it goes before the first page loads.
  await clearData().catch((error) => console.error('Sesi lama belum terhapus:', error.code ?? 'UNKNOWN'))
  // A failure shows the offline page.
  mainWindow?.loadURL(signinUrl).catch(() => {})
  startUpdates({ updater: electronUpdater.autoUpdater, channel: config.channel })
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
