const { contextBridge, ipcRenderer } = require('electron')

const argument = (name) => {
  const prefix = `--simpanku-${name}=`
  const found = process.argv.find((value) => value.startsWith(prefix))
  return found && decodeURIComponent(found.slice(prefix.length))
}

const origin = argument('origin')

// The main window also shows payment and bank pages. Those never get the bridge.
if (origin && location.origin === origin) {
  const closeCallbacks = new Set()
  ipcRenderer.on('desktop:before-close', async () => {
    await Promise.allSettled([...closeCallbacks].map((callback) => callback()))
    ipcRenderer.send('desktop:close-ready')
  })

  contextBridge.exposeInMainWorld('desktop', {
    version: argument('version'),
    deviceName: argument('device'),
    listPrinters: () => ipcRenderer.invoke('desktop:list-printers'),
    getPrinter: (format) => ipcRenderer.invoke('desktop:get-printer', format),
    setPrinter: (format, name) => ipcRenderer.invoke('desktop:set-printer', format, name),
    printReceipt: (format, bytes) => ipcRenderer.invoke('desktop:print-receipt', format, bytes),
    printTest: (format) => ipcRenderer.invoke('desktop:print-test', format),
    onBeforeClose: (callback) => {
      closeCallbacks.add(callback)
      ipcRenderer.send('desktop:close-hook', true)
      return () => {
        closeCallbacks.delete(callback)
        ipcRenderer.send('desktop:close-hook', closeCallbacks.size > 0)
      }
    }
  })
}
