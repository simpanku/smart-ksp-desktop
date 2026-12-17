// The app or the user stopped these, not the network.
const NOT_A_DISCONNECT = /^ERR_(ABORTED|BLOCKED_|CACHE_|FILE_)/

/**
 * Turns failed requests into one line per disconnect: when it began, how long it lasted, and the error code.
 * It never sees an address.
 */
export function createConnectionLog({ append, now = Date.now }) {
  let down = null

  const finish = () => {
    if (!down) return
    const { start, code } = down
    down = null
    try {
      append(`${JSON.stringify({ start: new Date(start).toISOString(), seconds: Math.round((now() - start) / 1000), code })}\n`)
    } catch (error) {
      console.error('Log koneksi gagal ditulis:', error.code ?? 'UNKNOWN')
    }
  }

  return {
    failed(error) {
      const code = error.replace(/^net::/, '')
      if (!down && !NOT_A_DISCONNECT.test(code)) down = { start: now(), code }
    },
    succeeded: finish,
    close: finish
  }
}
