const { app, BrowserWindow, ipcMain, dialog, clipboard, shell, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const Anthropic = require('@anthropic-ai/sdk');

let mainWindow = null;

/* ------------------------------------------------------------------ */
/* Settings & library persistence                                      */
/* ------------------------------------------------------------------ */

const DEFAULT_SETTINGS = {
  theme: 'system', // 'system' | 'light' | 'dark'
  provider: 'ollama',
  providers: {
    ollama:    { baseUrl: 'http://localhost:11434',   model: '' },
    lmstudio:  { baseUrl: 'http://localhost:1234/v1', model: '' },
    llamacpp:  { baseUrl: 'http://localhost:8080/v1', model: '' },
    anthropic: { apiKey: '', model: 'claude-opus-4-8' },
    openai:    { apiKey: '', model: 'gpt-4o' },
    gemini:    { apiKey: '', model: 'gemini-2.5-flash' },
  },
};

function settingsPath() { return path.join(app.getPath('userData'), 'settings.json'); }
function libraryPath()  { return path.join(app.getPath('userData'), 'library.json'); }

function loadSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      providers: Object.fromEntries(
        Object.entries(DEFAULT_SETTINGS.providers).map(([id, def]) => [
          id, { ...def, ...(raw.providers?.[id] || {}) },
        ])
      ),
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

function saveSettings(settings) {
  fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), 'utf8');
}

function loadLibrary() {
  try { return JSON.parse(fs.readFileSync(libraryPath(), 'utf8')); }
  catch { return []; }
}

function saveLibrary(items) {
  fs.writeFileSync(libraryPath(), JSON.stringify(items, null, 2), 'utf8');
}

/* ------------------------------------------------------------------ */
/* Provider layer                                                      */
/* ------------------------------------------------------------------ */

const OPENAI_BASE = 'https://api.openai.com/v1';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

function stripSlash(url) { return (url || '').replace(/\/+$/, ''); }

async function fetchJson(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${body.slice(0, 300)}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function listModels(providerId, cfg) {
  switch (providerId) {
    case 'ollama': {
      const data = await fetchJson(`${stripSlash(cfg.baseUrl)}/api/tags`);
      return (data.models || []).map((m) => m.name);
    }
    case 'lmstudio':
    case 'llamacpp': {
      const data = await fetchJson(`${stripSlash(cfg.baseUrl)}/models`);
      return (data.data || []).map((m) => m.id);
    }
    case 'openai': {
      if (!cfg.apiKey) throw new Error('API key required');
      const data = await fetchJson(`${OPENAI_BASE}/models`, {
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      });
      return (data.data || [])
        .map((m) => m.id)
        .filter((id) =>
          /^(gpt-|o\d|chatgpt)/.test(id) &&
          !/embed|audio|tts|whisper|dall-e|image|realtime|transcribe|moderation/.test(id)
        )
        .sort();
    }
    case 'anthropic': {
      if (!cfg.apiKey) throw new Error('API key required');
      const client = new Anthropic({ apiKey: cfg.apiKey });
      const ids = [];
      for await (const m of client.models.list()) ids.push(m.id);
      return ids;
    }
    case 'gemini': {
      if (!cfg.apiKey) throw new Error('API key required');
      const data = await fetchJson(`${GEMINI_BASE}/models?key=${encodeURIComponent(cfg.apiKey)}&pageSize=200`);
      return (data.models || [])
        .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''))
        .filter((id) => !/embedding|aqa|imagen|veo|tts|image/.test(id));
    }
    default:
      throw new Error(`Unknown provider: ${providerId}`);
  }
}

/* Streaming generation ------------------------------------------------ */

const activeGenerations = new Map(); // id -> { abort: fn }

async function readStreamLines(response, onLine, signal) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      if (signal?.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).replace(/\r$/, '');
        buf = buf.slice(idx + 1);
        if (line.trim()) onLine(line);
      }
    }
    if (buf.trim()) onLine(buf);
  } finally {
    reader.releaseLock?.();
  }
}

function sseData(line) {
  if (!line.startsWith('data:')) return null;
  const data = line.slice(5).trim();
  if (!data || data === '[DONE]') return null;
  return data;
}

