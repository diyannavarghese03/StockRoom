import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { Server as SocketServer } from "socket.io";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createAdminPrisma, createOptionalAppPrisma } from "./lib/prisma.js";
import { createRedis } from "./lib/redis.js";
import { createAuthenticateMiddleware } from "./modules/auth/middleware.js";

const env = loadEnv();
// Privileged administrative connection used strictly for infrastructure readiness probes.
const adminPrisma = createAdminPrisma(env.DATABASE_URL);
// Restricted runtime connection (stockroom_app under PostgreSQL RLS); never falls back to DATABASE_URL in production.
const appPrisma = createOptionalAppPrisma(env);
const redis = createRedis(env.REDIS_URL);
const authenticate = createAuthenticateMiddleware({
  appPrisma,
  redis,
  jwtOptions: {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  },
});
const corsOrigins = env.CORS_ORIGIN.split(",").map((origin) => origin.trim());

// The built web app sits at web/dist, two folders up from api/dist/server.js.
const webDir = env.WEB_DIST_DIR ?? fileURLToPath(new URL("../../web/dist", import.meta.url));

let notifyStockChanged: (events: Array<{ companyId: string; itemId: string; siteId: string }>) => void =
  () => {};

const app = createApp({
  corsOrigins,
  webDir,
  trustProxyHops: env.TRUST_PROXY_HOPS,
  probes: {
    database: () => adminPrisma.$queryRaw`SELECT 1`,
    redis: () => redis.ping(),
  },
  auth: {
    appPrisma,
    redis,
    jwtOptions: {
      secret: env.JWT_SECRET,
      expiresIn: env.JWT_EXPIRES_IN,
    },
  },
  items: { prisma: appPrisma, authenticate },
  ledger: {
    prisma: appPrisma,
    authenticate,
    onStockChanged: (events) => notifyStockChanged(events),
  },
});

const httpServer = createServer(app);

// Live stock updates (brief requirement 8) are pushed over Socket.io.
const io = new SocketServer(httpServer, { cors: { origin: corsOrigins } });
notifyStockChanged = (events) => {
  for (const event of events) {
    io.to(`company:${event.companyId}:item:${event.itemId}`).emit("stock.changed", {
      itemId: event.itemId,
      siteId: event.siteId,
    });
  }
};
io.on("connection", (socket) => {
  socket.emit("hello", { message: "connected to StockRoom" });
});

httpServer.listen(env.PORT, () => {
  console.log(`StockRoom API listening on http://localhost:${env.PORT}`);
});

const SHUTDOWN_GRACE_MS = 10_000;
let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);

  // Stop taking new connections and let in-flight requests finish,
  // but never wait longer than the grace period.
  const closed = new Promise<void>((resolve) => {
    io.close(() => resolve());
  });
  const grace = new Promise<void>((resolve) => {
    setTimeout(resolve, SHUTDOWN_GRACE_MS).unref();
  });
  await Promise.race([closed, grace]);

  const shutdownTargets: Promise<unknown>[] = [adminPrisma.$disconnect(), redis.quit()];
  if (appPrisma) {
    shutdownTargets.push(appPrisma.$disconnect());
  }
  await Promise.allSettled(shutdownTargets);
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
