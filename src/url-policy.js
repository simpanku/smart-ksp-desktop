/** The same hosts the web app accepts for payment pages (`resources/js/lib/billingPayment.js` in smart-ksp). */
export const PAYMENT_HOSTS = ['app.midtrans.com', 'app.sandbox.midtrans.com', 'passport.duitku.com', 'sandbox.duitku.com']

// Public marketing pages: the app has nothing to show there, so they lead back to the sign-in page.
const SIGNIN_PATHS = ['/pricing', '/faq', '/aplikasi-koperasi']
// Pages for people who are not signed in as staff yet: they belong in the normal browser.
const BROWSER_PATHS = ['/register', '/terms', '/member-activation', '/verify-email', '/reset-password']

const parse = (url) => {
  try {
    return new URL(url)
  } catch {
    return null
  }
}
const under = (paths, pathname) => paths.some((path) => pathname === path || pathname.startsWith(`${path}/`))
const isPayment = (origin) => PAYMENT_HOSTS.includes(parse(origin)?.host)

/**
 * Decides where an address opens: `allow` in this window, `child` in a window without `window.desktop`, `signin` back to
 * the sign-in page, `external` in the normal browser, or `deny`.
 */
export function classify({ url, kind, appOrigin, currentOrigin, referrerOrigin, isChild = false }) {
  const target = parse(url)
  if (!target) return 'deny'
  const open = kind === 'popup' ? 'child' : 'allow'

  // The receipt flow of the web opens an empty tab and then points it at the PDF.
  if (target.href === 'about:blank' || (target.protocol === 'blob:' && target.origin === appOrigin)) {
    return kind === 'popup' || isChild ? open : 'deny'
  }
  if (target.protocol !== 'blob:' && target.origin === appOrigin) {
    if (target.pathname === '/' || under(SIGNIN_PATHS, target.pathname)) return 'signin'
    return under(BROWSER_PATHS, target.pathname) ? 'external' : open
  }
  if (target.protocol !== 'https:') return 'deny'
  // A payment page may send the payer on to any bank, and the bank back again.
  if (PAYMENT_HOSTS.includes(target.host) || currentOrigin !== appOrigin || isPayment(referrerOrigin)) return open
  return 'external'
}

/**
 * Remembers that one navigation has passed a payment page. Redirects happen before any page is shown, so the window
 * still says SimpanKu while the payer is already on the way to a bank.
 */
export function followPayment() {
  let origin = ''
  const pass = (url) => {
    const next = parse(url)?.origin ?? ''
    if (isPayment(next)) origin = next
  }
  return {
    get origin() {
      return origin
    },
    started(url) {
      origin = ''
      pass(url)
    },
    redirected: pass
  }
}

/** Only SimpanKu itself gets the camera, without the microphone, and may copy text. */
export function allowsPermission({ permission, url, mediaTypes = [], appOrigin }) {
  if (parse(url)?.origin !== appOrigin) return false
  if (permission === 'media') return mediaTypes.length > 0 && mediaTypes.every((type) => type === 'video')
  return permission === 'clipboard-sanitized-write'
}
