import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { openSettings } from '../src/settings.js'

let dir
let file

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'simpanku-settings-'))
  file = path.join(dir, 'settings.json')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

test('nama perangkat acak dan tetap sama setelah dibuka ulang', () => {
  const { deviceName } = openSettings(file)
  assert.match(deviceName, /^SimpanKu Desktop [0-9a-f]{8}$/)
  assert.equal(openSettings(file).deviceName, deviceName)
})

test('printer disimpan per format', () => {
  const settings = openSettings(file)
  assert.equal(settings.getPrinter('thermal80'), null)
  settings.setPrinter('thermal80', 'Kasir é')
  assert.equal(openSettings(file).getPrinter('thermal80'), 'Kasir é')
  assert.equal(openSettings(file).getPrinter('a4'), null)
})

for (const broken of ['{"pri', '[]', 'null', '', '{"deviceId":5,"printers":{"a4":7,"letter":"X"}}', '{"printers":[]}']) {
  test(`file rusak ${JSON.stringify(broken)} tidak membuat aplikasi gagal dibuka`, () => {
    writeFileSync(file, broken)
    const settings = openSettings(file)
    assert.match(settings.deviceName, /^SimpanKu Desktop [0-9a-f]{8}$/)
    assert.equal(settings.getPrinter('a4'), null)
    settings.setPrinter('a4', 'Kantor')
    assert.equal(openSettings(file).getPrinter('a4'), 'Kantor')
  })
}

test('tidak meninggalkan file sementara', () => {
  openSettings(file).setPrinter('a4', 'Kantor')
  assert.deepEqual(readdirSync(dir), ['settings.json'])
})

test('menolak format dan nama printer yang salah', () => {
  const settings = openSettings(file)
  assert.throws(() => settings.setPrinter('letter', 'X'), /Format/)
  assert.throws(() => settings.getPrinter('__proto__'), /Format/)
  for (const name of ['', 5, null, 'x'.repeat(261)]) assert.throws(() => settings.setPrinter('a4', name), /printer/)
})

test('aplikasi tetap terbuka saat folder pengaturan tidak bisa ditulis', () => {
  writeFileSync(path.join(dir, 'bukan-folder'), '')
  const settings = openSettings(path.join(dir, 'bukan-folder', 'settings.json'))
  assert.match(settings.deviceName, /^SimpanKu Desktop/)
  assert.throws(() => settings.setPrinter('a4', 'Kantor'))
})
