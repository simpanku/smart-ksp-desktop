const SIX_HOURS = 6 * 60 * 60 * 1000

/** Downloads a new version in the background. It is installed when the teller closes the app, never in the middle of work. */
export function startUpdates({ updater, channel, setInterval = globalThis.setInterval }) {
  if (channel !== 'production') return
  updater.autoInstallOnAppQuit = true

  const check = async () => {
    try {
      const result = await updater.checkForUpdates()
      await result?.downloadPromise
    } catch (error) {
      // No internet or no release yet: the next check tries again.
      console.error('Pembaruan belum berhasil diperiksa:', error.code ?? 'UNKNOWN')
    }
  }
  check()
  setInterval(check, SIX_HOURS)
}
