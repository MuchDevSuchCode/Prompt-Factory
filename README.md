<div align="center">
  <img src="docs/images/logo.png" alt="Prompt Factory logo" width="180" />

  # Prompt Factory

  **AI-Powered Prompt Generation**

  A cross-platform desktop app that turns a plain-language idea into an expertly
  engineered prompt for 50 popular AI tools — powered by your own local LLM or a
  cloud API.

  ![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-2b6777)
  ![Electron](https://img.shields.io/badge/built%20with-Electron-47848F)
  ![License](https://img.shields.io/badge/license-MIT-green)

  **[Documentation site →](https://muchdevsuchcode.github.io/Prompt-Factory/)**
</div>

---

## What it does

You know *what* you want ("a moody cyberpunk street market in the rain") but not
the arcane syntax the target tool expects — Midjourney's `--ar`/`--stylize`
parameters, Stable Diffusion's negative prompts, Suno's `[Verse]`/`[Chorus]`
structure tags, or how to brief Claude Code on a refactor. Prompt Factory carries
that expertise for you: pick the target tool, describe your idea, and it
generates a polished, ready-to-paste prompt using the LLM of your choice.

![Prompt Factory generating a Midjourney prompt (dark theme)](docs/images/screenshot-dark.png)

## Features

- 🏭 **50 target services** with tool-specific prompt-engineering templates (see the full list below)
- 🖥️ **Local inference first** — works out of the box with **Ollama**, **LM Studio**, and **llama.cpp server**; your ideas never leave your network
- ☁️ **Cloud APIs** — **Claude (Anthropic)**, **GPT (OpenAI)**, and **Gemini (Google)** with live model-list fetching
- ⚡ **Streaming output** with a stop button and a Retry action
- 🎚️ **Detail control** — concise / standard / detailed results
- 🔀 **Model pulldown** right in the toolbar — switch the active model without opening Settings, with one-click list refresh (↻)
- 🔍 **Searchable catalog** grouped by category (Image, Video, Audio & Music, 3D, Code & Chat), plus a **full-page service browser** (⊞) with its own search bar and by-type / A–Z ordering
- 🗂️ **Prompt library** — save results, copy or export them later, export the whole library as JSON
- 📤 **Export** any prompt as `.txt`, `.md`, or `.json`
- 📊 **Status bar** showing hostname, active provider, current model, and live connection state
- 🌗 **Light & dark themes**, following your OS by default
- 📦 **Installers** for Windows (NSIS), macOS (DMG), and Linux (AppImage / deb) via electron-builder

## Supported services

| Category | Services |
|---|---|
| **Image** (14) | Midjourney · Nano Banana (Gemini) · DALL·E / GPT Image · Stable Diffusion · ComfyUI · FLUX · Ideogram · Leonardo AI · Adobe Firefly · Recraft · Krea AI · Playground · Microsoft Designer · Seedream |
| **Video** (11) | Sora · Runway · Kling AI · Luma Dream Machine · Pika · Veo (Google) · Hailuo (MiniMax) · Wan (Alibaba) · Hunyuan Video · HeyGen · Synthesia |
| **Audio & Music** (9) | Suno · Udio · ElevenLabs · Chatterbox TTS · Stable Audio · Riffusion · MusicGen (Meta) · PlayAI / Play.ht · OpenAI TTS |
| **3D** (5) | Meshy · Tripo AI · Rodin (Hyper3D) · Luma Genie · Spline AI |
| **Code & Chat** (11) | Claude Code · ChatGPT / GPT · Cursor · GitHub Copilot · v0 (Vercel) · Bolt.new · Lovable · Windsurf · Replit Agent · Perplexity · System Prompt (AI Agent) |

Each service has a hand-tuned system prompt that knows its conventions — e.g.
Stable Diffusion gets positive *and* negative prompts, ComfyUI adds suggested
sampler settings, Suno produces style tags plus fully structured lyrics, and
Chatterbox TTS includes `exaggeration`/`cfg_weight` recommendations.

## Screenshots

| Dark theme | Light theme |
|---|---|
| ![Dark theme](docs/images/screenshot-dark.png) | ![Light theme](docs/images/screenshot-light.png) |

| Service browser | Prompt library |
|---|---|
| ![Service browser](docs/images/screenshot-browser.png) | ![Library](docs/images/screenshot-library.png) |

| Settings |
|---|
| ![Settings](docs/images/screenshot-settings.png) |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 20 or newer (Node 22 recommended)
- npm (bundled with Node)
- At least one inference backend:
  - a **local server** — [Ollama](https://ollama.com), [LM Studio](https://lmstudio.ai), or [llama.cpp](https://github.com/ggml-org/llama.cpp)'s `llama-server` — **or**
  - an **API key** for Anthropic, OpenAI, or Google AI Studio

### Run from source

```bash
git clone https://github.com/MuchDevSuchCode/Prompt-Factory.git
cd Prompt-Factory
npm install
npm start
```

### Configure a provider

Open **⚙️ Settings** (bottom of the sidebar):

| Provider | Type | Default endpoint | Requires |
|---|---|---|---|
| Ollama | Local | `http://localhost:11434` | `ollama serve` running |
| LM Studio | Local | `http://localhost:1234/v1` | LM Studio's local server enabled |
| llama.cpp | Local | `http://localhost:8080/v1` | `llama-server -m model.gguf` running |
| Claude (Anthropic) | Cloud | api.anthropic.com | [API key](https://platform.claude.com/) |
| GPT (OpenAI) | Cloud | api.openai.com | [API key](https://platform.openai.com/) |
| Gemini (Google) | Cloud | aistudio.google.com | [API key](https://aistudio.google.com/) |

1. Pick a **Provider**.
2. For local providers, adjust the **Server URL** if your server runs elsewhere
   (e.g. another machine on your LAN: `http://halo.lan:8080/v1`). For cloud
   providers, paste your **API key**.
3. Click **🔄** to fetch the model list and pick a model (or type any model id).
4. **Test connection**, then **Save**. The status bar dot turns green when the
   provider is reachable.

### Generate your first prompt

1. Pick a service from the sidebar — use the search box to filter, or click **⊞**
   to browse all services full-page with search and by-type / A–Z ordering.
2. Describe what you want in plain language.
3. Pick a detail level and, if you like, switch the model straight from the
   toolbar pulldown (↻ refreshes the list from your provider), then click
   **Generate Prompt** (or press <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Enter</kbd>).
4. Watch the prompt stream in, then **📋 Copy**, **💾 Save** to the library, or
   **📤 Export** it to a file.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Enter</kbd> | Generate (from the idea box) |
| <kbd>Esc</kbd> | Close the settings dialog |

## Building installers

```bash
npm run dist         # package for the current platform
npm run dist:win     # Windows NSIS installer
npm run dist:mac     # macOS DMG
npm run dist:linux   # Linux AppImage + deb
```

Artifacts are written to `dist/`. Cross-platform notes:

- Build each target on its own OS where possible (macOS DMGs must be built on macOS).
- On Linux you may need `libfuse2` to run AppImages.

## How it works

```
┌────────────────────────┐        IPC         ┌──────────────────────────────┐
│  Renderer (src/)       │ ◄────────────────► │  Main process (main.js)      │
│  - service catalog     │  generate:chunk    │  - settings & library JSON   │
│  - UI, themes, library │  generate:done     │  - provider adapters:        │
│  - streaming display   │  models:list …     │    Ollama (NDJSON stream)    │
└────────────────────────┘                    │    OpenAI-compatible (SSE)   │
                                              │    Anthropic SDK (stream)    │
                                              │    Gemini (SSE)              │
                                              └──────────────────────────────┘
```

- **Renderer** (`src/`) is dependency-free vanilla JS — no build step.
- **Main process** (`main.js`) owns all network and file I/O. Claude calls use
  the official [`@anthropic-ai/sdk`](https://www.npmjs.com/package/@anthropic-ai/sdk);
  the other providers use native `fetch` with SSE/NDJSON stream parsing.
- **Service templates** live in [`src/services.js`](src/services.js) — adding a
  new service is a single object with an `id`, `name`, `category`, `icon`,
  `blurb`, and `system` prompt.

## Data & privacy

- Settings (including API keys, **stored in plain text**) and the prompt library
  live in your OS user-data folder:
  - Windows: `%APPDATA%\Prompt Factory\`
  - macOS: `~/Library/Application Support/Prompt Factory/`
  - Linux: `~/.config/Prompt Factory/`
- With a local provider, nothing ever leaves your machine/LAN.
- The app makes no telemetry or update calls.

## Adding a new service

Edit `src/services.js` and append an entry:

```js
{
  id: 'my-tool',
  name: 'My Tool',
  category: 'Image',        // Image | Video | Audio & Music | 3D | Code & Chat
  icon: '🛠️',
  blurb: 'One-line description shown in the header.',
  system: `${COMMON_RULES}

Target tool: My Tool.
- Describe the exact output format the tool expects…`,
},
```

Restart the app — the sidebar, search, and library pick it up automatically.

## License

[MIT](LICENSE)
