# The Last Crown

A server-authoritative, multiplayer AI-powered medieval political negotiation game set in the kingdom of Eldoria.

## Architecture
- **Backend (`backend/`)**: FastAPI + Uvicorn + WebSockets + Pydantic v2 + Prometheus (`/metrics`).
- **Dual-Mode Store**: Runs zero-dependency in-memory in local dev (`USE_INMEMORY_STORE=true`) or distributed with **Redis** (hot state, Lua token-bucket rate limiter, Streams, Pub/Sub) + **PostgreSQL/pgvector** (`USE_INMEMORY_STORE=false`).
- **Provider-Independent LLM Adapter**: Supports `groq`, `gemini`, `cerebras`, `openai` (OpenAI-compatible / vLLM), `ollama`, and `fallback` (deterministic offline medieval court mode).
- **Frontend (`frontend/`)**: Next.js + React + TypeScript + Tailwind CSS + Framer Motion.

## Quickstart (Local Development)

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### 3. Production Stack (Docker Compose)
```bash
cp .env.example .env
docker compose up --build
```
Access via Nginx at `http://localhost`, Prometheus at `http://localhost:9090`, Grafana at `http://localhost:3001`.
