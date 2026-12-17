import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { assertReceiptPdf, listPrinters, parsePrinters, printPdf, sumatraPath, sweep } from '../src/printer.js'

const LIMIT = 5 * 1024 * 1024
const pdf = Buffer.from('%PDF-1.7')
let dir

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'simpanku-test-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

test('parsePrinters menangani kosong, satu objek, dan array', () => {
  assert.deepEqual(parsePrinters(''), [])
  assert.deepEqual(parsePrinters('{"Name":"Kasir é","WorkOffline":false}'), [{ name: 'Kasir é', offline: false }])
  assert.deepEqual(parsePrinters('[{"Name":"A","WorkOffline":true},{"Name":"B","WorkOffline":null}]'), [
    { name: 'A', offline: true },
    { name: 'B', offline: false }
  ])
})

test('parsePrinters mengabaikan tanda BOM dan baris baru dari PowerShell', () => {
  assert.deepEqual(parsePrinters('\uFEFF{"Name":"Kasir","WorkOffline":false}\r\n'), [{ name: 'Kasir', offline: false }])
  assert.deepEqual(parsePrinters('\uFEFF\r\n'), [])
})

test('listPrinters membaca printer Windows sungguhan', { skip: process.platform !== 'win32' }, async () => {
  const printers = await listPrinters()
  assert.ok(Array.isArray(printers))
  for (const { name, offline } of printers) {
    assert.ok(typeof name === 'string' && name.length > 0)
    assert.equal(typeof offline, 'boolean')
  }
})

test('assertReceiptPdf menerima PDF tepat di batas ukuran', () => {
  const full = Buffer.alloc(LIMIT)
  pdf.copy(full)
  assert.equal(assertReceiptPdf('thermal80', full).length, LIMIT)
})

test('assertReceiptPdf menolak format, isi, dan ukuran yang salah', () => {
  assert.throws(() => assertReceiptPdf('letter', pdf), /Format/)
  assert.throws(() => assertReceiptPdf('a4', Buffer.from('<html>')), /PDF/)
  assert.throws(() => assertReceiptPdf('a4', '%PDF-1.7'), /PDF/)
  assert.throws(() => assertReceiptPdf('a4', undefined), /PDF/)
  assert.throws(() => assertReceiptPdf('a4', Buffer.concat([pdf, Buffer.alloc(LIMIT)])), /5 MB/)
})

test('assertReceiptPdf memeriksa ArrayBuffer, bentuk yang dikirim halaman web', () => {
  const small = new TextEncoder().encode('%PDF-1.7').buffer
  assert.equal(assertReceiptPdf('a4', small).toString(), '%PDF-1.7')
  const big = new Uint8Array(LIMIT + 1)
  big.set(new TextEncoder().encode('%PDF'))
  assert.throws(() => assertReceiptPdf('a4', big.buffer), /5 MB/)
})

test('printPdf mencetak ukuran asli lalu menghapus file', async () => {
  const calls = []
  await printPdf({
    format: 'thermal58',
    bytes: pdf,
    printer: 'Kasir',
    dir,
    print: async (file, options) => calls.push([existsSync(file), options])
  })
  assert.deepEqual(calls, [[true, { printer: 'Kasir', scale: 'noscale', silent: true }]])
  assert.deepEqual(readdirSync(dir), [])
})

test('a4 mengirim paperSize A4', async () => {
  let options
  await printPdf({
    format: 'a4',
    bytes: pdf,
    printer: 'Kantor',
    dir,
    print: async (_file, value) => {
      options = value
    }
  })
  assert.deepEqual(options, { printer: 'Kantor', scale: 'noscale', silent: true, paperSize: 'A4' })
})

test('printPdf menghapus file walau cetak gagal', async () => {
  const print = async () => {
    throw new Error('gagal')
  }
  await assert.rejects(printPdf({ format: 'a4', bytes: pdf, printer: 'X', dir, print }), /gagal/)
  assert.deepEqual(readdirSync(dir), [])
})

test('kwitansi yang sudah tercetak tetap berhasil walau filenya masih terkunci', async (t) => {
  const log = t.mock.method(console, 'error', () => {})
  const remove = async () => {
    throw Object.assign(new Error('terkunci'), { code: 'EBUSY' })
  }
  await assert.doesNotReject(printPdf({ format: 'a4', bytes: pdf, printer: 'X', dir, print: async () => {}, remove }))
  assert.equal(log.mock.callCount(), 1)
})

test('printPdf menyerah saat printer tidak pernah menjawab', async () => {
  const print = () => new Promise(() => {})
  await assert.rejects(printPdf({ format: 'a4', bytes: pdf, printer: 'X', dir, print, timeout: 10 }), /menjawab/)
  assert.deepEqual(readdirSync(dir), [])
})

test('printPdf membuat folder cetak jika belum ada', async () => {
  const missing = path.join(dir, 'baru')
  await printPdf({ format: 'a4', bytes: pdf, printer: 'X', dir: missing, print: async () => {} })
  assert.deepEqual(readdirSync(missing), [])
})

test('sweep menghapus sisa file dan tidak gagal jika folder belum ada', async () => {
  writeFileSync(path.join(dir, 'sisa.pdf'), pdf)
  await sweep(dir)
  assert.equal(existsSync(dir) ? readdirSync(dir).length : 0, 0)
  await assert.doesNotReject(sweep(path.join(dir, 'tidak-ada')))
})

test('SumatraPDF diambil dari luar arsip asar, dan filenya memang ada di paket', () => {
  assert.ok(existsSync(sumatraPath()))
  assert.equal(
    sumatraPath('C:\\App\\resources\\app.asar\\node_modules\\pdf-to-printer\\dist\\bundle.js').includes('app.asar.unpacked'),
    true
  )
})
