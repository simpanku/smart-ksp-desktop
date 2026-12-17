import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allowsPermission, classify, followPayment, PAYMENT_HOSTS } from '../src/url-policy.js'

const app = 'https://app.test'
const midtrans = 'https://app.midtrans.com'
const duitku = 'https://passport.duitku.com'

const CASES = [
  ['https://app.test/dashboard', 'navigate', {}, 'allow'],
  ['https://app.test/forgot-password', 'navigate', {}, 'allow'],
  ['https://app.test/', 'navigate', {}, 'signin'],
  ['https://app.test/pricing', 'navigate', {}, 'signin'],
  ['https://app.test/faq', 'popup', {}, 'signin'],
  ['https://app.test/aplikasi-koperasi/simpan-pinjam', 'navigate', {}, 'signin'],
  ['https://app.test/register', 'navigate', {}, 'external'],
  ['https://app.test/register/verify?claim=x', 'navigate', {}, 'external'],
  ['https://app.test/member-activation', 'navigate', {}, 'external'],
  ['https://app.test/verify-email', 'navigate', {}, 'external'],
  ['https://app.test/reset-password/abc', 'navigate', {}, 'external'],
  ['https://app.test/terms', 'popup', {}, 'external'],
  ['https://app.test/termsx', 'navigate', {}, 'allow'],
  ['https://app.test/public/membership/invoices/1', 'popup', {}, 'child'],
  ['about:blank', 'popup', {}, 'child'],
  ['blob:https://app.test/uuid', 'popup', {}, 'child'],
  ['blob:https://app.test/uuid', 'navigate', { isChild: true }, 'allow'],
  ['blob:https://app.test/uuid', 'navigate', {}, 'deny'],
  ['blob:https://jahat.test/uuid', 'popup', {}, 'deny'],
  ['blob:https://jahat.test/uuid', 'navigate', { isChild: true }, 'deny'],
  ['https://passport.duitku.com/pay', 'navigate', {}, 'allow'],
  ['https://app.test/langganan', 'navigate', { currentOrigin: duitku }, 'allow'],
  ['https://app.test.jahat.test/', 'navigate', {}, 'external'],
  ['https://app.test@jahat.test/', 'navigate', {}, 'external'],
  ['https://app.test:8443/dashboard', 'navigate', {}, 'external'],
  ['https://app.midtrans.com/snap/v4', 'navigate', {}, 'allow'],
  ['https://app.midtrans.com.jahat.test/', 'navigate', {}, 'external'],
  ['https://bank.test/3ds', 'navigate', { currentOrigin: midtrans }, 'allow'],
  ['https://bank.test/3ds', 'popup', { referrerOrigin: midtrans }, 'child'],
  ['https://bank.test/3ds', 'navigate', {}, 'external'],
  ['https://wa.me/62812', 'popup', {}, 'external'],
  ['http://app.test/', 'navigate', {}, 'deny'],
  ['http://bank.test/', 'navigate', { currentOrigin: midtrans }, 'deny'],
  ['javascript:alert(1)', 'popup', {}, 'deny'],
  ['file:///C:/x', 'popup', {}, 'deny'],
  ['ms-settings:', 'popup', {}, 'deny'],
  ['data:text/html,x', 'popup', {}, 'deny'],
  ['bukan alamat', 'popup', {}, 'deny']
]

for (const [url, kind, context, expected] of CASES) {
  test(`${kind} ${url} ${JSON.stringify(context)} -> ${expected}`, () => {
    assert.equal(classify({ url, kind, appOrigin: app, currentOrigin: app, ...context }), expected)
  })
}

test('server lokal memakai http', () => {
  const local = 'http://localhost:8000'
  assert.equal(classify({ url: `${local}/dashboard`, kind: 'navigate', appOrigin: local, currentOrigin: local }), 'allow')
})

test('pengalihan dari halaman pembayaran ke bank tetap di aplikasi', () => {
  const trail = followPayment()
  const redirect = (url) => {
    const decision = classify({ url, kind: 'navigate', appOrigin: app, currentOrigin: app, referrerOrigin: trail.origin })
    trail.redirected(url)
    return decision
  }
  trail.started('https://passport.duitku.com/pay')
  assert.equal(redirect('https://bank.test/3ds'), 'allow')
  assert.equal(redirect('https://otp.test/kode'), 'allow')
  trail.started('https://app.test/dashboard')
  assert.equal(redirect('https://lain.test/'), 'external')
  trail.started('https://app.test/langganan/bayar')
  assert.equal(redirect('https://app.midtrans.com/snap'), 'allow')
  assert.equal(redirect('https://bank.test/3ds'), 'allow')
})

test('host pembayaran sama dengan daftar di web', () => {
  assert.deepEqual(PAYMENT_HOSTS, [
    'app.midtrans.com',
    'app.sandbox.midtrans.com',
    'passport.duitku.com',
    'sandbox.duitku.com'
  ])
})

const PERMISSIONS = [
  ['media', 'https://app.test/', ['video'], true],
  ['media', 'https://app.test', ['video'], true],
  ['media', 'https://app.test/', ['video', 'audio'], false],
  ['media', 'https://app.test/', ['audio'], false],
  ['media', 'https://app.test/', [], false],
  ['media', 'https://app.midtrans.com/', ['video'], false],
  ['clipboard-sanitized-write', 'https://app.test/', undefined, true],
  ['clipboard-read', 'https://app.test/', undefined, false],
  ['clipboard-sanitized-write', 'https://jahat.test/', undefined, false],
  ['geolocation', 'https://app.test/', undefined, false],
  ['media', '', ['video'], false]
]

for (const [permission, url, mediaTypes, expected] of PERMISSIONS) {
  test(`izin ${permission} ${JSON.stringify(mediaTypes)} untuk ${url || 'origin kosong'}: ${expected}`, () => {
    assert.equal(allowsPermission({ permission, url, mediaTypes, appOrigin: app }), expected)
  })
}
