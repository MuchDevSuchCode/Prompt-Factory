/* Prompt Factory — renderer logic */

const PROVIDER_LABELS = {
  ollama: 'Ollama',
  lmstudio: 'LM Studio',
  llamacpp: 'llama.cpp',
  anthropic: 'Claude',
  openai: 'GPT (OpenAI)',
  gemini: 'Gemini',
};
const LOCAL_PROVIDERS = new Set(['ollama', 'lmstudio', 'llamacpp']);

const state = {
  settings: null,
  sysInfo: null,
  service: null,
  library: [],
  genId: 0,
  generating: false,
  outputText: '',
};

const $ = (sel) => document.querySelector(sel);

/* ---------------- Theme ---------------- */

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function applyTheme() {
  const pref = state.settings?.theme || 'system';
  const dark = pref === 'dark' || (pref === 'system' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
systemDark.addEventListener('change', applyTheme);

/* ---------------- Toasts ---------------- */

function toast(message, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  $('#toast-wrap').appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* ---------------- Sidebar ---------------- */

function renderServiceList(filter = '') {
  const list = $('#service-list');
  list.innerHTML = '';
  const q = filter.trim().toLowerCase();
  const matches = SERVICES.filter(
    (s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.blurb.toLowerCase().includes(q)
  );

  if (!matches.length) {
    list.innerHTML = '<div class="no-results">No services match your search.</div>';
    return;
  }

  const byCat = new Map();
  for (const s of matches) {
    if (!byCat.has(s.category)) byCat.set(s.category, []);
    byCat.get(s.category).push(s);
  }

  for (const [cat, items] of byCat) {
    const label = document.createElement('div');
    label.className = 'cat-label';
    label.textContent = cat;
    list.appendChild(label);
    for (const s of items) {
      const btn = document.createElement('button');
      btn.className = 'svc-item' + (state.service?.id === s.id ? ' active' : '');
      btn.dataset.id = s.id;
      btn.innerHTML = `<span class="svc-emoji"></span><span class="svc-name"></span>`;
      btn.querySelector('.svc-emoji').textContent = s.icon;
      btn.querySelector('.svc-name').textContent = s.name;
      btn.title = s.blurb;
      btn.addEventListener('click', () => selectService(s.id));
      list.appendChild(btn);
    }
  }
}

function selectService(id) {
  state.service = SERVICES.find((s) => s.id === id) || null;
  if (!state.service) return;
  $('#svc-icon').textContent = state.service.icon;
  $('#svc-name').textContent = state.service.name;
  $('#svc-blurb').textContent = state.service.blurb;
  $('#empty-hint').hidden = true;
  updateGenerateEnabled();
  renderServiceList($('#search').value);
  showView('generator');
  $('#idea').focus();
}

function updateGenerateEnabled() {
  const ready = !!state.service && $('#idea').value.trim().length > 0 && !state.generating;
  $('#btn-generate').disabled = !ready;
}

/* ---------------- Views ---------------- */

function showView(name) {
  $('#view-generator').hidden = name !== 'generator';
  $('#view-library').hidden = name !== 'library';
  $('#view-browser').hidden = name !== 'browser';
  if (name === 'library') renderLibrary();
  if (name === 'browser') renderBrowser();
}

/* ---------------- Service browser ---------------- */

let browserSort = 'category'; // 'category' | 'alpha'

function browserMatches() {
  const q = $('#browser-search').value.trim().toLowerCase();
  return SERVICES.filter(
    (s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.blurb.toLowerCase().includes(q)
  );
}

function browserCard(s) {
  const card = document.createElement('button');
  card.className = 'svc-card' + (state.service?.id === s.id ? ' active' : '');
  card.title = `Use ${s.name}`;

  const icon = document.createElement('div');
  icon.className = 'svc-card-icon';
  icon.textContent = s.icon;
  const name = document.createElement('div');
  name.className = 'svc-card-name';
  name.textContent = s.name;
  const cat = document.createElement('div');
  cat.className = 'svc-card-cat';
  cat.textContent = s.category;
  const blurb = document.createElement('div');
  blurb.className = 'svc-card-blurb';
  blurb.textContent = s.blurb;

  card.append(icon, name, cat, blurb);
  card.addEventListener('click', () => selectService(s.id));
  return card;
}

function renderBrowser() {
  const grid = $('#browser-grid');
  grid.innerHTML = '';
  const matches = browserMatches();
  $('#browser-count').textContent = `(${matches.length} of ${SERVICES.length})`;
  $('#sort-category').classList.toggle('active', browserSort === 'category');
  $('#sort-alpha').classList.toggle('active', browserSort === 'alpha');

  if (!matches.length) {
    grid.innerHTML = '<div class="no-results">No services match your search.</div>';
    return;
  }

  if (browserSort === 'alpha') {
    for (const s of [...matches].sort((a, b) => a.name.localeCompare(b.name))) {
      grid.appendChild(browserCard(s));
    }
  } else {
    const byCat = new Map();
    for (const s of matches) {
      if (!byCat.has(s.category)) byCat.set(s.category, []);
      byCat.get(s.category).push(s);
    }
    for (const [cat, items] of byCat) {
      const label = document.createElement('div');
      label.className = 'browser-cat';
      label.textContent = `${cat} (${items.length})`;
      grid.appendChild(label);
      for (const s of items) grid.appendChild(browserCard(s));
    }
  }
}

/* ---------------- Generation ---------------- */

function currentProviderCfg() {
  const pid = state.settings.provider;
  return { pid, cfg: { ...state.settings.providers[pid] } };
}

function startGeneration() {
  const idea = $('#idea').value.trim();
  if (!state.service || !idea || state.generating) return;

  const { pid, cfg } = currentProviderCfg();
  if (!cfg.model) {
    toast('No model selected — open Settings and pick a model.', 'err');
    openSettings();
    return;
  }
  if (!LOCAL_PROVIDERS.has(pid) && !cfg.apiKey) {
    toast(`${PROVIDER_LABELS[pid]} needs an API key — open Settings.`, 'err');
    openSettings();
    return;
  }

  const id = ++state.genId;
  state.generating = true;
  state.outputText = '';

  const out = $('#output');
  out.textContent = '';
  out.classList.add('generating');
  $('#output-panel').hidden = false;
  $('#btn-generate').disabled = true;
  $('#btn-cancel').hidden = false;
  setStatusDot('busy', 'generating…');

  const detail = $('#detail').value;
  window.api.generateStart({
    id,
    providerId: pid,
    cfg,
    system: buildSystemPrompt(state.service, detail),
    user: `Target: ${state.service.name}. Request: ${idea}`,
  });
}

function finishGeneration() {
  state.generating = false;
  $('#output').classList.remove('generating');
  $('#btn-cancel').hidden = true;
  updateGenerateEnabled();
  checkConnection(true);
}

window.api.onGenerateChunk(({ id, text }) => {
  if (id !== state.genId) return;
  state.outputText += text;
  const out = $('#output');
  out.textContent = state.outputText;
  out.scrollTop = out.scrollHeight;
});

window.api.onGenerateDone(({ id, cancelled }) => {
  if (id !== state.genId) return;
  finishGeneration();
  if (cancelled) toast('Generation stopped.');
});

window.api.onGenerateError(({ id, error }) => {
  if (id !== state.genId) return;
  finishGeneration();
  setStatusDot('err', 'error');
  $('#output').textContent = state.outputText || '';
  toast(`Generation failed: ${error}`, 'err');
});

/* ---------------- Output actions ---------------- */

async function copyOutput() {
  if (!state.outputText) return;
  await window.api.copyToClipboard(state.outputText);
  toast('Copied to clipboard.', 'ok');
}

async function saveOutput() {
  if (!state.outputText || !state.service) return;
  state.library.unshift({
    id: Date.now(),
    service: state.service.name,
    serviceId: state.service.id,
    idea: $('#idea').value.trim(),
    prompt: state.outputText,
    createdAt: new Date().toISOString(),
  });
  await window.api.setLibrary(state.library);
  updateLibraryCount();
  toast('Saved to library.', 'ok');
}

async function exportOutput() {
  if (!state.outputText) return;
  const name = `${state.service?.id || 'prompt'}-${new Date().toISOString().slice(0, 10)}.txt`;
  const res = await window.api.exportSave(name, state.outputText);
  if (res.ok) toast(`Exported to ${res.filePath}`, 'ok');
}

/* ---------------- Library ---------------- */

function updateLibraryCount() {
  $('#library-count').textContent = state.library.length ? `(${state.library.length})` : '';
}

function renderLibrary() {
  const wrap = $('#library-list');
  wrap.innerHTML = '';
  if (!state.library.length) {
    wrap.innerHTML = '<div class="library-empty">No saved prompts yet. Generate one and hit 💾 Save.</div>';
    return;
  }
  for (const item of state.library) {
    const svc = SERVICES.find((s) => s.id === item.serviceId);
    const el = document.createElement('div');
    el.className = 'lib-item';

    const meta = document.createElement('div');
    meta.className = 'lib-meta';
    const tag = document.createElement('span');
    tag.className = 'lib-tag';
    tag.textContent = `${svc?.icon || '📝'} ${item.service}`;
    const date = document.createElement('span');
    date.textContent = new Date(item.createdAt).toLocaleString();
    const idea = document.createElement('span');
    idea.className = 'lib-idea';
    idea.textContent = item.idea.length > 80 ? item.idea.slice(0, 80) + '…' : item.idea;
    meta.append(tag, date, idea);

    const body = document.createElement('pre');
    body.className = 'lib-body';
    body.textContent = item.prompt;

    const actions = document.createElement('div');
    actions.className = 'lib-actions';
    const copyBtn = document.createElement('button');
    copyBtn.className = 'chip-btn';
    copyBtn.textContent = '📋 Copy';
    copyBtn.addEventListener('click', async () => {
      await window.api.copyToClipboard(item.prompt);
      toast('Copied to clipboard.', 'ok');
    });
    const exportBtn = document.createElement('button');
    exportBtn.className = 'chip-btn';
    exportBtn.textContent = '📤 Export';
    exportBtn.addEventListener('click', async () => {
      const res = await window.api.exportSave(`${item.serviceId}-${item.id}.txt`, item.prompt);
      if (res.ok) toast(`Exported to ${res.filePath}`, 'ok');
    });
    const delBtn = document.createElement('button');
    delBtn.className = 'chip-btn';
    delBtn.textContent = '🗑️ Delete';
    delBtn.addEventListener('click', async () => {
      state.library = state.library.filter((x) => x.id !== item.id);
      await window.api.setLibrary(state.library);
      updateLibraryCount();
      renderLibrary();
    });
    actions.append(copyBtn, exportBtn, delBtn);

    el.append(meta, body, actions);
    wrap.appendChild(el);
  }
}

async function exportLibrary() {
  if (!state.library.length) { toast('Library is empty.'); return; }
  const res = await window.api.exportSave(
    `prompt-factory-library-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(state.library, null, 2)
  );
  if (res.ok) toast(`Exported to ${res.filePath}`, 'ok');
}

/* ---------------- Model picker ---------------- */

let modelPickerToken = 0;

function fillModelPicker(models) {
  const sel = $('#model-picker');
  const { cfg } = currentProviderCfg();
  sel.innerHTML = '';
  const list = [...new Set([...(models || []), ...(cfg.model ? [cfg.model] : [])])];
  if (!list.length) {
    sel.appendChild(new Option('no models found', '', true, true));
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  for (const m of list.sort((a, b) => a.localeCompare(b))) sel.appendChild(new Option(m, m));
  sel.value = cfg.model && list.includes(cfg.model) ? cfg.model : list[0];
}

async function populateModelPicker() {
  const token = ++modelPickerToken;
  const { pid, cfg } = currentProviderCfg();
  // show the saved model immediately while the list loads
  fillModelPicker([]);
  if (!LOCAL_PROVIDERS.has(pid) && !cfg.apiKey) return;
  const res = await window.api.listModels(pid, cfg);
  if (token !== modelPickerToken) return; // provider changed mid-fetch
  if (res.ok) fillModelPicker(res.models);
}

async function onModelPicked(value) {
  if (!value) return;
  const pid = state.settings.provider;
  state.settings = await window.api.setSettings({
    providers: { [pid]: { model: value } },
  });
  updateStatusBar();
  checkConnection(true);
  toast(`Model set to ${value}`, 'ok');
}

/* ---------------- Status bar ---------------- */

function setStatusDot(kind, label) {
  const dot = $('#status-dot');
  dot.className = 'status-dot' + (kind ? ` ${kind}` : '');
  $('#status-conn').textContent = label;
}

function updateStatusBar() {
  const { pid, cfg } = currentProviderCfg();
  $('#status-host').textContent = `🖥️ ${state.sysInfo?.hostname || '—'}`;
  $('#status-provider').textContent = `⚙️ ${PROVIDER_LABELS[pid]}`;
  $('#status-model').textContent = `🧠 ${cfg.model || 'no model selected'}`;
}

let connCheckToken = 0;
async function checkConnection(quiet = false) {
  const token = ++connCheckToken;
  const { pid, cfg } = currentProviderCfg();
  if (!LOCAL_PROVIDERS.has(pid) && !cfg.apiKey) {
    setStatusDot('', 'no API key');
    return;
  }
  if (!quiet) setStatusDot('busy', 'checking…');
  const res = await window.api.listModels(pid, cfg);
  if (token !== connCheckToken) return; // stale
  if (res.ok) setStatusDot('ok', 'connected');
  else setStatusDot('err', 'unreachable');
}

/* ---------------- Settings ---------------- */

let draftProviders = null; // per-provider edits while the modal is open
let draftProviderId = null;

function openSettings() {
  draftProviders = structuredClone(state.settings.providers);
  draftProviderId = state.settings.provider;
  $('#set-theme').value = state.settings.theme;
  $('#set-provider').value = draftProviderId;
  fillProviderFields();
  $('#settings-status').textContent = '';
  $('#settings-status').className = 'settings-status';
  $('#settings-modal').showModal();
}

function fillProviderFields() {
  const pid = draftProviderId;
  const cfg = draftProviders[pid];
  const isLocal = LOCAL_PROVIDERS.has(pid);

  $('#lbl-baseurl').style.display = isLocal ? '' : 'none';
  $('#set-baseurl').style.display = isLocal ? '' : 'none';
  $('#lbl-apikey').style.display = isLocal ? 'none' : '';
  $('#set-apikey').style.display = isLocal ? 'none' : '';

  $('#set-baseurl').value = cfg.baseUrl || '';
  $('#set-apikey').value = cfg.apiKey || '';
  $('#set-model-custom').value = cfg.model || '';

  const sel = $('#set-model');
  sel.innerHTML = '';
  if (cfg.model) {
    const opt = new Option(cfg.model, cfg.model, true, true);
    sel.appendChild(opt);
  } else {
    sel.appendChild(new Option('— fetch models →', '', true, true));
  }
}

function captureProviderFields() {
  const cfg = draftProviders[draftProviderId];
  if (LOCAL_PROVIDERS.has(draftProviderId)) cfg.baseUrl = $('#set-baseurl').value.trim();
  else cfg.apiKey = $('#set-apikey').value.trim();
  cfg.model = $('#set-model-custom').value.trim() || $('#set-model').value;
}

function settingsStatus(msg, kind = '') {
  const el = $('#settings-status');
  el.textContent = msg;
  el.className = `settings-status ${kind}`;
}

async function refreshModels() {
  captureProviderFields();
  const pid = draftProviderId;
  const cfg = draftProviders[pid];
  settingsStatus('Fetching models…');
  const res = await window.api.listModels(pid, cfg);
  if (!res.ok) {
    settingsStatus(`Could not fetch models: ${res.error}`, 'err');
    return;
  }
  const sel = $('#set-model');
  sel.innerHTML = '';
  for (const m of res.models) sel.appendChild(new Option(m, m));
  if (res.models.includes(cfg.model)) sel.value = cfg.model;
  else if (res.models.length) { sel.value = res.models[0]; $('#set-model-custom').value = res.models[0]; }
  settingsStatus(`Found ${res.models.length} models.`, 'ok');
}

async function testConnection() {
  captureProviderFields();
  const pid = draftProviderId;
  settingsStatus('Testing connection…');
  const res = await window.api.listModels(pid, draftProviders[pid]);
  if (res.ok) settingsStatus(`✔ Connected — ${res.models.length} models available.`, 'ok');
  else settingsStatus(`✘ Connection failed: ${res.error}`, 'err');
}

async function saveSettingsFromModal() {
  captureProviderFields();
  state.settings = await window.api.setSettings({
    theme: $('#set-theme').value,
    provider: draftProviderId,
    providers: draftProviders,
  });
  applyTheme();
  updateStatusBar();
  populateModelPicker();
  checkConnection();
  toast('Settings saved.', 'ok');
}

/* ---------------- Wire-up ---------------- */

function bindEvents() {
  $('#search').addEventListener('input', (e) => renderServiceList(e.target.value));
  $('#idea').addEventListener('input', updateGenerateEnabled);
  $('#idea').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') startGeneration();
  });

  $('#model-picker').addEventListener('change', (e) => onModelPicked(e.target.value));
  $('#btn-reload-models').addEventListener('click', () => {
    populateModelPicker();
    toast('Refreshing model list…');
  });

  $('#btn-generate').addEventListener('click', startGeneration);
  $('#btn-cancel').addEventListener('click', () => window.api.generateCancel(state.genId));
  $('#btn-regen').addEventListener('click', startGeneration);
  $('#btn-copy').addEventListener('click', copyOutput);
  $('#btn-save').addEventListener('click', saveOutput);
  $('#btn-export').addEventListener('click', exportOutput);

  $('#btn-library').addEventListener('click', () => showView('library'));
  $('#btn-close-library').addEventListener('click', () => showView('generator'));
  $('#btn-export-library').addEventListener('click', exportLibrary);

  $('#btn-browse').addEventListener('click', () => {
    showView('browser');
    $('#browser-search').focus();
  });
  $('#btn-close-browser').addEventListener('click', () => showView('generator'));
  $('#browser-search').addEventListener('input', renderBrowser);
  $('#sort-category').addEventListener('click', () => { browserSort = 'category'; renderBrowser(); });
  $('#sort-alpha').addEventListener('click', () => { browserSort = 'alpha'; renderBrowser(); });

  $('#btn-settings').addEventListener('click', openSettings);
  $('#set-provider').addEventListener('change', (e) => {
    captureProviderFields();
    draftProviderId = e.target.value;
    fillProviderFields();
    settingsStatus('');
  });
  $('#set-model').addEventListener('change', (e) => {
    $('#set-model-custom').value = e.target.value;
  });
  $('#btn-refresh-models').addEventListener('click', refreshModels);
  $('#btn-test-conn').addEventListener('click', testConnection);
  $('#settings-modal').addEventListener('close', () => {
    if ($('#settings-modal').returnValue === 'save') saveSettingsFromModal();
  });
}

/* ---------------- Init ---------------- */

async function init() {
  state.settings = await window.api.getSettings();
  state.sysInfo = await window.api.systemInfo();
  state.library = await window.api.getLibrary();

  applyTheme();
  renderServiceList();
  bindEvents();
  updateStatusBar();
  updateLibraryCount();
  populateModelPicker();
  checkConnection();
}

init();
