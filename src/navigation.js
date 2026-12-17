import { app, shell } from 'electron'
import { allowsPermission, classify, followPayment } from './url-policy.js'

const CHILD_WINDOW = {
  width: 1000,
  height: 800,
  autoHideMenuBar: true,
  // No preload: a child window may show a bank or a PDF, and neither may reach the printers.
  webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: false, plugins: true }
}

function originOf(url) {
  try {
    return new URL(url).origin
  } catch {
    return ''
  }
}

/** Applies the URL policy and the permission policy to every window the app opens. */
export function confine({ appOrigin, session, getMainWindow }) {
  /** Where a page is now. An empty tab belongs to whoever opened it, and the local offline page to SimpanKu. */
  const currentOrigin = (contents) => {
    const url = contents.getURL()
    if (url.startsWith('file:')) return appOrigin
    if (url !== '' && url !== 'about:blank') return originOf(url)
    const opener = contents.opener?.origin
    return opener && opener !== 'null' ? opener : appOrigin
  }

  const isChild = (contents) => contents !== getMainWindow()?.webContents

  const toSignin = () => {
    // A failed load already shows the offline page.
    getMainWindow()
      ?.loadURL(`${appOrigin}/signin`)
      .catch(() => {})
  }

  const toBrowser = (url) => {
    shell.openExternal(new URL(url).href).catch((error) => console.error('Browser gagal dibuka:', error.code ?? 'UNKNOWN'))
  }

  const guard = (contents, comingFrom) => (details) => {
    if (!details.isMainFrame) return
    const decision = classify({
      url: details.url,
      kind: 'navigate',
      appOrigin,
      currentOrigin: currentOrigin(contents),
      referrerOrigin: comingFrom(details),
      isChild: isChild(contents)
    })
    if (decision === 'allow') return
    details.preventDefault()
    if (decision === 'external') toBrowser(details.url)
    if (decision === 'signin') toSignin()
  }

  app.on('web-contents-created', (_event, contents) => {
    const payment = followPayment()
    contents.on('did-start-navigation', ({ url, isMainFrame, isSameDocument }) => {
      if (isMainFrame && !isSameDocument) payment.started(url)
    })
    // The payment frame inside a SimpanKu page may send the whole window to a bank.
    contents.on('will-navigate', guard(contents, (details) => details.initiator?.origin))
    contents.on('will-redirect', guard(contents, () => payment.origin))
    contents.on('did-redirect-navigation', ({ url, isMainFrame }) => {
      if (isMainFrame) payment.redirected(url)
    })

    // Inertia and Vue Router change the address without a navigation, so there is nothing to prevent, only to undo.
    contents.on('did-navigate-in-page', (_inPage, url, isMainFrame) => {
      if (!isMainFrame || isChild(contents)) return
      const decision = classify({ url, kind: 'navigate', appOrigin, currentOrigin: originOf(url) })
      if (decision === 'allow') return
      if (decision === 'external') toBrowser(url)
      toSignin()
    })

    contents.setWindowOpenHandler(({ url, referrer }) => {
      const decision = classify({
        url,
        kind: 'popup',
        appOrigin,
        currentOrigin: currentOrigin(contents),
        referrerOrigin: originOf(referrer.url)
      })
      if (decision === 'child') return { action: 'allow', overrideBrowserWindowOptions: CHILD_WINDOW }
      if (decision === 'external') toBrowser(url)
      if (decision === 'signin') toSignin()
      return { action: 'deny' }
    })
  })

  session.setPermissionRequestHandler((_contents, permission, callback, details) => {
    const url = details.securityOrigin ?? details.requestingUrl
    callback(allowsPermission({ permission, url, mediaTypes: details.mediaTypes, appOrigin }))
  })
  session.setPermissionCheckHandler((_contents, permission, origin, details) =>
    allowsPermission({ permission, url: origin, mediaTypes: details.mediaType ? [details.mediaType] : [], appOrigin })
  )
}
