import { installTargetRoutes, readTarget } from './targets.js';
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

  if (robots.unavailable) throw Error('Lecture de robots.txt impossible.');
  await installTargetRoutes(context, start.origin, config.userAgent, connection, robots);
  const first = normalizeUrl(start.href, start.href);
  if (!first) throw Error('Page HTML inaccessible.');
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
      const target = new URL(url);
      if (target.origin !== start.origin || target.username || target.password) continue;
      const doc = await readTarget(target, config.userAgent, connection, robots.isAllowed);
      if (doc.status >= 400) throw Error('Page indisponible (HTTP ' + doc.status + ').');
      seen.add(doc.finalUrl);
      context.documents.set(doc.finalUrl, doc);
      const res = await page.goto(doc.finalUrl, {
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
      if (new URL(page.url()).origin !== start.origin || !robots.isAllowed(page.url())) continue; // redirection vers un autre domaine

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
      errors.push({ url, error: /timeout|abort/i.test(err.message) ? 'Délai de chargement dépassé.' : err.message });
    } finally {
      if (queue.length && analyzed < maxPages) {
        if (robots.crawlDelay > 30) queue.length = 0;
        else await sleep(Math.max(config.delayMs, (robots.crawlDelay || 0) * 1000));
      }
      context.documents.clear();
      await page.close();
    }


  }

  return { analyzed, skippedByRobots, errors };
}
