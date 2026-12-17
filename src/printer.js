import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { promisify } from 'node:util'
import pdfToPrinter from 'pdf-to-printer'

export const FORMATS = Object.freeze(['a4', 'thermal58', 'thermal80'])

const MAX_BYTES = 5 * 1024 * 1024
const LIST_PRINTERS =
  '[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); Get-CimInstance Win32_Printer | Select-Object Name,WorkOffline | ConvertTo-Json -Compress'

const run = promisify(execFile)
const require = createRequire(import.meta.url)

/** PowerShell prints nothing for no printer, one object for one printer, and an array for several. */
export function parsePrinters(output) {
  // trim() also drops a byte-order mark, which JSON.parse refuses.
  const json = output.trim()
  if (json === '') return []
  return [JSON.parse(json)].flat().map(({ Name, WorkOffline }) => ({ name: Name, offline: WorkOffline === true }))
}

/** Electron no longer reports printer status, so the list comes from Windows itself. */
export async function listPrinters() {
  if (process.platform !== 'win32') return []
  const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', LIST_PRINTERS], {
    windowsHide: true,
    timeout: 10_000
  })
  return parsePrinters(stdout)
}

export function assertReceiptPdf(format, bytes) {
  if (!FORMATS.includes(format)) throw new TypeError('Format kwitansi tidak dikenal.')
  if (!(bytes instanceof ArrayBuffer) && !(bytes instanceof Uint8Array)) throw new TypeError('Kwitansi bukan PDF.')
  if (bytes.byteLength > MAX_BYTES) throw new RangeError('Kwitansi lebih besar dari 5 MB.')
  const buffer = bytes instanceof ArrayBuffer ? Buffer.from(bytes) : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (buffer.subarray(0, 4).toString('latin1') !== '%PDF') throw new TypeError('Kwitansi bukan PDF.')
  return buffer
}

/** An .exe cannot run from inside app.asar; electron-builder unpacks this package next to it. */
export function sumatraPath(bundle = require.resolve('pdf-to-printer')) {
  return bundle.replace('app.asar', 'app.asar.unpacked').replace(/[^\\/]+$/, 'SumatraPDF-3.4.6-32.exe')
}

const printWithSumatra = (file, options) => pdfToPrinter.print(file, { ...options, sumatraPdfPath: sumatraPath() })

/** Windows may keep a dead printer's job open forever; the teller gets an answer instead. */
async function answerWithin(milliseconds, job) {
  let timer
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Printer tidak menjawab.')), milliseconds)
  })
  try {
    return await Promise.race([job, limit])
  } finally {
    clearTimeout(timer)
  }
}

/** Resolves once Windows has accepted the document. That does not prove paper came out. */
export async function printPdf({ format, bytes, printer, dir, print = printWithSumatra, remove = rm, timeout = 60_000 }) {
  const buffer = assertReceiptPdf(format, bytes)
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${randomUUID()}.pdf`)
  try {
    await writeFile(file, buffer)
    const options = { printer, scale: 'noscale', silent: true, ...(format === 'a4' ? { paperSize: 'A4' } : {}) }
    await answerWithin(timeout, print(file, options))
  } finally {
    // Receipts carry member data. A file Windows still holds is swept at the next start; the print itself did succeed.
    await remove(file, { force: true, maxRetries: 5, retryDelay: 200 }).catch((error) => {
      console.error('File cetak belum terhapus:', error.code ?? 'UNKNOWN')
    })
  }
}

/** Removes receipts a crash may have left behind. */
export async function sweep(dir) {
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
