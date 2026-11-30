import "dotenv/config";
import express from "express";
import { prisma } from "./db.js";
import { redis } from "./redis.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.get("/health", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.status(200).json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("PostgreSQL health check failed:", error);
    response.status(503).json({ status: "error", database: "disconnected" });
  }
});

async function startServer() {
  try {
    await prisma.$connect();
    await redis.connect();
    app.listen(port, () => {
      console.log(`StockRoom API listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to connect to PostgreSQL:", error);
    process.exitCode = 1;
  }
}

void startServer();
  