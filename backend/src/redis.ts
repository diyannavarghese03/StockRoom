import { createClient } from "redis";

const url = process.env.REDIS_URL;
if (!url) {
  throw new Error("REDIS_URL is required to connect to Redis.");
}

export const redis = createClient({ url });
redis.on("error", (error) => console.error("Redis client error:", error));