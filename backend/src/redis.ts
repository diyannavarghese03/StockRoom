import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  throw new Error("REDIS_URL is required to connect to Redis.");
}

const redisAddress = new URL(redisUrl);
if (redisAddress.protocol !== "redis:" && redisAddress.protocol !== "rediss:") {
  throw new Error("REDIS_URL must use the redis:// or rediss:// protocol.");
}

const database = redisAddress.pathname.slice(1);
if (database && (!Number.isInteger(Number(database)) || Number(database) < 0)) {
  throw new Error("REDIS_URL must use a non-negative integer database number.");
}

export const bullmqConnection = {
  host: redisAddress.hostname,
  port: Number(redisAddress.port || 6379),
  ...(redisAddress.username
    ? { username: decodeURIComponent(redisAddress.username) }
    : {}),
  ...(redisAddress.password
    ? { password: decodeURIComponent(redisAddress.password) }
    : {}),
  ...(database ? { db: Number(database) } : {}),
  ...(redisAddress.protocol === "rediss:" ? { tls: {} } : {}),
  maxRetriesPerRequest: null,
};

export const redis = createClient({ url: redisUrl });
redis.on("error", (error) => console.error("Redis client error:", error));