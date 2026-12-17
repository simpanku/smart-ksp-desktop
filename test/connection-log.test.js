import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { createConnectionLog } from '../src/connection-log.js'

const START = Date.parse('2026-12-17T03:00:00.000Z')
let lines
let clock
let log

beforeEach(() => {
  lines = []
  clock = START
  log = createConnectionLog({ append: (line) => lines.push(line), now: () => clock })
})

const entry = (seconds, code = 'ERR_INTERNET_DISCONNECTED') =>
  `${JSON.stringify({ start: '2026-12-17T03:00:00.000Z', seconds, code })}\n`

test('satu putus menjadi satu baris, dihitung dari kegagalan pertama', () => {
  log.failed('net::ERR_INTERNET_DISCONNECTED')
  clock += 30_000
  log.failed('net::ERR_TIMED_OUT')
  clock += 12_400
  log.succeeded()
  log.succeeded()
  assert.deepEqual(lines, [entry(42)])
})

test('tanpa kegagalan tidak ada yang ditulis', () => {
  log.succeeded()
  log.close()
  assert.deepEqual(lines, [])
})

test('request yang dibatalkan atau diblokir bukan putus koneksi', () => {
  for (const code of ['net::ERR_ABORTED', 'net::ERR_BLOCKED_BY_CLIENT', 'net::ERR_CACHE_MISS']) log.failed(code)
  log.succeeded()
  assert.deepEqual(lines, [])
})

test('putus yang berakhir dengan aplikasi ditutup tetap tercatat sekali', () => {
  log.failed('net::ERR_INTERNET_DISCONNECTED')
  clock += 90_000
  log.close()
  log.close()
  assert.deepEqual(lines, [entry(90)])
})

test('putus berikutnya menjadi baris baru', () => {
  log.failed('net::ERR_INTERNET_DISCONNECTED')
  log.succeeded()
  log.failed('net::ERR_NAME_NOT_RESOLVED')
  log.succeeded()
  assert.deepEqual(lines, [entry(0), entry(0, 'ERR_NAME_NOT_RESOLVED')])
})

test('catatan yang gagal ditulis tidak menjatuhkan aplikasi', () => {
  const broken = createConnectionLog({
    append: () => {
      throw new Error('disk penuh')
    },
    now: () => clock
  })
  broken.failed('net::ERR_TIMED_OUT')
  assert.doesNotThrow(() => broken.succeeded())
})
