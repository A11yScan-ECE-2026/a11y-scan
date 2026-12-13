import { Worker } from "bullmq";
import IORedis from "ioredis";
import { chromium } from "playwright";
import { config } from "./config.js";
import { runAudit } from "./audit.js";
import { notifyApi } from "./notify.js";

const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
const browser = await chromium.launch({ args: ["--no-sandbox"] });

const worker = new Worker(config.queueName, (job) => runAudit(job, browser), {
  connection,
  concurrency: config.concurrency,
});

worker.on("completed", (job) => console.log(`[worker] audit ${job.data.auditId} terminé`));
worker.on("failed", async (job, err) => {
  console.error(`[worker] audit ${job?.data?.auditId} échoué :`, err.message);
  if (job) await notifyApi({ auditId: job.data.auditId, projectId: job.data.projectId, status: "failed", error: err.message });
});

console.log(`[worker] en écoute sur la file "${config.queueName}"`);

async function shutdown() {
  await worker.close();
  await browser.close();
  await connection.quit();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
