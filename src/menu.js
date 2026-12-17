import { app, dialog, Menu } from 'electron'

/** `getWindow` is the main window: a payment page has no link back, so the menu always offers one. */
export function installMenu({ origin, channel, getWindow }) {
  const about = () =>
    dialog.showMessageBox(getWindow(), { title: `Tentang ${app.getName()}`, message: `${app.getName()} ${app.getVersion()}` })

  const actions = [
    { label: 'Kembali ke SimpanKu', accelerator: 'Alt+Home', click: () => getWindow()?.loadURL(`${origin}/dashboard`).catch(() => {}) },
    { label: 'Muat ulang', accelerator: 'CmdOrCtrl+R', click: () => getWindow()?.webContents.reload() }
  ]
  const zoom = [
    { role: 'zoomIn', label: 'Perbesar' },
    { role: 'zoomOut', label: 'Perkecil' },
    { role: 'resetZoom', label: 'Ukuran normal' }
  ]
  const developer = channel === 'testing' ? [{ type: 'separator' }, { role: 'toggleDevTools', label: 'Alat pengembang' }] : []

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      // macOS is only used for development; there, copy and paste need these menus.
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' }, { role: 'editMenu' }] : []),
      { label: 'Aplikasi', submenu: [...actions, { type: 'separator' }, ...zoom, ...developer] },
      { label: 'Bantuan', submenu: [{ label: 'Tentang SimpanKu', click: about }] }
    ])
  )
}
