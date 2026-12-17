import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseConfig } from '../src/config.js'

test('menerima origin https dan membuang garis miring akhir', () => {
  assert.deepEqual(parseConfig({ origin: 'https://contoh.test/', channel: 'testing' }), {
    origin: 'https://contoh.test',
    channel: 'testing'
  })
})

for (const raw of [
  null,
  {},
  { origin: 'http://contoh.test', channel: 'production' },
  { origin: 'https://a.test/jalur', channel: 'testing' },
  { origin: 'https://user:rahasia@a.test', channel: 'testing' },
  { origin: 'https://a.test', channel: 'lain' }
]) {
  test(`menolak ${JSON.stringify(raw)}`, () => {
    assert.throws(() => parseConfig(raw), /SIMPANKU_(ORIGIN|CHANNEL)/)
  })
}

test('mengizinkan http hanya untuk localhost di testing', () => {
  assert.equal(parseConfig({ origin: 'http://localhost:8000', channel: 'testing' }).origin, 'http://localhost:8000')
  assert.throws(() => parseConfig({ origin: 'http://localhost:8000', channel: 'production' }), /SIMPANKU_ORIGIN/)
})
