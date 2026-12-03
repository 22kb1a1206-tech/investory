import { dbConnect } from "../server/db";
import { runMaintenance } from "../server/jobs";

async function main() {
  if (!process.env.REDIS_URL) {
    console.log("REDIS_URL is not set. Scheduler loop is local only; use Vercel Cron in production.");
    await dbConnect();
    await runMaintenance();
    setInterval(() => {
      runMaintenance().catch((error) => console.error(error));
    }, 60_000);
    return;
  }
  const { Queue, Worker } = await import("bullmq");
  const { default: Redis } = await import("ioredis");
  const connection = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
  const queue = new Queue("smartstock", { connection });
  await queue.add("maintenance", {}, { repeat: { every: 60_000 }, removeOnComplete: 100 });
  const worker = new Worker("smartstock", async () => {
    await dbConnect();
    return runMaintenance();
  }, { connection });
  worker.on("failed", (_job, error) => console.error(error));
  console.log("SmartStock worker listening on BullMQ queue smartstock");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
