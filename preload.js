const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("receiptPrinter", {
  hasPrinter: () => ipcRenderer.invoke("check-printers"),
  print: (contentHeightMicrons) =>
    ipcRenderer.invoke("print-receipt", contentHeightMicrons),
  cut: (cutMode = "partial") =>
    ipcRenderer.invoke("cut-paper", cutMode),
});

contextBridge.exposeInMainWorld("systemControl", {
  shutdown: () => ipcRenderer.invoke("shutdown-system"),
});

contextBridge.exposeInMainWorld("appStats", {
  load: () => ipcRenderer.invoke("admin-data-load"),
  save: (payload) => ipcRenderer.invoke("admin-data-save", payload),
  getDataPath: () => ipcRenderer.invoke("admin-data-path"),
  export: () => ipcRenderer.invoke("admin-data-export"),
});

contextBridge.exposeInMainWorld("electionCatalog", {
  discover: () => ipcRenderer.invoke("discover-elections"),
});