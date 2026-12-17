import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { createHandlers, guarded, isTrustedSender } from '../src/ipc.js'

const app = 'https://app.test'
const mainFrame = { origin: app }
const contents = { mainFrame }

test('isTrustedSender hanya menerima frame utama ber-origin aplikasi', () => {
  assert.equal(isTrustedSender({ sender: contents, senderFrame: mainFrame }, contents, app), true)
  assert.equal(isTrustedSender({ sender: { mainFrame }, senderFrame: mainFrame }, contents, app), false)
  assert.equal(isTrustedSender({ sender: contents, senderFrame: { origin: app } }, contents, app), false)
  assert.equal(isTrustedSender({ sender: contents, senderFrame: null }, contents, app), false)
  assert.equal(isTrustedSender({ sender: contents, senderFrame: mainFrame }, undefined, app), false)
  const payment = { origin: 'https://app.midtrans.com' }
  assert.equal(isTrustedSender({ sender: { mainFrame: payment }, senderFrame: payment }, { mainFrame: payment }, app), false)
  const onPayment = { mainFrame: payment }
  assert.equal(isTrustedSender({ sender: onPayment, senderFrame: payment }, onPayment, app), false)
})

const setup = ({ saved = 'Kasir', printPdf = async () => {} } = {}) => {
  const printer = { listPrinters: mock.fn(async () => [{ name: 'Kasir', offline: false }]), printPdf: mock.fn(printPdf) }
  const settings = { getPrinter: mock.fn(() => saved), setPrinter: mock.fn() }
  const handlers = createHandlers({ settings, printer, testPdf: async (format) => Buffer.from(`%PDF ${format}`) })
  return { printer, settings, handlers }
}

test('print-receipt mengirim ke printer tersimpan', async () => {
  const { handlers, printer } = setup()
  const bytes = new ArrayBuffer(4)
  await handlers['desktop:print-receipt']('thermal80', bytes)
  assert.deepEqual(printer.printPdf.mock.calls[0].arguments, [{ format: 'thermal80', bytes, printer: 'Kasir' }])
})

test('tanpa printer tersimpan tidak ada yang dicetak', async () => {
  const { handlers, printer } = setup({ saved: null })
  await assert.rejects(handlers['desktop:print-receipt']('a4', new ArrayBuffer(4)), /printer/)
  await assert.rejects(handlers['desktop:print-test']('a4'), /printer/)
  assert.equal(printer.printPdf.mock.callCount(), 0)
})

test('print-receipt selesai setelah printPdf selesai', async () => {
  let finish
  const { handlers } = setup({ printPdf: () => new Promise((resolve) => (finish = resolve)) })
  let done = false
  const job = handlers['desktop:print-receipt']('a4', new ArrayBuffer(4)).then(() => (done = true))
  await new Promise(setImmediate)
  assert.equal(done, false)
  finish()
  await job
  assert.equal(done, true)
})

test('print-receipt gagal saat printPdf gagal', async () => {
  const { handlers } = setup({ printPdf: async () => Promise.reject(new Error('spooler')) })
  await assert.rejects(handlers['desktop:print-receipt']('a4', new ArrayBuffer(4)))
})

test('print-test mencetak contoh bawaan', async () => {
  const { handlers, printer } = setup()
  await handlers['desktop:print-test']('thermal58')
  assert.equal(printer.printPdf.mock.calls[0].arguments[0].bytes.toString(), '%PDF thermal58')
})

test('guarded menolak pengirim asing sebelum handler berjalan', async () => {
  const handler = mock.fn()
  await assert.rejects(guarded(handler, () => false)({}, 'a4'), /ditolak/)
  assert.equal(handler.mock.callCount(), 0)
})

test('guarded tidak membocorkan path atau nama file ke halaman web', async (t) => {
  const log = t.mock.method(console, 'error', () => {})
  const failing = async () => {
    throw Object.assign(new Error('EBUSY C:\\Users\\Budi\\kwitansi.pdf'), { code: 'EBUSY' })
  }
  await assert.rejects(guarded(failing, () => true)({}), (error) => {
    assert.equal(error.message, 'Perintah aplikasi gagal.')
    assert.equal(error.cause, undefined)
    return true
  })
  assert.equal(JSON.stringify(log.mock.calls.map((call) => call.arguments)).includes('Budi'), false)
})

test('guarded meneruskan argumen dan hasil', async () => {
  assert.deepEqual(await guarded(async (...args) => args, () => true)({}, 'a4', 'Kasir'), ['a4', 'Kasir'])
})
