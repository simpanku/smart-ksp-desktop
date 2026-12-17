import { writeFileSync } from 'node:fs'
import { parseConfig } from '../src/config.js'

const config = parseConfig({ origin: process.env.SIMPANKU_ORIGIN, channel: process.env.SIMPANKU_CHANNEL })
writeFileSync(new URL('../src/build-config.json', import.meta.url), `${JSON.stringify(config, null, 2)}\n`)
// The origin is not printed: build logs of this repository are public.
console.log(`Konfigurasi ${config.channel} ditulis.`)
