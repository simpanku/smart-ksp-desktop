import { readFile } from 'node:fs/promises'
import { dialog, Menu } from 'electron'
import { FORMATS, listPrinters, printPdf } from './printer.js'

// ponytail: temporary menu to prove paper output before the web page has its own "Tes cetak" button (plan Task 8 removes it).
const LABELS = { a4: 'A4', thermal58: 'Thermal 58 mm', thermal80: 'Thermal 80 mm' }

async function testPrint(window, format, dir) {
  try {
    const printers = await listPrinters()
    if (printers.length === 0) {
      await dialog.showMessageBox(window, { message: 'Tidak ada printer yang terpasang di PC ini.' })
      return
    }
    const buttons = [...printers.map(({ name, offline }) => (offline ? `${name} (offline)` : name)), 'Batal']
    const { response } = await dialog.showMessageBox(window, {
      message: `Cetak contoh ${LABELS[format]} ke printer mana?`,
      buttons,
      cancelId: printers.length,
      noLink: true
    })
    if (response === printers.length) return

    const bytes = await readFile(new URL(`../assets/test-${format}.pdf`, import.meta.url))
    const started = Date.now()
    await printPdf({ format, bytes, printer: printers[response].name, dir })
    await dialog.showMessageBox(window, {
      message: `Dikirim ke ${printers[response].name} dalam ${((Date.now() - started) / 1000).toFixed(1)} detik. Periksa kertasnya.`
    })
  } catch (error) {
    await dialog.showMessageBox(window, { type: 'error', message: 'Tes cetak gagal.', detail: String(error.message).slice(0, 500) })
  }
}

export function installPrintTestMenu(window, dir) {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
      { role: 'editMenu', label: 'Edit' },
      { label: 'Tampilan', submenu: [{ role: 'reload', label: 'Muat ulang' }] },
      {
        label: 'Tes cetak',
        submenu: FORMATS.map((format) => ({ label: LABELS[format], click: () => testPrint(window, format, dir) }))
      }
    ])
  )
}
