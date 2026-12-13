const { app, BrowserWindow, dialog, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const { pathToFileURL } = require('node:url');

const DESKTOP_PORT = 37817;

function getEnvTemplate() {
  return [
    '# Celstroke runs locally by default. No Supabase or OpenAI keys are required.',
    'STORAGE_MODE=local',
    'AI_FALLBACK_ENABLED=true',
    '# Optional cloud mode:',
    '# SUPABASE_URL=https://your-project-id.supabase.co',
    '# SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key',
    '# SUPABASE_SECRET_KEY=your-supabase-service-role-key',
    '# OPENAI_API_KEY=your-openai-api-key',
    `APP_BASE_URL=http://127.0.0.1:${DESKTOP_PORT}`,
    'MONTHLY_PRICE_USD=18',
    ''
  ].join('\n');
}

function prepareDesktopEnvironment() {
  // Keep existing reviews, uploads and settings available after the rename.
  const legacyPath = ['Reframe', 'reframe']
    .map(name => path.join(app.getPath('appData'), name))
    .find(dir => fs.existsSync(path.join(dir, 'local-data', 'reframe-local-data.json'))
      || (fs.existsSync(path.join(dir, '.env')) && fs.existsSync(path.join(dir, 'temporary-uploads'))));
  const userDataPath = legacyPath || app.getPath('userData');
  const envPath = path.join(userDataPath, '.env');
  const uploadsPath = path.join(userDataPath, 'temporary-uploads');
  const dataPath = path.join(userDataPath, 'local-data');
  const appPath = app.getAppPath();

  fs.mkdirSync(userDataPath, { recursive: true });
  fs.mkdirSync(uploadsPath, { recursive: true });
  fs.mkdirSync(dataPath, { recursive: true });

  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath, getEnvTemplate(), 'utf8');
  }

  process.env.HOST = '127.0.0.1';
  process.env.PORT = String(DESKTOP_PORT);
  process.env.STORAGE_MODE = process.env.STORAGE_MODE || 'local';
  process.env.AI_FALLBACK_ENABLED = process.env.AI_FALLBACK_ENABLED || 'true';
  process.env.APP_BASE_URL = `http://127.0.0.1:${DESKTOP_PORT}`;
  process.env.REFRAME_CLIENT_DIST_DIR = path.join(appPath, 'client/dist');
  process.env.REFRAME_ENV_FILE = envPath;
  process.env.REFRAME_DATA_DIR = dataPath;
  process.env.REFRAME_UPLOAD_DIR = uploadsPath;

  return {
    envPath,
    serverUrl: `http://127.0.0.1:${DESKTOP_PORT}`
  };
}

function createWindow(serverUrl) {
  const window = new BrowserWindow({
    backgroundColor: '#070706',
    height: 920,
    minHeight: 720,
    minWidth: 1080,
    show: false,
    title: 'Celstroke',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    },
    width: 1440
  });

  const origin = new URL(serverUrl).origin;
  function openStudioContact(event, url) {
    if (url === 'https://www.duatrealmstudio.com/contact') {
      event.preventDefault();
      void shell.openExternal(url);
    }
  }
  window.webContents.on('did-create-window', child => {
    child.webContents.on('will-navigate', (event, url) => {
      openStudioContact(event, url);
      if (new URL(url).origin !== origin) event.preventDefault();
    });
  });
  window.webContents.on('will-navigate', openStudioContact);
  window.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (new URL(url).origin === origin) {
      return { action: 'allow', overrideBrowserWindowOptions: {
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
      } };
    }
    return { action: 'deny' };
  });
  window.once('ready-to-show', () => window.show());
  window.loadURL(serverUrl);

  return window;
}

async function startDesktopApp() {
  const { envPath, serverUrl } = prepareDesktopEnvironment();

  try {
    const serverModulePath = path.join(app.getAppPath(), 'server/src/index.js');
    const { startServer } = await import(pathToFileURL(serverModulePath).href);

    await startServer();
    createWindow(serverUrl);
  } catch (error) {
    const choice = dialog.showMessageBoxSync({
      buttons: ['Open .env file', 'Quit'],
      defaultId: 0,
      detail:
        `${error.message}\n\nCelstroke runs locally by default and does not require Supabase or OpenAI keys. Its optional environment file is here:\n${envPath}`,
      message: 'Celstroke could not start',
      type: 'error'
    });

    if (choice === 0) {
      await shell.openPath(envPath);
    }

    app.quit();
  }
}

app.whenReady().then(startDesktopApp);

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow(`http://127.0.0.1:${DESKTOP_PORT}`);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
