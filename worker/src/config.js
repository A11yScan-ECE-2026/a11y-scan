const num = (v, d) => (v !== undefined && v !== "" ? Number(v) : d);

export const config = {
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  queueName: process.env.AUDIT_QUEUE || "audits",
  concurrency: num(process.env.WORKER_CONCURRENCY, 2),

  // Limites d'exploration (peuvent être surchargées par job.data)
  maxPages: num(process.env.MAX_PAGES, 20),
  maxDepth: num(process.env.MAX_DEPTH, 2),
  pageTimeoutMs: num(process.env.PAGE_TIMEOUT_MS, 20000),
  delayMs: num(process.env.CRAWL_DELAY_MS, 300),
  maxScreenshotsPerPage: num(process.env.MAX_SCREENSHOTS_PER_PAGE, 10),

  userAgent: process.env.BOT_USER_AGENT || "A11yScanBot/1.0 (+hackathon-ece)",
  screenshotDir: process.env.SCREENSHOT_DIR || "./screenshots",

  // Optionnel : l'API d'Amine reçoit le résultat par POST
  apiCallbackUrl: process.env.API_CALLBACK_URL || "",
};
