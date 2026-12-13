import { config } from "./config.js";
import { loadRobots } from "./robots.js";
import { normalizeUrl, isSameSite } from "./urls.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Parcours en largeur d'un site (même domaine), avec limites et robots.txt.
 * onPage(page, url, stats) est appelé pour chaque page chargée.
 */
export async function crawl({ context, connection, startUrl, maxPages, maxDepth, onPage }) {
  const start = new URL(startUrl);
  const robots = await loadRobots(start.origin, config.userAgent, connection);

  const first = normalizeUrl(start.href, start.href);
  const seen = new Set([first]);
  const queue = [{ url: first, depth: 0 }];
  const skippedByRobots = [];
  const errors = [];
  let analyzed = 0;

  while (queue.length > 0 && analyzed < maxPages) {
    const { url, depth } = queue.shift();

    if (!robots.isAllowed(url)) {
      skippedByRobots.push(url);
      continue;
    }

    const page = await context.newPage();
    try {
      const res = await page.goto(url, {
        waitUntil: "load",
        timeout: config.pageTimeoutMs,
      });
      // Laisse le JavaScript finir (sites SPA), sans bloquer si le site fait du polling
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      if (res && res.status() >= 400) {
        errors.push({ url, error: `HTTP ${res.status()}` });
        continue;
      }
      const type = res?.headers()["content-type"] || "";
      if (!type.includes("text/html")) continue;
      if (!isSameSite(page.url(), startUrl)) continue; // redirection vers un autre domaine

      analyzed++;
      await onPage(page, page.url(), { analyzed, queued: queue.length, maxPages });

      if (depth < maxDepth) {
        const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.href));
        for (const href of hrefs) {
          const next = normalizeUrl(href, page.url());
          if (!next || seen.has(next) || !isSameSite(next, startUrl)) continue;
          if (seen.size >= maxPages * 5) break; // évite une file géante
          seen.add(next);
          queue.push({ url: next, depth: depth + 1 });
        }
      }
    } catch (err) {
      errors.push({ url, error: err.message });
    } finally {
      await page.close();
    }

    await sleep(Math.max(config.delayMs, (robots.crawlDelay || 0) * 1000));
  }

  return { analyzed, skippedByRobots, errors };
}
