# The Last Crown

[![The Last Crown CI](https://github.com/Ibis-L/Act2_active_novel/actions/workflows/ci.yml/badge.svg)](https://github.com/Ibis-L/Act2_active_novel/actions/workflows/ci.yml)

**Live Demo:** https://the-last-crown-frontend.vercel.app/  
**Backend API Health:** https://the-last-crown-api.onrender.com/health

> *Note: Hosted on free-tier cloud infrastructure (Vercel + Render + Neon + Upstash). If the backend has been idle, the first request may take ~30–50 seconds to wake up.*

A server-authoritative, real-time multiplayer AI-powered medieval political negotiation game set in the kingdom of **Eldoria**. Two rival princes compete over 15 minutes to win the votes of six court nobles—each with isolated memories, moral compasses, political influence weights, and a secret seventh tie-breaker.

---

## System Architecture

```mermaid
flowchart TD
    Browser["Player Browser (Next.js 16 + 2D Castle Canvas)"] -->|HTTPS/WSS Edge TLS or Local HTTP| Nginx["Reverse Proxy (Vercel/Render Edge or Nginx)"]
    Nginx -->|/api & /ws| Gateway["FastAPI WebSocket & REST Gateway"]
    Gateway -->|First-Frame JWT + IP Rate Limit| Auth["Auth & Guardrail Screening"]
    Auth -->|XADD Stream per match_id:npc_id| Streams["Redis Streams + ZSET Deadlines"]
    Streams --> Workers["Async NPC Worker Pool"]
    Workers -->|Retrieve Scoped Memories| PG["PostgreSQL + pgvector (Vector 64)"]
    Workers -->|Dialogue & Rubric Evaluation| LLM["Provider-Agnostic LLM Adapter (Groq / Gemini / OpenAI / Ollama)"]
    Workers -->|Atomic State + Influence Scoring| Engine["Deterministic Game Engine"]
    Engine --> RedisState["Redis Hot State & Pub/Sub"]
    RedisState -->|Broadcast| Gateway
    Gateway -->|/metrics| Prom["Prometheus + Grafana"]
```

---

## Key Features
- **Solo vs. AI Rival & 2-Player Multiplayer:** Play solo against an adaptive AI prince or share a 6-character room code for a real-time 2-player match on the same device, across devices, or over the internet.
- **3D Deck-of-Cards Drafting & Ambition-Risk Scandals:** Sequential 2-round card deal with weighted historical scandals and rare combination scandals (`Public Hypocrisy`, `Double-Crossing Reputation`, `Questionable Victory`).
- **Full-Screen 2D Grand Palace & Door Navigation:** Walk with `WASD`/Arrows, click, or mobile touch D-pad across the **Throne Room**, **War Council**, **Royal Archives**, and **Royal Gardens**, with live rival presence as they pass through chambers.
- **2-Stage Court Audience & Rubric Evaluator:** Brief small talk transitions into a hidden ~3-minute domain/trait/scandal-unlocked inquiry evaluated by an impartial LLM rubric. Score `< -5` triggers hostile dismissal; `>= +10` locks the noble's vote against your rival.
- **Deterministic Influence Network & 3–3 Tie-Break:** Exact influence weights (`0.7` superior / `0.3` mutual) and **Sir Rowan's** independent respect tie-breaker, revealed in a multi-stage animated Throne Room Voting Ceremony.
- **Optional BYOK Groq API Key & Auto-Cleanup:** Each player may optionally supply their own Groq API key at match start for dedicated throughput in 2-player matches; keys are Fernet-encrypted in transit/storage and purged automatically along with ephemeral session data when the match ends.
- **Prompt-Injection Guardrails & Strict Isolation:** Dual-layer guardrail screening, first-frame WebSocket JWT authentication, and per-`(match_id, npc_id, player_id)` memory isolation prevent opponent data leaks and LLM manipulation.

---

## Measured Benchmarks & AI Cost

### 1. Live Docker Stack (`k6` — 50 Concurrent VUs, Nginx → FastAPI → Redis → PostgreSQL)
Measured via `k6 run load_tests/k6_match_load.js` (407 full match lifecycles, 1,221 HTTP requests, 407 WebSocket sessions):

| Metric | Measured Result |
| :--- | :--- |
| **Max Concurrent VUs / Matches** | `50 VUs` (`407` completed match lifecycles in 60s) |
| **HTTP Error Rate (`http_req_failed`)** | **`0.00%`** (`0 / 1,221` failed; `100%` check pass rate) |
| **HTTP Latency (median / p95)** | `257.56 ms` / `3.04 s` *(measured before parallelizing 14 sequential `submit_draft` DB writes; single Uvicorn worker)* |
| **WebSocket Connect Latency (p50 / p95)** | `28.25 ms` / `71.46 ms` |
| **Estimated AI Cost per 15-min Match** | ~12k–18k total tokens (~`< $0.01` on Groq / Gemini Flash) |

> **Latency Root Cause & Fix:** The initial `3.04 s` p95 HTTP latency during the 50-VU `k6` burst was caused by `submit_draft` executing 14 sequential NPC state initializations (`7 NPCs × 2 players`) on a single Uvicorn worker. `submit_draft` and `finalise_match` have since been parallelized with `asyncio.gather()`, and live turn PostgreSQL writes were moved off the hot path.

### 2. Local In-Process ASGI Benchmark (`load_tests/local_benchmark.py`, 25 Match Flows)
| Metric | Measured Result |
| :--- | :--- |
| **HTTP API Latency (p50 / p95)** | `6.82 ms` / `11.47 ms` |
| **WebSocket Auth + Move (p50 / p95)** | `10.80 ms` / `15.49 ms` |
| **IP Rate Limiter Enforcement** | Enforced `HTTP 429` cleanly at `20 RPM` |

To run the full distributed `k6` load test against Docker (`Nginx + FastAPI + Redis + PostgreSQL`):
```bash
docker compose up --build -d
BASE_URL=http://localhost k6 run load_tests/k6_match_load.js
```

---

## Quickstart

### Option A: Local Development

1. **Configure Environment**
   Copy `.env.example` to `.env` and set `GROQ_API_KEY` (and `JWT_SECRET` for production).

2. **Backend**
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

3. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:3000`.

### Option B: Full Distributed Stack (Docker Compose)
```bash
docker compose up --build -d
```
Runs **Nginx**, **FastAPI**, **Next.js**, **Redis**, **PostgreSQL (`pgvector`)**, **Prometheus**, and **Grafana**.

---

## Testing & Quality Checks

- **Backend Unit, Guardrail, AI Eval & Lifecycle Tests:**
  ```bash
  python -m pytest backend/tests -v
  ```
- **Frontend Lint & Production Build:**
  ```bash
  cd frontend
  npm run lint
  npm run build
  ```
- **Playwright End-to-End Tests:**
  ```bash
  cd frontend
  npx playwright test
  ```

---

## Project Structure

```text
├── backend/
│   ├── app/                # FastAPI gateway, deterministic engine, LLM adapter, Redis/PG store
│   ├── alembic/            # Database migrations
│   ├── tests/              # Unit, adversarial guardrail, AI eval & recovery tests
│   └── Dockerfile
├── frontend/
│   ├── src/                # Next.js 16 App Router, 2D Palace Canvas, 3D card draft, voting ceremony
│   ├── e2e/                # Playwright end-to-end tests
│   └── Dockerfile
├── load_tests/             # k6 distributed load test & local ASGI benchmark
├── monitoring/             # Prometheus & Grafana configuration
├── nginx/                  # Reverse proxy & WebSocket routing config
├── .github/workflows/      # GitHub Actions CI pipeline
└── docker-compose.yml
```

---

## Free Cloud Deployment Stack
- **Frontend:** Vercel (`Root Directory: frontend`, set `NEXT_PUBLIC_API_URL` & `NEXT_PUBLIC_WS_URL`)
- **Backend:** Render or Koyeb (`Root Directory: backend`, supports persistent WebSockets & background deadline watcher)
- **Database:** Neon Free PostgreSQL (`pgvector` pre-installed)
- **Redis:** Upstash Redis Free (`rediss://...` for Streams, Pub/Sub, Lua rate-limiting & ZSET deadlines)
- **LLM & Embeddings:** Groq (`LLM_PROVIDER=groq`) + optional Gemini (`EMBEDDING_PROVIDER=gemini`)
