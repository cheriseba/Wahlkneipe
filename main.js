const { app, BrowserWindow, ipcMain } = require("electron");
const { exec } = require("child_process");
const fs = require("fs/promises");
const path = require("path");
const printConfig = require("./print-config.json");
const escpos = require("escpos");
const EscposPrinter = escpos.Printer;
const USB = require("escpos-usb");

let mainWindow;

const ADMIN_DATA_FILE_NAME = "wahlkneipe-admin-data.json";
const ADMIN_EXPORT_FILE_NAME = "wahlkneipe-admin-data-export.json";
const ADMIN_EXPORT_DIRECTORY_NAME = "admin-exports";
const ADMIN_EXPORT_PREFIX = "Data_";
const LOCAL_RUNTIME_DATA_DIRECTORY = "runtime-data";
const ELECTIONS_DIRECTORY_NAME = "Wahlen";

let activeSessionExportPath = null;

async function discoverElections() {
  const electionsDirectory = path.join(__dirname, "Data", ELECTIONS_DIRECTORY_NAME);
  const entries = await fs.readdir(electionsDirectory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      id: entry.name.toLowerCase().replace(/[^a-z0-9]/g, ""),
      folderName: entry.name,
      name: entry.name.replace(/[_-]+/g, " "),
      dataPath: `Data/${ELECTIONS_DIRECTORY_NAME}/${entry.name}/`,
    }))
    .sort((first, second) => first.name.localeCompare(second.name, "de"));
}

function getAdminDataPath() {
  const directoryPath = path.join(__dirname, LOCAL_RUNTIME_DATA_DIRECTORY);
  return path.join(directoryPath, ADMIN_DATA_FILE_NAME);
}

