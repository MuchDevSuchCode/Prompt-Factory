# Prompt Factory

**AI-Powered Prompt Generation** — a cross-platform desktop app (Windows / macOS / Linux) that turns a plain-language idea into an expertly engineered prompt for 20 popular AI tools.

![Prompt Factory](assets/logo.png)

## Features

- **20 target services** across Image, Video, Audio & Music, 3D, and Code & Chat:
  - **Image:** Midjourney, Nano Banana (Gemini), DALL·E / GPT Image, Stable Diffusion, ComfyUI, FLUX, Ideogram
  - **Video:** Sora, Runway, Kling AI, Luma Dream Machine, Pika
  - **Audio & Music:** Suno, Udio, ElevenLabs, Chatterbox TTS
  - **3D:** Meshy, Tripo AI
  - **Code & Chat:** Claude Code, ChatGPT / GPT
- **Local inference** out of the box: Ollama, LM Studio, llama.cpp server
- **Cloud APIs:** Claude (Anthropic), GPT (OpenAI), Gemini (Google)
- Searchable service catalog, streaming output, copy / save / export
- Prompt library persisted between sessions (export as JSON)
- Status bar with hostname, provider, current model, and live connection state
- Light & dark themes (follows the OS by default)

## Getting started

```bash
npm install
npm start
```

### Configure a provider

Open **Settings** (bottom of the sidebar):

| Provider | Default endpoint | Needs |
|---|---|---|
| Ollama | `http://localhost:11434` | Ollama running (`ollama serve`) |
| LM Studio | `http://localhost:1234/v1` | LM Studio local server enabled |
| llama.cpp | `http://localhost:8080/v1` | `llama-server` running |
| Claude (Anthropic) | api.anthropic.com | API key |
| GPT (OpenAI) | api.openai.com | API key |
| Gemini (Google) | generativelanguage.googleapis.com | API key |

Click **🔄** to fetch the model list, pick a model, **Test connection**, then **Save**.

> **Note:** API keys are stored in plain text in your OS user-data folder
> (`%APPDATA%/prompt-factory` on Windows, `~/.config/prompt-factory` on Linux,
> `~/Library/Application Support/prompt-factory` on macOS).

### Usage

1. Pick a service from the sidebar (or search).
2. Describe what you want in plain language.
3. Choose a detail level and hit **Generate Prompt** (Ctrl/Cmd+Enter).
4. Copy, save to the library, or export the result.

## Building distributables

```bash
npm run dist        # current platform
npm run dist:win    # Windows NSIS installer
npm run dist:mac    # macOS DMG
npm run dist:linux  # AppImage + deb
```

## Tech

Electron + vanilla JS renderer (no build step). Streaming inference in the main
process: official `@anthropic-ai/sdk` for Claude, native `fetch`/SSE for OpenAI,
Gemini, and the OpenAI-compatible local servers; NDJSON for Ollama.
