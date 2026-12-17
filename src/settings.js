import { randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { FORMATS } from './printer.js'

const isPrinterName = (name) => typeof name === 'string' && name.length > 0 && name.length <= 260

/** Keeps only what is usable: a power cut may have left half a file, and that must not stop the app from opening. */
function read(file) {
  let raw
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    raw = null
  }
  const printers = FORMATS.filter((format) => isPrinterName(raw?.printers?.[format])).map((format) => [format, raw.printers[format]])
  return {
    deviceId: /^[0-9a-f]{8}$/.test(raw?.deviceId) ? raw.deviceId : null,
    printers: Object.fromEntries(printers)
  }
}

function write(file, data) {
  // Written aside and then renamed, so the old settings survive a power cut halfway.
  const temporary = `${file}.tmp`
  writeFileSync(temporary, JSON.stringify(data), { flush: true })
  renameSync(temporary, file)
}

function assertFormat(format) {
  if (!FORMATS.includes(format)) throw new TypeError('Format kwitansi tidak dikenal.')
}

/** The printers and the random device name of this installation. It never holds the name of the PC or of a person. */
export function openSettings(file) {
  const data = read(file)
  if (!data.deviceId) {
    data.deviceId = randomBytes(4).toString('hex')
    try {
      write(file, data)
    } catch (error) {
      console.error('Pengaturan belum tersimpan:', error.code ?? 'UNKNOWN')
    }
  }

  return {
    deviceName: `SimpanKu Desktop ${data.deviceId}`,
    getPrinter(format) {
      assertFormat(format)
      return data.printers[format] ?? null
    },
    setPrinter(format, name) {
      assertFormat(format)
      if (!isPrinterName(name)) throw new TypeError('Nama printer tidak valid.')
      const printers = { ...data.printers, [format]: name }
      write(file, { ...data, printers })
      data.printers = printers
    }
  }
}
