# Interview Saathi

Voice-first AI interview coach for Bharat. Practise interviews by speaking in English, Hindi or Hinglish — live captions, live hints when you fumble, feedback in your own language.

Theme: Education — skilling and employability.

## Quick start (no API key needed)

```bash
git clone <repo-url>
cd interview-saathi
docker compose up --build
```

Open http://localhost:3000 in Google Chrome and allow microphone access.

Runs in Demo Mode: browser voice + context-aware question bank + rule-based scoring. AI-only features show "API key required".

## Enable full AI & Sarvam natural female voice (optional)

```bash
cp .env.example .env
```

Add `SARVAM_API_KEY` (for natural Bulbul v3 female voices, Saaras v3 Indian STT, and Sarvam-105B conversational interviews) and/or `GEMINI_API_KEY` to `.env`, then run:

```bash
docker compose up --build
```

## Demo Mode vs Full AI Mode

| Capability | Demo Mode (No API key) | Full AI Mode (`SARVAM_API_KEY` / `GEMINI_API_KEY`) |
| --- | --- | --- |
| Speech-to-text | Browser Web Speech API (`en-IN` / `hi-IN`) | Web Speech API + Sarvam **Saaras v3** (`saaras:v3`) Indian/Hinglish codemix STT |
| Text-to-speech | Natural female browser `speechSynthesis` with live word captions | Sarvam **Bulbul v3** (`bulbul:v3`) fluent female voices (`priya`, `ishita`, `ritu`, `kavya`) with automatic browser fallback |
| Conversation brain | Local `DemoBrain` with topic memory & relevance scoring | Server-side **Sarvam-105B-Conversations** (`sarvam-105b-conversations`) with Gemini fallback & Demo safety net |
| Follow-ups | Rule-based contextual follow-ups referencing your topics | Natural, human-like conversational follow-ups tailored to your exact answer |
| Scoring | Browser-side metrics (fillers, fumbles, WPM, keyword coverage) | Browser-side metrics + personalized AI qualitative coaching |
| Feedback | Localized template coaching + curated sample answers | Personalised AI feedback + better answers rewritten from yours |

## How the modes are separated

- Server reads `SARVAM_API_KEY` and `GEMINI_API_KEY` at startup and `GET /api/config` tells the frontend which voice and brain engines to use.
- API keys never reach the browser; only `/api/ai/*`, `/api/tts`, and `/api/sarvam/*` server routes use them.
- `speak()` uses a three-tier waterfall: pre-recorded audio (`public/audio/{lang}/{id}.wav` via `manifest.json`) → server `/api/tts` (per sentence with 200ms pauses) → natural female browser voice fallback.
- Any AI or TTS failure, timeout (>8s), or rate limit falls back cleanly so the interview never breaks.

## Pre-recorded demo audio (optional)

With `SARVAM_API_KEY` set in `.env`, pre-generate natural `.wav` files for all fixed lines (`src/data/voiceLines.ts`) and every question, follow-up, and hint (`src/data/questionBank.ts`) so Demo Mode speaks with studio-quality audio even without an API key:

```bash
npm run generate:audio          # skips files that already exist
npm run generate:audio -- --force   # regenerates all files
```

Generated files are stored in `public/audio/{lang}/{id}.wav` with `public/audio/manifest.json`.

## Live site

The public live site runs the same code with `GEMINI_API_KEY` set in the hosting platform's environment settings, protected by per-IP and global daily rate limits.

## Environment variables

All variables are **optional**. Without `GEMINI_API_KEY`, the app runs completely in Demo Mode.

| Variable | Default | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(empty)* | Google Gemini API key (server-side only). Enables Full AI Mode. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID used by `/api/ai/*` routes. |
| `FORCE_DEMO_MODE` | `false` | Set to `true` to force Demo Mode even if a key is present. |
| `AI_RATE_LIMIT_PER_MINUTE` | `20` | Max AI requests per IP per minute on the live server. |
| `AI_DAILY_LIMIT` | `500` | Global daily cap on AI requests (resets at midnight). |
| `SARVAM_API_KEY` | *(empty)* | Optional. Enables Sarvam AI human-like female voice (`bulbul:v3`), Indian STT (`saaras:v3`), and conversational interviewer (`sarvam-105b-conversations`). |
| `SARVAM_STT_MODEL` | `saaras:v3` | Optional. Sarvam speech-to-text model (supports Hindi, English, and Hinglish codemix). |
| `SARVAM_STT_REALTIME_MODEL` | `saaras:v3-realtime` | Optional. Sarvam real-time speech-to-text model. |
| `SARVAM_TTS_MODEL` | `bulbul:v3` | Optional. Sarvam natural text-to-speech voice model. |
| `SARVAM_TTS_SPEAKER` | `priya` | Optional. Default female Bulbul v3 voice speaker (`priya`, `ishita`, `ritu`, `kavya`). |
| `SARVAM_LLM_MODEL` | `sarvam-105b-conversations` | Optional. Sarvam conversational LLM for fluent human-like mock interviews. |
| `PORT` | `3000` | Server port (bound to `0.0.0.0`). |

## Browser support

Google Chrome or Microsoft Edge is recommended for Web Speech API voice recognition. Speech recognition requires an internet connection. On Firefox or browsers without Web Speech support, use the built-in **"Type instead"** fallback.

## Privacy

No audio is stored on the server. Speech recognition runs in the browser and your last 10 practice reports stay locally in your browser's `localStorage`.

## Roadmap

- Regional Indian languages (Tamil, Telugu, Bengali, Marathi, Kannada, Gujarati) via Sarvam AI
- Real-time voice-to-voice interviews
- Resume-based personalised question generation
- College placement coordinator dashboard

## Local development

```bash
npm install && npm run dev
```

Open http://localhost:3000.
