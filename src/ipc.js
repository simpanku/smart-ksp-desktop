/** Only the top page of the main window, and only while it shows SimpanKu, may use the printers. */
export function isTrustedSender(event, mainContents, appOrigin) {
  return (
    Boolean(mainContents && event.senderFrame) &&
    event.sender === mainContents &&
    event.senderFrame === mainContents.mainFrame &&
    event.senderFrame.origin === appOrigin
  )
}

/** Checks the sender first, and keeps file paths and system messages away from the page and the log. */
export const guarded =
  (handler, isTrusted) =>
  async (event, ...args) => {
    if (!isTrusted(event)) throw new Error('Permintaan ditolak.')
    try {
      return await handler(...args)
    } catch (error) {
      console.error('Perintah aplikasi gagal:', error.code ?? error.name)
      throw new Error('Perintah aplikasi gagal.')
    }
  }

/** What the SimpanKu page may ask for, by channel name. */
export function createHandlers({ settings, printer, testPdf }) {
  const print = async (format, bytes) => {
    const name = settings.getPrinter(format)
    if (!name) throw new Error('Belum ada printer untuk format ini.')
    await printer.printPdf({ format, bytes, printer: name })
  }

  return {
    'desktop:list-printers': async () => printer.listPrinters(),
    'desktop:get-printer': async (format) => settings.getPrinter(format),
    'desktop:set-printer': async (format, name) => settings.setPrinter(format, name),
    'desktop:print-receipt': print,
    'desktop:print-test': async (format) => print(format, await testPdf(format))
  }
}
