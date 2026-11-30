# StockRoom backend

The Express API uses Prisma 7 with PostgreSQL. Copy `.env.example` to `.env`,
then start the local PostgreSQL service from the repository root:

```sh
docker compose -f docker312.yaml up -d postgresdocker exec stockroom_redis redis-cli ping
```

Copy `backend/.env.example` to `backend/.env`. Then, from the repository root,
install dependencies and generate the Prisma client:

```sh
cd backend
npm install
npm run db:generate
npm run db:validate
npm run build
```

Start the API from `backend/` with `npm run dev`. It connects to PostgreSQL
before listening; `GET /health` checks the database connection and returns
`503` if the database is unavailable.
