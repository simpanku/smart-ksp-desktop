/** Runs one step of the shutdown. A step that fails or hangs must never keep the window open. */
async function within(step, milliseconds) {
  let timer
  const limit = new Promise((resolve) => {
    timer = setTimeout(resolve, milliseconds)
  })
  try {
    return await Promise.race([step(), limit])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Asks about unsaved work, lets the page finish its print and sign out, then removes the session from this PC.
 * Returns false when the user chose to go back.
 */
export async function runClose({
  hasDraft,
  confirmDiscard,
  hasHook,
  askPage,
  clearData,
  draftTimeout = 1_000,
  limit = 20_000
}) {
  if ((await within(hasDraft, draftTimeout)) === true && !(await confirmDiscard())) return false
  if (hasHook) await within(askPage, limit)
  await within(clearData, limit)
  return true
}