function formatExportTimestamp(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${year}-${month}-${day}_${hours}-${minutes}-${seconds}`;
}

async function ensureAdminExportDirectory() {
  const directoryPath = path.join(__dirname, ADMIN_EXPORT_DIRECTORY_NAME);
  await fs.mkdir(directoryPath, { recursive: true });
  return directoryPath;
}

async function createSessionExportFile() {
  const exportDirectory = await ensureAdminExportDirectory();
  const timestamp = formatExportTimestamp(new Date());
  const exportFilePath = path.join(exportDirectory, `${ADMIN_EXPORT_PREFIX}${timestamp}.json`);
  activeSessionExportPath = exportFilePath;

  try {
    await fs.access(exportFilePath);
    return exportFilePath;
  } catch (_error) {
    const source = await ensureAdminDataFile();
    const payload = await fs.readFile(source, "utf8");
    await fs.writeFile(exportFilePath, payload, "utf8");
    return exportFilePath;
  }
}

async function updateSessionExportFile(payload = null) {
  if (!activeSessionExportPath) {
    await createSessionExportFile();
  }

  const sourceData = payload && typeof payload === "object" ? payload : await loadAdminData();
  await fs.mkdir(path.dirname(activeSessionExportPath), { recursive: true });
  await fs.writeFile(activeSessionExportPath, JSON.stringify(sourceData, null, 2), "utf8");
  return activeSessionExportPath;
}

function createDefaultAdminData() {
  return {
    meta: {
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    receiptRoll: {
      capacity: 800,
      count: 0,
      resets: 0,
      lastResetAt: null,
    },
    games: {
      totalValid: 0,
      byVariant: {},
      invalid: {
        aborted: 0,
        testMode: 0,
      },
      byElection: {},
    },
  };
}

async function ensureAdminDataFile() {
  const filePath = getAdminDataPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.access(filePath);
  } catch (_error) {
    const defaultData = createDefaultAdminData();
    await fs.writeFile(filePath, JSON.stringify(defaultData, null, 2), "utf8");
  }
  return filePath;
}

async function loadAdminData() {
  const filePath = await ensureAdminDataFile();
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function saveAdminData(data) {
  const filePath = await ensureAdminDataFile();
  const payload = data && typeof data === "object" ? data : createDefaultAdminData();
  payload.meta = payload.meta || {};
  payload.meta.version = 1;
  payload.meta.updatedAt = new Date().toISOString();
  if (!payload.meta.createdAt) {
    payload.meta.createdAt = payload.meta.updatedAt;
  }
  await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf8");
  await updateSessionExportFile(payload);
  return payload;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    fullscreen: true,
    kiosk: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: require("path").join(__dirname, "preload.js"),
    },
  });

  mainWindow.loadFile("index.html");
}

// Function to send cut command to printer via USB
async function sendCutCommand(cutMode = "partial") {
  try {
    // Get all USB devices
    const devices = USB.getDeviceList();
    
    if (devices.length === 0) {
      console.warn("Kein USB-Drucker gefunden für Cut-Befehl");
      return;
    }
    
    // Try to find EPSON printer (VID: 0x04b8)
    const epsonDevice = devices.find(device => device.deviceDescriptor.idVendor === 0x04b8);
    
    if (!epsonDevice) {
      console.warn("EPSON Drucker nicht gefunden");
      return;
    }
    
    const printer = new EscposPrinter(new USB(epsonDevice));
    
    // Send cut command based on cutMode
    if (cutMode === "partial") {
      // Partial cut (1D 56 01)
      printer.raw([0x1d, 0x56, 0x01]);
    } else {
      // Full cut (1D 56 00)
      printer.raw([0x1d, 0x56, 0x00]);
    }
    
    printer.close();
    console.log(`Cut-Befehl gesendet (${cutMode})`);
  } catch (err) {
    console.error("Fehler beim Senden des Cut-Befehls:", err);
    // Fehler nicht werfen - Druck war erfolgreich, nur Cut fehlgeschlagen
  }
}

ipcMain.handle("check-printers", async () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return false;
  }

  const printers = await mainWindow.webContents.getPrintersAsync();
  return Array.isArray(printers) && printers.length > 0;
});

ipcMain.handle("print-receipt", async (_event, contentHeightMicrons) => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    throw new Error("Das Druckfenster ist nicht verfügbar.");
  }

  const printers = await mainWindow.webContents.getPrintersAsync();
  const configuredPrinterName = printConfig.printerName || "";
  const printer =
    printers.find(({ name }) => name === configuredPrinterName) ||
    printers.find(({ isDefault }) => isDefault) ||
    printers[0];

  if (!printer) {
    throw new Error("Es ist kein Drucker installiert oder verfügbar.");
  }

  const pageHeight = Number.isFinite(contentHeightMicrons)
    ? Math.max(Math.ceil(contentHeightMicrons), 1000)
    : printConfig.defaultPageHeightMicrons;
  const pageWidth = Math.round(printConfig.paperWidthMm * 1000);

  await new Promise((resolve, reject) => {
    mainWindow.webContents.print(
      {
        silent: printConfig.silent,
        deviceName: printer.name,
        pageSize: { width: pageWidth, height: pageHeight },
        margins: { marginType: printConfig.margins },
      },
      (success, failureReason) => {
        if (success) {
          resolve();
        } else {
          reject(new Error(failureReason || "Der Druckauftrag wurde abgelehnt."));
        }
      }
    );
  });
});

ipcMain.handle("cut-paper", async (_event, cutMode = "partial") => {
  await sendCutCommand(cutMode);
});

ipcMain.handle("shutdown-system", async () => {
  const shutdownCommand =
    process.platform === "win32"
      ? "shutdown /s /f /t 0"
      : process.platform === "darwin"
      ? "osascript -e 'tell app \"System Events\" to shut down'"
      : "shutdown -h now";

  exec(shutdownCommand, (error) => {
    if (error) {
      console.error("Herunterfahren fehlgeschlagen:", error);
    }
  });
});

ipcMain.handle("admin-data-load", async () => {
  return loadAdminData();
});

ipcMain.handle("admin-data-save", async (_event, data) => {
  return saveAdminData(data);
});

ipcMain.handle("admin-data-path", async () => {
  return getAdminDataPath();
});

ipcMain.handle("admin-data-export", async () => {
  const payload = await loadAdminData();
  const targetPath = await updateSessionExportFile(payload);
  return targetPath;
});

ipcMain.handle("discover-elections", async () => {
  try {
    return await discoverElections();
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
});

app.on("ready", async () => {
  await createSessionExportFile();
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
