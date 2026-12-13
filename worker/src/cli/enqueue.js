// Lance un audit sans l'API d'Amine : npm run enqueue -- http://localhost:8080
import { Queue, QueueEvents } from "bullmq";
import IORedis from "ioredis";
import { config } from "../config.js";

const url = process.argv[2];
if (!url) {
  console.error("Usage : npm run enqueue -- <url>");
  process.exit(1);
}

const queue = new Queue(config.queueName, { connection: new IORedis(config.redisUrl, { maxRetriesPerRequest: null }) });
const events = new QueueEvents(config.queueName, { connection: new IORedis(config.redisUrl, { maxRetriesPerRequest: null }) });

const job = await queue.add("audit", { auditId: `test-${Date.now()}`, projectId: "demo", url });
events.on("progress", ({ jobId, data }) => {
  if (jobId === job.id) console.log("progression :", data.pagesAnalyzed, "page(s),", data.issuesFound, "anomalie(s) -", data.currentUrl);
});

const result = await job.waitUntilFinished(events);
console.log(JSON.stringify(result, null, 2));
await queue.close();
await events.close();
process.exit(0);
