# HFME 2.0

Realtime AI behavioral analytics for multi-step workflows. HFME now streams live behavioral events, recalculates friction every second, detects anomalies, forecasts risk, and pushes fresh natural-language guidance into the dashboard, workflow views, and admin console.

## Screenshots

### Dashboard
![HFME dashboard](public/screenshots/dashboard.png)

### Workflows
![HFME workflows](public/screenshots/workflows.png)

### Workflow Detail
![HFME workflow detail](public/screenshots/workflow-detail.png)

### Admin
![HFME admin](public/screenshots/admin.png)

## What Changed

- FastAPI now exposes a realtime SSE stream at `/events/stream`.
- A background worker continuously ingests live behavior batches and runs anomaly detection, prediction, and explanation refreshes.
- Redis Pub/Sub and a Redis queue are used when Redis is available, with an in-process fallback for local verification.
- Every major page now consumes the same typed live snapshot contract.
- The dashboard, workflows index, workflow detail page, and admin page all update automatically every second.
- Manual "Get AI Insights" actions route through the protected AI proxy and return fresh explanations plus suggested fixes.
- Admin controls can update live sensitivity settings and trigger retraining.
- Auth now protects the application and AI proxy routes with a signed session cookie.
- Browser automation screenshots were captured from the running app and stored in `public/screenshots/`.

## Architecture

```text
Next.js App Router
  -> protected auth + UI shells
  -> typed AI proxy routes (/api/ai/*)
  -> realtime client hook + SSE consumer

FastAPI AI Service
  -> /live/snapshot
  -> /events/stream
  -> /analyze/*
  -> /train/*
  -> /config
  -> background simulation + analysis loop

Storage / Messaging
  -> Prisma + SQLite demo database
  -> Redis Pub/Sub + queue when available
  -> in-memory fallback for local AI runtime continuity
```

## Realtime Data Flow

1. The seed script creates workflows, events, aggregated metrics, and `data/live-runtime.json`.
2. FastAPI loads that runtime map and starts a per-second simulation loop.
3. Each tick produces new behavioral events for every workflow.
4. The analysis worker updates live histories, runs Isolation Forest + the predictor, computes explainability, and refreshes insights.
5. FastAPI publishes the latest snapshot and streams it over SSE.
6. Next.js pages render an initial snapshot server-side, then stay live through the protected `/api/ai/stream` proxy.

## Local Development

### Prerequisites

- Node.js 20+
- Python 3.11+
- Redis 7+ if you want the Redis-backed path
- Docker Desktop only if you want the compose flow

### Environment

Copy `.env.example` to `.env`.

Important values:

- `DATABASE_URL="file:./dev.db"`
- `AI_SERVICE_URL="http://localhost:8000"`
- Set the same unique `AI_INTERNAL_API_KEY` in the web and AI services.
- Set a unique `AUTH_SECRET` of at least 32 characters.

### Setup

```powershell
npm install
npm run db:generate
npm run db:push
npm run db:seed
python -m pip install -r ai-service\requirements.txt
```

### Run Locally

Terminal 1:

```powershell
python -m uvicorn ai-service.main:app --host 0.0.0.0 --port 8000
```

Terminal 2:

```powershell
npm run build
npm run start
```

Optional Redis:

```powershell
docker run -d -p 6379:6379 redis:7-alpine
```

## Docker Compose

`docker-compose up -d` now builds:

- `web`
- `ai-service`
- `redis`

The web image seeds the SQLite demo database during build so the app comes up with working demo data and a generated runtime map. The AI service copies `data/live-runtime.json` so its workflow IDs match the seeded UI.

Compose env defaults:

- `DATABASE_URL=file:./dev.db`
- Set the same `AI_INTERNAL_API_KEY` on both services.
- Set a unique `AUTH_SECRET` on the web service.

## Sign in

Configure `HFME_ADMIN_EMAIL`, `HFME_ADMIN_PASSWORD_HASH`, and a unique
`AUTH_SECRET` (at least 32 characters) in the web service's runtime environment.
An optional demo account uses distinct `HFME_DEMO_EMAIL` and `HFME_DEMO_PASSWORD_HASH`.
Only publish demo-panel credentials through `NEXT_PUBLIC_DEMO_EMAIL` and
`NEXT_PUBLIC_DEMO_PASSWORD`; keep private credentials out of build arguments.
Configure matching, private `AI_INTERNAL_API_KEY` values on web and AI.
For durable Railway SQLite storage, mount a web volume at `HFME_PERSISTENT_DB_DIR`
and a separate AI volume containing `HFME_IOT_DB_PATH`.

## Key Routes

### App

- `/`
- `/workflows`
- `/workflows/[id]`
- `/iot-security`
- `/admin`
- `/login`

### Protected Next.js AI & IoT Proxy

