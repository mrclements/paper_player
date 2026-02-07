# Spotify for Research Papers (MVP)

A web-based application that finds relevant research papers and reads them aloud.

## Structure

- `apps/web`: Next.js frontend
- `apps/api`: FastAPI backend
- `apps/worker`: Celery worker for background processing (PDF ingestion, TTS)
- `packages/`: Shared libraries
- `infrastructure/`: Docker and config files

## Getting Started

### Prerequisites

- **WSL 2 (Ubuntu)** highly recommended for Windows users.
- Docker Desktop (running and integrated with WSL).
- Node.js (v18+)
- Python (v3.9+)

### Setup (WSL Recommended)

1. **Start Infrastructure**:
   Ensure Docker Desktop is running.
   ```bash
   docker-compose up -d
   ```
   *If you see "pipe error" on Windows, ensure Docker Desktop is started or switch to WSL.*

2. **Backend**:
   ```bash
   cd apps/api
   python -m venv venv
   .\venv\Scripts\Activate
   pip install -r requirements.txt
   uvicorn main:app --reload
   ```

3. **Frontend**:
   ```bash
   cd apps/web
   npm install
   npm run dev
   ```

4. **Worker**:
   ```bash
   cd apps/worker
   # (Requires backend venv to be active or its own)
   celery -A main worker --loglevel=info
   ```
