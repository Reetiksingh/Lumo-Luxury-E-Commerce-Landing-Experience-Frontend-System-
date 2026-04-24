# Lumo Candles Backend

Production-style e-commerce backend built with:

- Node.js
- Express.js
- MongoDB
- Redis
- BullMQ
- Docker

## Study guide

For a detailed interview-prep explanation of the backend architecture, caching, queues, concurrency, idempotency, scaling, and Docker setup, read:

- [SYSTEM_DESIGN.md](/Users/retix/Desktop/candle/SYSTEM_DESIGN.md)

## Architecture

```text
src/
  controllers/
  services/
  repositories/
  models/
  routes/
  middlewares/
  utils/
  jobs/
  config/
```

### Key design choices

- Controllers handle HTTP only.
- Services own business logic.
- Repositories isolate database queries.
- Redis is used for caching product/search reads and for short-lived distributed locks.
- BullMQ removes slow side effects from request latency.
- MongoDB transactions + conditional stock decrements prevent overselling.

## Run locally

1. Copy `.env.example` to `.env`
2. Install dependencies:

```bash
npm install
```

3. Start infrastructure and services:

```bash
docker compose up --build
```

4. API server:

```text
http://localhost:8080
```

## High-traffic design notes

- Hot product listing and search requests are served from Redis to protect MongoDB from repeated identical reads.
- Order processing side effects are queued so the API can return after durable writes instead of waiting on slower downstream work.
- Stock updates use atomic conditional writes inside a MongoDB transaction so concurrent checkouts cannot oversell.
