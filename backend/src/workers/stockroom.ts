import { Worker, type Job } from "bullmq";
import { bullmqConnection } from "../redis.js";
import { STOCKROOM_QUEUE_NAME } from "../queues/stockroom.js";

type StockroomJobProcessor = (job: Job) => Promise<unknown>;

export function createStockroomWorker(processor: StockroomJobProcessor) {
  const worker = new Worker(STOCKROOM_QUEUE_NAME, processor, {
    connection: bullmqConnection,
  });

  worker.on("error", (error) => {
    console.error("BullMQ worker error:", error);
  });

  return worker;
}
