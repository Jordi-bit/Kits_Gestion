import { app, BrowserWindow, Menu } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

process.env.IS_PACKAGED = app.isPackaged ? 'true' : 'false';

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, 'public/vite.svg')
  });

  // In production, we load the built index.html from dist
  const indexPath = path.join(__dirname, 'dist/index.html');
  
  setTimeout(() => {
    win.loadFile(indexPath).catch((err) => {
      console.error('Failed to load index.html:', err);
      win.loadURL('http://localhost:5173');
    });
  }, 1000);

  // win.webContents.openDevTools(); // Hidden by default as requested
}

const menuTemplate = [
  {
    label: 'Archivo',
    submenu: [
      { label: 'Salir', role: 'quit' }
    ]
  },
  {
    label: 'Ver',
    submenu: [
      { label: 'Recargar', role: 'reload' },
      { label: 'Forzar recarga', role: 'forceReload' },
      { type: 'separator' },
      { label: 'Alternar Herramientas de Desarrollo', role: 'toggleDevTools' },
      { type: 'separator' },
      { label: 'Pantalla completa', role: 'togglefullscreen' }
    ]
  },
  {
    label: 'Ayuda',
    submenu: [
      {
        label: 'Soporte',
        click: async () => {
          const { shell } = await import('electron');
          await shell.openExternal('https://electronjs.org');
        }
      }
    ]
  }
];

app.whenReady().then(() => {
  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);

  // Store database next to the .exe for easy access and update-safe persistence.
  // PORTABLE_EXECUTABLE_DIR is set by electron-builder for portable apps (points to where the .exe lives).
  // If not available (development mode), fall back to the project root.
  const dbDir = process.env.PORTABLE_EXECUTABLE_DIR 
    || (app.isPackaged ? path.dirname(process.execPath) : process.cwd());
  process.env.DATABASE_PATH = path.join(dbDir, 'database.sqlite');

  import('./server/index.js').catch(err => console.error('Failed to start server:', err));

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