- `GET /api/ai/live`
- `GET /api/ai/stream`
- `POST /api/ai/insights`
- `GET /api/ai/status`
- `PUT /api/ai/config`
- `POST /api/ai/retrain`
- `GET /api/iot/snapshot`
- `POST /api/iot/events`
- `POST /api/iot/simulate`

### FastAPI

- `GET /health`
- `GET /live/snapshot`
- `GET /events/stream`
- `GET /iot/snapshot`
- `POST /iot/events`
- `POST /iot/simulate-suspicious`
- `POST /analyze/anomaly`
- `POST /analyze/predict`
- `POST /analyze/explain`
- `POST /train/anomaly`
- `POST /train/predictor`
- `POST /train/realtime`
- `GET /models/status`
- `PUT /config`

## Explainability Notes

- SHAP-style explainability is wired into the anomaly detector.
- When the `shap` package is available, FastAPI can use it directly.
- On environments where `shap` cannot be compiled, HFME falls back to deterministic top-contributor scoring so the UI still receives feature drivers and suggested fixes.

## Verification Checklist

The current implementation was validated with:

- `npm run db:generate`
- `npm run db:push`
- `npm run db:seed`
- `npx tsc --noEmit`
- `python -m compileall ai-service`
- `npm run build`
- Local Next.js + FastAPI boot
- Protected login flow
- Live snapshot delta checks showing tick and friction changes between reads
- SSE stream output via `/api/ai/stream`
- Manual insight, config update, and retraining route checks
- Headless browser screenshot capture with Playwright Core + local Chrome .

## Troubleshooting

- If Redis is unavailable, the AI service will continue with its in-process queue fallback.
- If `docker-compose up -d` cannot connect to Docker, start Docker Desktop first.
- If FastAPI dependencies are missing locally, rerun `python -m pip install -r ai-service\requirements.txt`.
- If you need fresh demo IDs, rerun `npm run db:seed` to regenerate `data/live-runtime.json`.

## IoT Security Research Prototype (new)

A first-stage IoT security module is available at `/iot-security` after logging in. It adds a small synthetic device inventory, a security event log, transparent rule-based threat indicators, a human-friction score input, and a weighted prototype risk score. No physical IoT device is required.

### Run and verify

Start the FastAPI service and Next.js app using the Local Development instructions above, then sign in and open `http://localhost:3000/iot-security`.

- `GET /iot/snapshot` returns the synthetic device inventory and event history (requires `X-HFME-AI-Key`).
- `POST /iot/simulate-suspicious` creates a controlled suspicious demo event.
- `POST /iot/events` accepts a test event with `device_id`, `auth_failures`, `packets_per_minute`, `firmware_changed`, `unknown_destination`, and `human_friction_score`.
- The authenticated web proxies are `/api/iot/snapshot`, `/api/iot/simulate`, and `/api/iot/events`.

The demo rules flag repeated authentication failures (5+), high packet rates (1000+/minute), firmware changes, and unknown destinations. The illustrative combined score is `0.7 × technical_threat_score + 0.3 × human_friction_score`, both on a 0–100 scale. These thresholds and weights are provisional demonstration settings, not scientifically validated parameters. The human-friction score is currently supplied as an event input; it is not yet automatically linked to the existing HFME workflow event stream. All generated events are synthetic unless an event is explicitly submitted from another source. Do not describe this prototype as validated against real IoT traffic.

## Railway service configuration

This repository contains two services. Keep their root directory at the repository root so Docker can copy the shared `data` directory. Configure each service directly in Railway:

| Setting | Web | AI API |
| --- | --- | --- |
| Dockerfile path | `Dockerfile` | `ai-service/Dockerfile` |
| Start command | `node server.js` | `sh -c 'uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}'` |
| Health check | `/login` | `/health` |
| Health timeout | 30 seconds | 120 seconds |

A shared root `railway.json` previously forced both services to use the web Dockerfile. It has been removed so the per-service settings take effect. The AI health endpoint must identify the Python service; a generic web health response does not verify the AI API.

On the web service, reference `AI_SERVICE_URL` as `https://${{hfme-ai-service.RAILWAY_PUBLIC_DOMAIN}}` and `AI_INTERNAL_API_KEY` as `${{hfme-ai-service.AI_INTERNAL_API_KEY}}` (adjust the service name if renamed). Keep the existing API key on the AI service. After deployment, verify that authenticated web requests to `/api/ai/live` return JSON snapshots and `/api/ai/stream` return snapshot events.

## Regression tests

Run `npm test` for replay import and scoring. Run `npm run test:preview` against a running isolated instance
with `HFME_TEST_URL` (defaults to localhost), `HFME_TEST_EMAIL`, `HFME_TEST_PASSWORD`, `HFME_TEST_DEMO_EMAIL`, and `HFME_TEST_DEMO_PASSWORD`.
The integration suite signs in, visits each security page, and adds one normal test event to verify
that sign-out preserves shared records.
