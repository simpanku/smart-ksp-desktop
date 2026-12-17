import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { runClose } from '../src/close.js'

const never = () => new Promise(() => {})
const setup = (overrides = {}) => {
  const order = []
  const step = (name, run) => mock.fn(async () => {
    order.push(name)
    return run()
  })
  return {
    order,
    hasHook: true,
    hasDraft: mock.fn(overrides.hasDraft ?? (async () => false)),
    confirmDiscard: step('confirm', overrides.confirmDiscard ?? (() => true)),
    askPage: step('page', overrides.askPage ?? (() => undefined)),
    clearData: step('clear', overrides.clearData ?? (() => undefined)),
    draftTimeout: 10,
    limit: 20
  }
}

test('tanpa draf: halaman selesai dulu, lalu data dihapus', async () => {
  const job = setup()
  assert.equal(await runClose(job), true)
  assert.deepEqual(job.order, ['page', 'clear'])
})

test('draf yang ingin disimpan membatalkan penutupan', async () => {
  const job = setup({ hasDraft: async () => true, confirmDiscard: () => false })
  assert.equal(await runClose(job), false)
  assert.deepEqual(job.order, ['confirm'])
})

test('draf yang dibuang tetap melewati halaman dan penghapusan', async () => {
  const job = setup({ hasDraft: async () => true })
  assert.equal(await runClose(job), true)
  assert.deepEqual(job.order, ['confirm', 'page', 'clear'])
})

test('halaman yang macet dianggap tanpa draf', async () => {
  const job = setup({ hasDraft: never })
  assert.equal(await runClose(job), true)
  assert.equal(job.confirmDiscard.mock.callCount(), 0)
})

for (const [name, askPage] of [['gagal', () => Promise.reject(new Error('x'))], ['tidak pernah selesai', never]]) {
  test(`data tetap dihapus saat halaman ${name}`, async () => {
    const job = setup({ askPage })
    assert.equal(await runClose(job), true)
    assert.equal(job.clearData.mock.callCount(), 1)
  })
}

test('tanpa hook halaman tidak ditanya', async () => {
  const job = { ...setup(), hasHook: false }
  assert.equal(await runClose(job), true)
  assert.deepEqual(job.order, ['clear'])
})

for (const [name, clearData] of [['gagal', () => Promise.reject(new Error('x'))], ['macet', never]]) {
  test(`aplikasi tetap tertutup saat penghapusan ${name}`, async () => {
    assert.equal(await runClose(setup({ clearData })), true)
  })
}
