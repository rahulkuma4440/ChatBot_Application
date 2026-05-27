# ChatBot App

A full-stack AI chatbot with multi-provider LLM support, real-time streaming, persistent conversation history, and a live analytics dashboard — built as a microservices system.

---

## Setup Instructions

### Prerequisites

- Node.js ≥ 18
- Redis running locally (`redis-server`) or a Redis Cloud URL
- PostgreSQL database (local or [Neon](https://neon.tech) free tier)
- API keys for Groq and/or OpenAI

---

### 1. Clone the repo

```bash
git clone https://github.com/rahulkuma4440/ChatBot_Application.git
cd ChatBot_App
```

### 2. Configure environment variables

**`backend/.env`**
```env
PORT=4000
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
REDIS_URL=redis://localhost:6379
GROQ_API_KEY=your_groq_api_key
OPENAI_API_KEY=your_openai_api_key
JWT_SECRET=your_jwt_secret
```

**`ingestion-service/.env`**
```env
PORT=5001
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
REDIS_URL=redis://localhost:6379
```

---

### 3. Set up the database

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
```

### 4. Start all three services

Open three terminals:

```bash
# Terminal 1 — Backend API
cd backend && npm run dev
# Runs on http://localhost:4000

# Terminal 2 — Ingestion Service
cd ingestion-service && npm install && npm run dev
# Runs on http://localhost:5001

# Terminal 3 — Frontend
cd frontend && npm install && npm run dev
# Runs on http://localhost:5173
```

---

## Architecture Overview

The app is split into three services:

```
┌──────────────┐      SSE Streaming       ┌─────────────────────┐
│              │ ───────────────────────► │                     │
│   Frontend   │                          │      Backend        │
│  (React 19)  │ ◄──────────────────────  │   Express · :4000   │
│    Vite      │   REST (conversations)   │                     │
└──────────────┘                          └──────────┬──────────┘
       │                                             │
       │  GET /stats/*                         Redis │ Stream (xadd)
       │                                             ▼
       │                                  ┌─────────────────────┐
       └────────────────────────────────► │  Ingestion Service  │
                                          │  Express · :5001    │
                                          │  Redis Consumer     │
                                          └──────────┬──────────┘
                                                     │ Prisma
                                                     ▼
                                          ┌─────────────────────┐
                                          │     PostgreSQL       │
                                          └─────────────────────┘
```

**Backend (`:4000`)** — handles all chat logic. It calls the LLM provider, streams the response back to the frontend via Server-Sent Events, saves messages to Postgres, and fires an inference log event onto a Redis Stream asynchronously.

**Ingestion Service (`:5001`)** — runs a Redis consumer group in a background loop. It reads inference log events off the stream, redacts PII from prompts and responses, writes the clean log to Postgres, and exposes `/stats/*` endpoints that power the dashboard.

**Frontend (`:5173`)** — React app with two tabs: Chat (SSE-driven conversation UI with a provider toggle) and Dashboard (live analytics charts via Recharts).

---

## Schema Design Decisions

```prisma
Conversation  ──< Message
Conversation  ──< InferenceLog
```

**Three core models:**

- **`Conversation`** — a session identified by a UUID. Created on the first message. Stores a `title` (first 50 chars of the opening message) for the sidebar list.

- **`Message`** — one row per turn. Stores `role` (`user` / `assistant`) and `content`. Ordered by `createdAt` so full conversation history can be replayed in order.

- **`InferenceLog`** — one row per LLM call. Tracks provider, model, latency, token counts, status, and truncated previews of input/output. Linked to `Conversation` so analytics can be scoped per session if needed. PII is redacted before this row is written.

**Why separate `Message` and `InferenceLog`?**
Messages are what the user cares about — the chat thread. Inference logs are operational data — latency, tokens, errors. Mixing them in one table would couple product features to observability concerns. Keeping them separate means the dashboard can be torn out or replaced without touching the chat logic.

**Why UUID primary keys everywhere?**
Sessions are created on the frontend before the first API response arrives. Using a UUID lets the client generate the `sessionId` optimistically without a database round-trip.

---

## Tradeoffs Made

**Redis Streams over direct DB writes for logging**
After each LLM response, the backend does a non-blocking `redis.xadd()` and moves on. The ingestion service processes the event asynchronously. This keeps chat latency unaffected by analytics writes, but it introduces eventual consistency — the dashboard lags by however long the consumer loop takes. For a production system that's acceptable; for real-time alerting it would need rethinking.

**SSE over WebSockets**
SSE is unidirectional (server → client) and much simpler to set up — no handshake, no socket management, works over plain HTTP. Since the only streaming needed is the LLM token stream from server to client, SSE is the right fit. WebSockets would add complexity for no benefit here.

**Shared database between backend and ingestion service**
Both services use the same Postgres instance and the same Prisma schema. This was a pragmatic choice to avoid syncing two schemas. In a stricter microservices setup each service would own its data and communicate via API or events. For this scope, sharing the DB is a reasonable shortcut.

**Provider abstraction via the OpenAI SDK**
Both Groq and OpenAI are accessed through the `openai` npm package (Groq exposes an OpenAI-compatible API). This means switching or adding providers is a one-line config change, but it ties the abstraction to OpenAI's interface — providers with incompatible APIs (e.g. Anthropic's native SDK) would need an adapter.

**No authentication on chat endpoints**
JWT infrastructure is in the schema (`User` model, `bcryptjs`, `jsonwebtoken` dependencies) but the routes aren't protected. Conversations are currently accessible to anyone who knows the session UUID. This was deprioritised to focus on core chat and observability features.

---

## What I Would Improve With More Time

**Add authentication end-to-end** — the User model and JWT dependencies are already in place. Wiring up login/register routes and protecting `/api/chat/*` behind a JWT middleware is the next logical step.

**Retry and dead-letter handling in the Redis consumer** — if `processLog()` throws, the message is never acknowledged and will be retried on the next consumer restart via `XPENDING`. There's no cap on retries or a dead-letter queue, so a malformed event can block indefinitely. Adding a retry counter and moving failed messages to a separate stream would make the consumer production-safe.

**Rate limiting and request queuing** — nothing prevents a user from flooding the backend with concurrent LLM calls. Adding a per-session request queue and a global rate limiter (e.g. `express-rate-limit`) would protect API quota and keep costs predictable.

**Dockerise the stack** — a `docker-compose.yml` spinning up the backend, ingestion service, Postgres, and Redis would reduce the setup from four manual steps to one `docker compose up`, making it much easier to run locally or deploy.

---

## Architecture Notes

### Ingestion Flow

Every LLM response triggers a log event. The flow is:

```
Backend (chat.js)
  │
  ├── 1. Stream LLM tokens to client via SSE
  ├── 2. Accumulate full response in memory
  ├── 3. Save user + assistant messages to Postgres (blocking)
  └── 4. redis.xadd('inference-logs', ...) ← fire-and-forget, non-blocking
                │
                ▼
         Redis Stream
         (key: inference-logs, capped at 10,000 entries with MAXLEN ~)
                │
                ▼
         Ingestion Service — redisConsumer.js
         ├── Consumer group: inference-group / consumer-1
         ├── XREADGROUP BLOCK 5000ms — polls for new entries
         ├── redactPII(inputPreview, outputPreview)
         ├── prisma.inferenceLog.create(...)
         └── XACK ← acknowledges message only after successful DB write
```

The backend treats step 4 as best-effort. If Redis is down, the log is silently dropped via `.catch(console.error)` — chat is unaffected. Inference logs are observability data, not user data, so this is an acceptable loss.

---

### Logging Strategy

**What is logged:**
Each LLM call produces one `InferenceLog` row containing: provider, model, latency in ms, prompt/completion/total token counts, status (`success` / `error`), and 100-character truncated previews of the input and output.

**What is not logged:**
Full message content is never stored in `InferenceLog`. Only a truncated preview, and that preview is PII-redacted before write. Full content lives in the `Message` table, which is a user-facing product concern — not an observability concern.

**PII redaction happens in the ingestion service, not the backend.** This means the raw event in the Redis stream may briefly contain unredacted text. The assumption here is that Redis is an internal, trusted service. If that assumption changes (e.g. Redis is shared or cloud-hosted), redaction should be moved to the backend before the `xadd`.

**Why truncate to 100 characters?**
Log previews are for debugging failed or slow calls, not for auditing full conversations. Keeping them short bounds storage growth and minimises the surface area for data leaks.

**Stream retention:**
The Redis stream is capped at `MAXLEN ~ 10000`. The `~` modifier makes trimming approximate (more efficient than exact). At typical usage this represents thousands of sessions before any events are evicted, but there is no persistence guarantee — Redis is treated as a lossy buffer, not a source of truth.

---

### Scaling Considerations

**Backend is stateless** — each request carries its own `sessionId` and `conversationHistory` in the body. Multiple backend instances can run behind a load balancer without any shared in-process state.

**Redis Stream as a work queue** — because the ingestion service uses a consumer group (`XREADGROUP`), multiple consumer instances can be added to process logs in parallel. Each message is delivered to exactly one consumer. Scaling from one consumer to many requires no code changes — just start more instances with different `CONSUMER_NAME` values.

**Postgres is the bottleneck** — both services write to the same Postgres instance. Under high load the `InferenceLog` insert path in the ingestion service will hit connection pool limits first. Mitigation options: increase pool size, batch inserts, or use a write-optimised store (e.g. TimescaleDB) for log data.

**Frontend is a static Vite build** — it has no server-side state and can be deployed to any CDN or static host. API URLs (`localhost:4000`, `localhost:5001`) are currently hardcoded in the source; they would need to be driven by environment variables for a real deployment.

**SSE connections are long-lived** — each active chat message holds an open HTTP connection for the duration of streaming. Under high concurrency this can exhaust file descriptors. Node.js handles this well up to a few thousand concurrent streams, but a reverse proxy with a connection limit (e.g. nginx's `worker_connections`) needs to be sized accordingly.

---

### Failure Handling Assumptions

**Redis unavailable:**
The backend catches `xadd` errors silently and continues. Chat works; inference logs are lost for that window. The ingestion service will crash-loop on startup if Redis is unreachable, since `initStream` runs before the HTTP server starts accepting traffic.

**Postgres unavailable:**
Both services will fail hard. Chat messages won't save and the consumer will throw on every event, leaving messages unacknowledged in the stream. On reconnect, `XPENDING` will allow the consumer to replay any unacknowledged messages — so logs are not lost, just delayed, as long as the stream entries haven't been evicted by `MAXLEN`.

**LLM provider error:**
If the provider throws before streaming starts, the backend catches the error and writes `data: {"error": "..."}` to the SSE stream. The frontend displays "Error: could not get a response." No partial message is saved. The Redis log event is still pushed with `status: 'error'` so the failure shows up in the dashboard error rate.

**Partial stream / mid-stream failure:**
If the connection drops mid-stream, the `for await` loop in the backend exits early. Whatever tokens accumulated in `fullReply` at that point are saved to the `Message` table as the assistant's response. This is a silent truncation — the user sees an incomplete reply with no error indicator. A production fix would track stream completion state and mark partial messages differently.

**Consumer restart / duplicate processing:**
If the consumer process crashes after writing to Postgres but before calling `XACK`, the message will be redelivered on restart. This means a given `InferenceLog` row could be inserted twice. There is no idempotency guard currently — adding an `upsert` keyed on `log.id` in `processLog` would make it safe to retry.
