# StockRoom

StockRoom is a stock-management application project. Its product goals include
tracking stock movements, supporting multiple units of measure, and recording
offcuts and damaged goods. Those business features are not implemented yet; the
repository currently contains an initial React frontend and an Express API
connected to PostgreSQL and Redis.

## Current stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite |
| API | Node.js 22, Express, TypeScript |
| Live transport | Socket.IO |
| Database | PostgreSQL, Prisma 7 |
| Jobs | Redis with the `redis` Node.js client and BullMQ |
| Local services | Docker Compose |

The API connects to Redis and initializes a BullMQ `stockroom` queue at
startup. A worker factory is available for future job handlers; no
application-specific jobs or worker process are registered yet. Response
caching and Redis-backed sessions are not implemented. Socket.IO is attached
to the API HTTP server and is ready for future live-update events, which are
not yet emitted. The frontend is currently the default Vite/React starter
screen.

## Requirements

- Node.js 22 and npm
- Docker Desktop with Docker Compose
- Ubuntu on WSL with Docker available in the distro. If using Docker Desktop,
  enable WSL integration for Ubuntu.

## Run locally

Run these commands in an Ubuntu WSL terminal from the repository root
(`/mnt/c/Projects/StockRoom`). Install each app's dependencies and create the
backend environment file:

```bash
npm install --prefix backend
npm install --prefix frontend
cp backend/.env.example backend/.env
```

Start PostgreSQL and Redis:

```bash
docker compose -f docker312.yaml up -d postgres redis
```

If Docker reports permission denied for `/var/run/docker.sock`, start the
command with `sudo`:

```bash
sudo docker compose -f docker312.yaml up -d postgres redis
```

Verify Redis is responding:

```bash
sudo docker exec stockroom_redis redis-cli ping
```

The expected response is `PONG`.

The Compose file publishes PostgreSQL on port `5432` and Redis on port `6379`.
Because the API runs directly in WSL (not in a container), its connection URLs
use `localhost`:

```env
DATABASE_URL="postgresql://user:user@localhost:5432/stockroom_db?schema=public"
REDIS_URL=redis://localhost:6379
PORT=3000
```

These are already in `backend/.env.example`. The copied
`backend/.env` is loaded when the API starts.

Start the API from the repository root in WSL:

```bash
npm run dev
```

The `predev` script generates the Prisma client automatically. The API listens
on `http://localhost:3000` after it connects to PostgreSQL, Redis, and the
BullMQ queue.

In another terminal, start the frontend:

```bash
npm run dev:web
```

Vite prints the local frontend URL, normally `http://localhost:5173`.

## Environment variables

Configure these values in `backend/.env`:

| Variable | Purpose | Local example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:user@localhost:5432/stockroom_db?schema=public` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `PORT` | API listening port | `3000` |
| `FRONTEND_ORIGIN` | Allowed origin for Socket.IO connections | `http://localhost:5173` |

`backend/.env.example` contains the local defaults. Keep `.env` files private;
do not commit credentials.

## API

The API currently exposes:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Checks PostgreSQL and Redis, returning `503` if either is unavailable |

The `stockroom` BullMQ queue is initialized during API startup using
`REDIS_URL`. `backend/src/workers/stockroom.ts` exports a worker factory to use
when job handlers are added. No application jobs are currently enqueued or
processed. The existing Redis client remains in place for the `/health` ping.

## Database and checks

Run backend Prisma and TypeScript checks from the repository root:

```bash
npm --prefix backend run db:generate
npm --prefix backend run db:validate
npm --prefix backend run build
```

Build and lint the frontend:

```bash
npm --prefix frontend run build
npm --prefix frontend run lint
```

The Prisma schema does not define application models yet, so database
migrations and data-backed stock features are not available. The backend test
script is also a placeholder.

## Project layout

```text
backend/
  prisma/schema.prisma    Prisma schema
  src/db.ts               PostgreSQL Prisma client
  src/index.ts            Express API and startup
  src/redis.ts            Redis health client and BullMQ connection settings
  src/queues/stockroom.ts BullMQ queue
  src/workers/stockroom.ts BullMQ worker factory
frontend/
  src/                    React application
docker312.yaml            Local PostgreSQL and Redis services
```
