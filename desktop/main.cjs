'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');

const VALID_SAVE_KEY = /^([a-z0-9_-]+__)?(slot|backup)_[1-3]$/;

function getSavesDir() {
  const dir = path.join(app.getPath('userData'), 'saves');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getSaveFilePath(key) {
  if (typeof key !== 'string' || !VALID_SAVE_KEY.test(key)) {
    throw new Error(`Invalid save key: ${String(key)}`);
  }
  return path.join(getSavesDir(), `${key}.json`);
}

function resolveEntryHtml() {
  const packagedHtml = path.join(__dirname, 'dist', 'index.html');
  if (fs.existsSync(packagedHtml)) return packagedHtml;
  return path.join(__dirname, '..', 'dist', 'index.html');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: 'Torch & Dice',
    backgroundColor: '#0d1117',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // F11 toggles fullscreen cleanly across Windows/Linux/macOS
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  // Open external links in the OS browser instead of spawning Electron popups
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    const htmlPath = resolveEntryHtml();
    if (!fs.existsSync(htmlPath)) {
      void win.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(
          `<body style="background:#0d1117;color:#e6edf3;font-family:system-ui,sans-serif;padding:32px">
            <h2>Build not found</h2>
            <p>Run <code>npm run build</code> in the repository root first, then relaunch <code>npm start</code> inside <code>desktop/</code>.</p>
          </body>`
        )}`
      );
      return win;
    }
    void win.loadFile(htmlPath);
  }

  return win;
}

// IPC handlers for atomic, Steam-Cloud-ready file-backed saves & window controls
ipcMain.handle('saves:get-dir', () => getSavesDir());

ipcMain.handle('saves:put', (_event, key, payloadJson) => {
  if (typeof payloadJson !== 'string') return false;
  const targetPath = getSaveFilePath(key);
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, payloadJson, 'utf8');
  fs.renameSync(tmpPath, targetPath);
  return true;
});

ipcMain.handle('saves:get', (_event, key) => {
  const targetPath = getSaveFilePath(key);
  if (!fs.existsSync(targetPath)) return null;
  return fs.readFileSync(targetPath, 'utf8');
});

ipcMain.handle('saves:delete', (_event, key) => {
  const targetPath = getSaveFilePath(key);
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
  return true;
});

ipcMain.handle('saves:open-folder', async () => {
  await shell.openPath(getSavesDir());
});

ipcMain.handle('window:toggle-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  const next = !win.isFullScreen();
  win.setFullScreen(next);
  return next;
});

ipcMain.handle('app:quit', () => {
  app.quit();
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [existing] = BrowserWindow.getAllWindows();
    if (existing) {
      if (existing.isMinimized()) existing.restore();
      existing.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
