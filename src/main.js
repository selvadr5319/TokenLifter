const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('path');
const http = require('http');
const https = require('https');

let mainWindow;
let tray;
let trayInterval;
let proxyServer;

// ── Usage state ────────────────────────────────────────────────
let state = {
  model: 'sonnet',
  totalInputTokens: 0,
  totalOutputTokens: 0,
  totalTokens: 0,
  messages: 0,
  lastActivity: null
};

const PROXY_PORT = 7891;
const ANTHROPIC_HOST = 'api.anthropic.com';

// ── PROXY SERVER — intercepts Claude Code API calls ────────────
function startProxy() {
  proxyServer = http.createServer((clientReq, clientRes) => {
    let requestBody = '';

    clientReq.on('error', (err) => {
      log(`[PROXY] ❌ Client request error: ${err.message}`);
      clientReq.destroy();
    });

    clientReq.on('data', chunk => { requestBody += chunk; });

    clientReq.on('end', () => {
      // ── Extract model from request ──
      let detectedModel = 'sonnet';
      try {
        const reqJson = JSON.parse(requestBody);
        const m = (reqJson.model || '').toLowerCase();
        if (m.includes('haiku')) detectedModel = 'haiku';
        else if (m.includes('opus')) detectedModel = 'opus';
        else detectedModel = 'sonnet';
        log(`[PROXY] Request → model: ${reqJson.model} → mapped: ${detectedModel}`);
      } catch (e) {
        log(`[PROXY] Could not parse request body`);
      }

      // ── Forward to real Anthropic API ──
      const headers = { ...clientReq.headers };
      delete headers['host'];
      headers['host'] = ANTHROPIC_HOST;

      const proxyReq = https.request({
        hostname: ANTHROPIC_HOST,
        port: 443,
        path: clientReq.url,
        method: clientReq.method,
        headers: headers
      }, (proxyRes) => {
        // Forward status + headers before any body data
        const fwdHeaders = { ...proxyRes.headers };
        delete fwdHeaders['transfer-encoding'];
        delete fwdHeaders['content-length'];
        clientRes.writeHead(proxyRes.statusCode, fwdHeaders);

        proxyRes.on('error', (err) => {
          log(`[PROXY] ❌ Response stream error: ${err.message}`);
          proxyRes.destroy();
          if (!clientRes.writableEnded) clientRes.end();
        });

        const chunks = [];

        proxyRes.on('data', chunk => {
          chunks.push(chunk);
          clientRes.write(chunk);
        });

        proxyRes.on('end', () => {
          const responseBody = Buffer.concat(chunks).toString('utf8');
          // ── Extract tokens from response ──
          try {
            let usage = null;
            let responseModel = detectedModel;

            if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
              // SSE streaming — find the last usage data
              const lines = responseBody.split('\n');
              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  try {
                    const event = JSON.parse(line.slice(6));
                    if (event.type === 'message_start' && event.message) {
                      if (event.message.model) {
                        const rm = event.message.model.toLowerCase();
                        if (rm.includes('haiku')) responseModel = 'haiku';
                        else if (rm.includes('opus')) responseModel = 'opus';
                        else responseModel = 'sonnet';
                      }
                      if (event.message.usage) {
                        usage = usage || {};
                        usage.input_tokens = event.message.usage.input_tokens || 0;
                      }
                    }
                    if (event.type === 'message_delta' && event.usage) {
                      usage = usage || {};
                      usage.output_tokens = event.usage.output_tokens || 0;
                    }
                  } catch (e) {}
                }
              }
            } else {
              // Non-streaming JSON response
              try {
                const resJson = JSON.parse(responseBody);
                usage = resJson.usage;
                if (resJson.model) {
                  const rm = resJson.model.toLowerCase();
                  if (rm.includes('haiku')) responseModel = 'haiku';
                  else if (rm.includes('opus')) responseModel = 'opus';
                  else responseModel = 'sonnet';
                }
              } catch (e) {}
            }

            // ── Update state ──
            if (usage) {
              const inputTok = usage.input_tokens || 0;
              const outputTok = usage.output_tokens || 0;
              state.model = responseModel;
              state.totalInputTokens += inputTok;
              state.totalOutputTokens += outputTok;
              state.totalTokens += (inputTok + outputTok);
              state.messages += 1;
              state.lastActivity = new Date().toISOString();

              log(`[PROXY] ✅ Model: ${responseModel} | +${inputTok} in, +${outputTok} out | Total: ${state.totalTokens} tokens | Msgs: ${state.messages}`);

              // ── Send to renderer ──
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('usage-update', {
                  model: state.model,
                  totalTokens: state.totalTokens,
                  inputTokens: inputTok,
                  outputTokens: outputTok,
                  totalInputTokens: state.totalInputTokens,
                  totalOutputTokens: state.totalOutputTokens,
                  messages: state.messages,
                  lastActivity: state.lastActivity
                });
              }
            }
          } catch (e) {
            log(`[PROXY] Response parse error: ${e.message}`);
          }

          clientRes.end();
        });
      });

      proxyReq.on('error', (err) => {
        log(`[PROXY] ❌ Forward error: ${err.message}`);
        proxyReq.destroy();
        if (!clientRes.headersSent) {
          clientRes.writeHead(502, { 'Content-Type': 'application/json' });
        }
        if (!clientRes.writableEnded) {
          clientRes.end(JSON.stringify({ error: 'Proxy error', detail: err.message }));
        }
      });

      // Send original request body to Anthropic
      proxyReq.write(requestBody);
      proxyReq.end();
    });
  });

  proxyServer.listen(PROXY_PORT, '127.0.0.1', () => {
    log(`[PROXY] 🚀 Listening on http://127.0.0.1:${PROXY_PORT}`);
    log(`[PROXY] Run Claude Code with:`);
    log(`[PROXY]   set ANTHROPIC_BASE_URL=http://127.0.0.1:${PROXY_PORT}`);
    log(`[PROXY]   claude`);
  });

  proxyServer.on('error', (err) => {
    log(`[PROXY] ❌ Server error: ${err.message}`);
    if (err.code === 'EADDRINUSE') {
      log(`[PROXY] Port ${PROXY_PORT} already in use — another ChibiClaude running?`);
    }
  });
}

