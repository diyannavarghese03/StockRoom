import { Queue } from "bullmq";
import { bullmqConnection } from "../redis.js";

export const STOCKROOM_QUEUE_NAME = "stockroom";

export const stockroomQueue = new Queue(STOCKROOM_QUEUE_NAME, {
  connection: bullmqConnection,
});

stockroomQueue.on("error", (error) => {
  console.error("BullMQ queue error:", error);
});
