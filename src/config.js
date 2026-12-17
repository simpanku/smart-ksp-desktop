import { readFileSync } from 'node:fs'

const CHANNELS = ['production', 'testing']

/** Validates the values baked into a build: which site it opens and which channel it belongs to. */
export function parseConfig(raw) {
  const channel = raw?.channel
  if (!CHANNELS.includes(channel)) {
    throw new Error('SIMPANKU_CHANNEL harus "production" atau "testing".')
  }

  let url
  try {
    url = new URL(raw.origin)
  } catch {
    throw new Error('SIMPANKU_ORIGIN harus berupa alamat lengkap, misalnya https://contoh.test.')
  }

  const isLocalTesting = channel === 'testing' && url.protocol === 'http:' && url.hostname === 'localhost'
  if (url.protocol !== 'https:' && !isLocalTesting) {
    throw new Error('SIMPANKU_ORIGIN harus memakai https.')
  }
  if (url.href !== `${url.origin}/`) {
    throw new Error('SIMPANKU_ORIGIN tidak boleh berisi akun, jalur, atau parameter.')
  }

  return { origin: url.origin, channel }
}

export function loadConfig() {
  return parseConfig(JSON.parse(readFileSync(new URL('./build-config.json', import.meta.url), 'utf8')))
}
