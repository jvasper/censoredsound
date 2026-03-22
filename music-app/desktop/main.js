const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

const isDev = process.argv.includes('--dev');
const SERVER_URL = 'http://localhost:3001';
const CLIENT_URL = isDev ? 'http://localhost:5173' : null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'MusicApp',
    backgroundColor: '#121212',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });

  win.setMenuBarVisibility(false);

  // Открываем DevTools для диагностики (убери после отладки)
  win.webContents.openDevTools({ mode: 'detach' });

  win.webContents.on('did-fail-load', (event, code, desc, url) => {
    console.error('did-fail-load:', code, desc, url);
  });

  win.webContents.on('console-message', (e, level, msg) => {
    console.log('[renderer]', msg);
  });

  if (CLIENT_URL) {
    win.loadURL(CLIENT_URL);
  } else {
    const distPath = path.join(__dirname, '../client/dist/index.html');
    console.log('Loading:', distPath);
    win.loadFile(distPath).catch(err => console.error('loadFile error:', err));
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
