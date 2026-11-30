# StockRoom backend

The backend is a Node.js 22 Express API using Prisma 7 with PostgreSQL, Redis,
and BullMQ.

## Local setup

From the repository root, install backend dependencies and create the local
environment file:

```bash
npm install --prefix backend
cp backend/.env.example backend/.env
```

Start PostgreSQL and Redis:

```bash
docker compose -f docker312.yaml up -d postgres redis
```

For the intended WSL setup, run the API in Ubuntu WSL while PostgreSQL and
Redis run in Docker. The Compose file publishes their ports to localhost, so
`backend/.env` should use:

```env
DATABASE_URL="postgresql://user:user@localhost:5432/stockroom_db?schema=public"
REDIS_URL=redis://localhost:6379
PORT=3000
FRONTEND_ORIGIN=http://localhost:5173
```

If Docker reports permission denied for `/var/run/docker.sock`, use `sudo`:

```bash
sudo docker compose -f docker312.yaml up -d postgres redis
sudo docker exec stockroom_redis redis-cli ping
```

The Redis check should return `PONG`.

Generate and validate the Prisma client, then type-check the backend:

```bash
npm --prefix backend run db:generate
npm --prefix backend run db:validate
npm --prefix backend run build
```

Start the API from the repository root:

```bash
npm run dev
```

The `predev` script generates the Prisma client automatically. The API listens on port 3000 after connecting to PostgreSQL, Redis, and the
BullMQ `stockroom` queue. `GET /health` checks PostgreSQL and Redis and returns
`503` if either is unavailable.
Socket.IO shares the API HTTP server. Set `FRONTEND_ORIGIN` to the frontend's
origin when it is hosted somewhere other than the local Vite default. The
transport is ready, but application events are not emitted yet.

The queue and a reusable worker factory are set up in the backend code. No
application-specific jobs or worker process are registered yet. Add job
handlers before starting a worker to process application work. The existing
`redis` client is retained for the health check; BullMQ uses the same
`REDIS_URL` with its own Redis connection.

Keep `backend/.env` local and do not commit it. The example environment file
contains the local PostgreSQL and Redis URLs.
