# Lazymeet

Local-first meeting intelligence tool for Google Meet. Lazymeet captures tab audio from Google Meet calls via a Chrome extension, transcribes and diarizes speech using WhisperX, extracts structured insights using a local LLM (or rule-based fallback), and presents the results in a polished React dashboard. Everything runs on your machine. No data leaves your network.

## What It Does

1. You join a Google Meet call in Chrome.
2. You click "Start Capture" in the Lazymeet extension.
3. Audio chunks are streamed from the browser tab to a local Node.js backend.
4. When you click "Stop", the backend merges the audio, sends it to a Python transcription worker, and extracts structured meeting intelligence.
5. You get a full report with: transcript (speaker-separated), executive summary, minutes of meeting, action items, decisions, blockers, solutions, work status, open questions, ownership attribution, and visual analytics.
6. You can download the report as PDF or plain text.

## Architecture

```
+-------------------+      +--------------------+      +---------------------+
|  Chrome Extension |----->|  Node/Express API  |----->|  Python Worker      |
|  (Manifest V3)    |      |  (localhost:3001)  |      |  (localhost:8321)   |
|                   |      |                    |      |                     |
|  - Tab audio      |      |  - Session mgmt   |      |  - WhisperX         |
|    capture        |      |  - Chunk storage   |      |  - Diarization      |
|  - Offscreen doc  |      |  - FFmpeg merge    |      |  - GPU/CPU auto     |
|  - Meet metadata  |      |  - Report gen      |      |                     |
+-------------------+      |  - PDF/TXT export  |      +---------------------+
                            +--------+-----------+
                                     |
                                     v
+-------------------+      +--------+-----------+      +---------------------+
|  React Dashboard  |<-----|  Filesystem Store  |      |  Ollama (optional)  |
|  (localhost:5173)  |      |  data/sessions/    |      |  - Structured       |
|                   |      |                    |      |    extraction       |
|  - Session list   |      +--------------------+      |  - Falls back to    |
|  - Report viewer  |                                   |    rule-based if    |
|  - Charts         |                                   |    unavailable      |
|  - PDF/TXT download                                   +---------------------+
+-------------------+
```

## Prerequisites

| Requirement       | Version   | Purpose                        |
|--------------------|-----------|--------------------------------|
| Node.js            | >= 20.x   | Backend API + web frontend     |
| pnpm               | >= 9.x    | Package manager                |
| Python             | >= 3.10   | Transcription worker           |
| FFmpeg             | >= 6.x    | Audio merge and conversion     |
| Chrome             | >= 120    | Extension host                 |
| NVIDIA GPU + CUDA  | Optional  | Faster transcription           |
| Ollama             | Optional  | Local LLM for extraction       |

### Hugging Face Token

A Hugging Face token is required for speaker diarization. You must:

1. Create an account at https://huggingface.co
2. Accept the user agreement for `pyannote/speaker-diarization-3.1` at https://huggingface.co/pyannote/speaker-diarization-3.1
3. Accept the user agreement for `pyannote/segmentation-3.0` at https://huggingface.co/pyannote/segmentation-3.0
4. Generate a token at https://huggingface.co/settings/tokens
5. Add the token to `services/transcription-worker/.env`

Without a valid token, transcription will still work but without speaker separation.

## Project Structure

```
lazymeet/
  README.md
  package.json
  pnpm-workspace.yaml
  tsconfig.base.json
  apps/
    web/                  # React + Vite + TailwindCSS dashboard
    server/               # Node.js + Express API backend
    extension/            # Chrome extension (Manifest V3)
  services/
    transcription-worker/ # Python FastAPI + WhisperX worker
  shared/
    types/                # Shared TypeScript type definitions
  scripts/
    dev/                  # Setup and smoke test scripts
    build/                # Build helper scripts
  data/
    sessions/             # Session data (chunks, transcripts, reports)
    temp/                 # Temporary processing files
```

## Installation

### Step 1: Clone and install Node dependencies

```bash
cd C:\Users\ADMIN\Documents\8.Lazemeet
pnpm install
```

### Step 2: Set up environment files

The `.env` files are already created with defaults. Review and adjust if needed:

- `apps/server/.env` -- API port, FFmpeg path, worker URL, Ollama config
- `apps/web/.env` -- API URL
- `services/transcription-worker/.env` -- Model, device, HF token

### Step 3: Set up the Python transcription worker

```bash
cd services\transcription-worker
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

On first run, WhisperX will download model weights (several GB). This only happens once.

### Step 4: Build the Chrome extension

```bash
pnpm --filter @lazymeet/extension build
```

### Step 5: Generate extension icons

```bash
scripts\build\generate-icons.bat
```

Then copy the `public/manifest.json` and `public/icons/` into `apps/extension/dist/`:

```bash
copy apps\extension\public\manifest.json apps\extension\dist\
xcopy apps\extension\public\icons apps\extension\dist\icons\ /I /Y
```

### Step 6: Load the extension in Chrome

1. Open `chrome://extensions` in Chrome.
2. Enable "Developer mode" (toggle in top right).
3. Click "Load unpacked".
4. Select the `apps/extension/dist` folder.
5. The Lazymeet icon should appear in your toolbar.

