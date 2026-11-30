import "dotenv/config";
import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";
import { prisma } from "./db.js";
import { stockroomQueue } from "./queues/stockroom.js";
import { redis } from "./redis.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);
const httpServer = createServer(app);

export const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_ORIGIN ?? "http://localhost:5173",
  },
});

app.get("/health", async (_request, response) => {
  let databaseConnected = true;
  let redisConnected = true;

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    console.error("PostgreSQL health check failed:", error);
    databaseConnected = false;
  }

  try {
    await redis.ping();
  } catch (error) {
    console.error("Redis health check failed:", error);
    redisConnected = false;
  }

  const healthy = databaseConnected && redisConnected;
  response.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "error",
    database: databaseConnected ? "connected" : "disconnected",
    redis: redisConnected ? "connected" : "disconnected",
  });
});

async function startServer() {
  try {
    await prisma.$connect();
  } catch (error) {
    console.error("Failed to connect to PostgreSQL:", error);
    process.exitCode = 1;
    return;
  }

  try {
    await redis.connect();
    await stockroomQueue.waitUntilReady();
    console.log("Connected to Redis and the BullMQ queue.");
  } catch (error) {
    console.error("Failed to connect to Redis or initialize the BullMQ queue:", error);
    await stockroomQueue.close();
    if (redis.isOpen) {
      await redis.quit();
    }
    await prisma.$disconnect();
    process.exitCode = 1;
    return;
  }

  httpServer.listen(port, () => {
    console.log(`StockRoom API listening on port ${port}`);
  });
}

void startServer();
  