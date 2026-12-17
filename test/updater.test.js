import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { startUpdates } from '../src/updater.js'

const setup = (checkForUpdates = async () => null) => ({
  updater: { checkForUpdates: mock.fn(checkForUpdates), quitAndInstall: mock.fn(), on: mock.fn(), autoInstallOnAppQuit: false },
  setInterval: mock.fn()
})

test('build testing tidak pernah mencari pembaruan', () => {
  const { updater, setInterval } = setup()
  startUpdates({ updater, channel: 'testing', setInterval })
  assert.equal(updater.checkForUpdates.mock.callCount(), 0)
  assert.equal(setInterval.mock.callCount(), 0)
})

test('production mencari saat mulai dan setiap 6 jam, lalu memasang saat ditutup', () => {
  const { updater, setInterval } = setup()
  startUpdates({ updater, channel: 'production', setInterval })
  assert.equal(updater.checkForUpdates.mock.callCount(), 1)
  const [again, delay] = setInterval.mock.calls[0].arguments
  assert.equal(delay, 6 * 60 * 60 * 1000)
  again()
  assert.equal(updater.checkForUpdates.mock.callCount(), 2)
  assert.equal(updater.autoInstallOnAppQuit, true)
  assert.equal(updater.quitAndInstall.mock.callCount(), 0)
})

const failures = {
  'pencarian gagal': async () => Promise.reject(Object.assign(new Error('x'), { code: 'ERR_UPDATER' })),
  'unduhan gagal': async () => ({ downloadPromise: Promise.reject(new Error('putus')) })
}
for (const [name, checkForUpdates] of Object.entries(failures)) {
  test(`${name} tidak menjatuhkan aplikasi`, async (t) => {
    const log = t.mock.method(console, 'error', () => {})
    const { updater, setInterval } = setup(checkForUpdates)
    startUpdates({ updater, channel: 'production', setInterval })
    await new Promise(setImmediate)
    assert.equal(log.mock.callCount(), 1)
  })
}