async function streamOpenAICompatible({ baseUrl, apiKey, model, system, user, signal, onChunk }) {
  const body = {
    model,
    stream: true,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  };
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(`${stripSlash(baseUrl)}/chat/completions`, {
    method: 'POST', headers, body: JSON.stringify(body), signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  await readStreamLines(res, (line) => {
    const data = sseData(line);
    if (!data) return;
    try {
      const json = JSON.parse(data);
      const delta = json.choices?.[0]?.delta?.content;
      if (delta) onChunk(delta);
    } catch { /* partial line, ignore */ }
  }, signal);
}

async function streamOllama({ baseUrl, model, system, user, signal, onChunk }) {
  const res = await fetch(`${stripSlash(baseUrl)}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, stream: true,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  await readStreamLines(res, (line) => {
    try {
      const json = JSON.parse(line);
      const delta = json.message?.content;
      if (delta) onChunk(delta);
    } catch { /* ignore */ }
  }, signal);
}

async function streamAnthropic({ apiKey, model, system, user, signal, onChunk }) {
  const client = new Anthropic({ apiKey });
  const stream = client.messages.stream(
    {
      model,
      max_tokens: 8192,
      system,
      messages: [{ role: 'user', content: user }],
    },
    { signal }
  );
  stream.on('text', (text) => onChunk(text));
  await stream.finalMessage();
}

async function streamGemini({ apiKey, model, system, user, signal, onChunk }) {
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
    }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  await readStreamLines(res, (line) => {
    const data = sseData(line);
    if (!data) return;
    try {
      const json = JSON.parse(data);
      const parts = json.candidates?.[0]?.content?.parts || [];
      for (const p of parts) if (p.text) onChunk(p.text);
    } catch { /* ignore */ }
  }, signal);
}

async function runGeneration(event, { id, providerId, cfg, system, user }) {
  const controller = new AbortController();
  activeGenerations.set(id, controller);
  const send = (channel, payload) => {
    if (!event.sender.isDestroyed()) event.sender.send(channel, payload);
  };
  const onChunk = (text) => send('generate:chunk', { id, text });

  try {
    const args = { ...cfg, system, user, signal: controller.signal, onChunk };
    switch (providerId) {
      case 'openai':
        await streamOpenAICompatible({ ...args, baseUrl: OPENAI_BASE });
        break;
      case 'lmstudio':
      case 'llamacpp':
        await streamOpenAICompatible(args);
        break;
      case 'ollama':
        await streamOllama(args);
        break;
      case 'anthropic':
        await streamAnthropic(args);
        break;
      case 'gemini':
        await streamGemini(args);
        break;
      default:
        throw new Error(`Unknown provider: ${providerId}`);
    }
    send('generate:done', { id });
  } catch (err) {
    if (controller.signal.aborted || err.name === 'AbortError' || err.name === 'APIUserAbortError') {
      send('generate:done', { id, cancelled: true });
    } else {
      send('generate:error', { id, error: err.message || String(err) });
    }
  } finally {
    activeGenerations.delete(id);
  }
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

function registerIpc() {
  ipcMain.handle('settings:get', () => loadSettings());

  ipcMain.handle('settings:set', (_e, partial) => {
    const merged = {
      ...loadSettings(),
      ...partial,
      providers: Object.fromEntries(
        Object.entries(loadSettings().providers).map(([pid, cur]) => [
          pid, { ...cur, ...(partial.providers?.[pid] || {}) },
        ])
      ),
    };
    saveSettings(merged);
    if (partial.theme) nativeTheme.themeSource = merged.theme;
    return merged;
  });

  ipcMain.handle('system:info', () => ({
    hostname: os.hostname(),
    platform: process.platform,
    arch: process.arch,
    appVersion: app.getVersion(),
    electron: process.versions.electron,
  }));

  ipcMain.handle('models:list', async (_e, { providerId, cfg }) => {
    try {
      const models = await listModels(providerId, cfg);
      return { ok: true, models };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });

  ipcMain.on('generate:start', (event, payload) => { runGeneration(event, payload); });

  ipcMain.on('generate:cancel', (_e, id) => {
    activeGenerations.get(id)?.abort();
  });

  ipcMain.handle('library:get', () => loadLibrary());
  ipcMain.handle('library:set', (_e, items) => { saveLibrary(items); return true; });

  ipcMain.handle('clipboard:write', (_e, text) => { clipboard.writeText(text); return true; });

  ipcMain.handle('export:save', async (_e, { defaultName, content }) => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Prompt',
      defaultPath: defaultName,
      filters: [
        { name: 'Text', extensions: ['txt'] },
        { name: 'Markdown', extensions: ['md'] },
        { name: 'JSON', extensions: ['json'] },
      ],
    });
    if (canceled || !filePath) return { ok: false, cancelled: true };
    fs.writeFileSync(filePath, content, 'utf8');
    return { ok: true, filePath };
  });

  ipcMain.handle('shell:openExternal', (_e, url) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
  });
}

/* ------------------------------------------------------------------ */
/* Window                                                              */
/* ------------------------------------------------------------------ */

function createWindow() {
  const settings = loadSettings();
  nativeTheme.themeSource = settings.theme || 'system';

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    icon: path.join(__dirname, 'assets', 'logo.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#12181f' : '#f5f7f9',
    title: 'Prompt Factory',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