## Running

Open three terminals and start each service:

```bash
# Terminal 1: API Server
pnpm dev:server

# Terminal 2: Web Dashboard
pnpm dev:web

# Terminal 3: Transcription Worker
cd services\transcription-worker
.venv\Scripts\activate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8321 --reload
```

Or start all Node services at once:

```bash
pnpm dev:all
```

The worker must be started separately since it runs in a Python virtual environment.

### Optional: Start Ollama

If you have Ollama installed and want LLM-based extraction:

```bash
ollama serve
ollama run gemma4:e4b
```

If Ollama is not running, the system will fall back to rule-based extraction automatically.

## Usage

1. Start all three services (server, web, worker).
2. Open a Google Meet call in Chrome.
3. Click the Lazymeet extension icon in the Chrome toolbar.
4. Click "Start Capture". The status indicator will turn red and pulse.
5. Conduct your meeting normally. Audio is captured from the tab.
6. When the meeting ends, click "Stop Capture".
7. Open the dashboard at http://localhost:5173.
8. Wait for the session status to change to "completed".
9. Click "View Report" to see the full meeting intelligence report.
10. Download as PDF or TXT using the buttons in the report header.

## API Endpoints

| Method | Path                          | Description              |
|--------|-------------------------------|--------------------------|
| POST   | /api/sessions/start           | Start a new session      |
| POST   | /api/sessions/:id/chunks      | Upload an audio chunk    |
| POST   | /api/sessions/:id/stop        | Stop and process session |
| GET    | /api/sessions                 | List all sessions        |
| GET    | /api/sessions/:id             | Get session metadata     |
| GET    | /api/sessions/:id/report      | Get structured report    |
| GET    | /api/sessions/:id/report/txt  | Download TXT report      |
| GET    | /api/sessions/:id/report/pdf  | Download PDF report      |
| DELETE | /api/sessions/:id             | Delete a session         |
| GET    | /api/health                   | System health check      |

## Report Contents

Each meeting report includes:

- **Executive Summary** -- Key takeaways in bullet form.
- **Minutes of Meeting** -- Chronological discussion points.
- **Decisions** -- What was decided, by whom.
- **Action Items** -- Tasks with owner, priority, status, and due date.
- **Blockers** -- Problems, impact, and next steps.
- **Proposed Solutions** -- Ideas raised during the meeting.
- **Work Status** -- Completed, in-progress, and pending items.
- **Open Questions** -- Questions that were not resolved.
- **Participants** -- Speaker talk time and turn counts.
- **Transcript** -- Full speaker-attributed, timestamped transcript.
- **Metrics** -- Meeting analytics (speaker counts, turn lengths, distributions).
- **Visual Charts** -- Talk time bar chart, work status distribution.

## Troubleshooting

### Extension shows "Active tab is not a Google Meet page"

Make sure the active tab is on `meet.google.com` before clicking Start. The extension only works on Google Meet pages.

### "Failed to start session" in extension

The API server is not running. Start it with `pnpm dev:server`.

### Transcription worker is offline

Start the Python worker. If you see import errors, ensure all dependencies are installed in the virtual environment.

### FFmpeg not found

Check the `FFMPEG_PATH` in `apps/server/.env`. It should point to the directory containing `ffmpeg.exe`.

### Diarization fails

Ensure your Hugging Face token is valid and you have accepted the model agreements (see Prerequisites). Transcription will still work without diarization, but speaker labels will be missing.

### PDF generation fails

Puppeteer needs to download Chromium on first run. Ensure you have internet access during the first PDF generation. Subsequent runs use the cached browser.

### Ollama extraction fails

This is non-critical. The system will automatically fall back to rule-based extraction. A warning will appear in the report.

## Limitations

- Google Meet only. No support for Zoom, Teams, or other platforms.
- Chrome only. Firefox, Safari, and Edge are not supported.
- Post-meeting processing only. No live transcription during the call.
- Single user. No accounts, authentication, or shared access.
- Audio quality depends on the tab audio capture. Background noise, poor microphone quality, or overlapping speakers may reduce transcription accuracy.
- Rule-based extraction (when Ollama is unavailable) produces lower quality insights compared to LLM-based extraction.
- Speaker diarization labels are generic (Speaker 1, Speaker 2). The system does not identify participants by name unless Meet DOM metadata is available.

## Privacy

All processing happens locally on your machine:

- Audio is captured from the Chrome tab and stored on your local filesystem.
- Transcription runs locally via WhisperX.
- Extraction runs locally via Ollama or rule-based heuristics.
- No audio, transcript, or report data is sent to any external server.
- The only external network call is the initial model download from Hugging Face (one-time).

## Future Improvements

- Support for additional meeting platforms.
- Live transcription during meetings.
- Speaker identification from Meet participant names.
- Meeting recording archival and search.
- Custom extraction templates.
- Multi-language support.
- Configurable model selection from the UI.
- Meeting comparison and trend analysis across sessions.

## License

This project is for personal and educational use.