// ── Logging ────────────────────────────────────────────────────
function log(msg) {
  const ts = new Date().toLocaleTimeString();
  const line = `[${ts}] ${msg}`;
  console.log(line);
  // Also send to renderer for debug panel
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('debug-log', line);
  }
}

// ── Window ─────────────────────────────────────────────────────
function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 280,
    height: 420,
    x: width - 300,
    y: height - 450,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: false,
    hasShadow: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.setAlwaysOnTop(true, 'floating');
  mainWindow.setVisibleOnAllWorkspaces(true);

  mainWindow.on('closed', () => { mainWindow = null; });

  // F12 to open DevTools
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
    }
  });
}

// ── Tray ───────────────────────────────────────────────────────
function makeTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    buf[i * 4]     = 239; // R
    buf[i * 4 + 1] = 159; // G
    buf[i * 4 + 2] =  39; // B
    buf[i * 4 + 3] = 255; // A
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function createTray() {
  const icon = makeTrayIcon();
  tray = new Tray(icon);

  const updateMenu = () => Menu.buildFromTemplate([
    { label: `🏋️ ChibiClaude — ${state.totalTokens} tokens`, enabled: false },
    { label: `Model: ${state.model}`, enabled: false },
    { type: 'separator' },
    { label: 'Show / Hide', click: () => {
      mainWindow?.isVisible() ? mainWindow.hide() : mainWindow.show();
    }},
    { label: 'Reset Session', click: () => {
      state.totalTokens = 0; state.totalInputTokens = 0; state.totalOutputTokens = 0;
      state.messages = 0; state.lastActivity = null;
      if (mainWindow) mainWindow.webContents.send('reset');
      log('[APP] Session reset');
    }},
    { label: 'Copy Launch Command', click: () => {
      const { clipboard } = require('electron');
      const cmd = process.platform === 'win32'
        ? `set ANTHROPIC_BASE_URL=http://127.0.0.1:${PROXY_PORT} && claude`
        : `ANTHROPIC_BASE_URL=http://127.0.0.1:${PROXY_PORT} claude`;
      clipboard.writeText(cmd);
      log('[APP] Launch command copied to clipboard');
    }},
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]);

  tray.setToolTip('ChibiClaude — right-click for options');
  tray.setContextMenu(updateMenu());
  tray.on('click', () => {
    mainWindow?.isVisible() ? mainWindow.hide() : mainWindow.show();
  });

  trayInterval = setInterval(() => { tray.setContextMenu(updateMenu()); }, 5000);
}

// ── IPC ────────────────────────────────────────────────────────
ipcMain.on('set-model', (_, model) => { state.model = model; });
ipcMain.on('reset-session', () => {
  state.totalTokens = 0; state.totalInputTokens = 0; state.totalOutputTokens = 0;
  state.messages = 0; state.lastActivity = null;
});
ipcMain.on('close-app', () => app.quit());
ipcMain.on('minimize-app', () => { if (mainWindow) mainWindow.hide(); });
ipcMain.handle('get-state', () => state);
ipcMain.handle('get-proxy-port', () => PROXY_PORT);

// ── App lifecycle ──────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();
  createTray();
  startProxy();
  log('[APP] ChibiClaude started');
  log(`[APP] Proxy running on port ${PROXY_PORT}`);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (trayInterval) clearInterval(trayInterval);
  if (proxyServer) proxyServer.close();
});
