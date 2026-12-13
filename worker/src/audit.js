import { createRequire } from 'node:module';
import { config } from './config.js';
import { crawl } from './crawler.js';
import { resolveTarget } from './network.js';
import { installTargetRoutes } from './targets.js';

const require = createRequire(import.meta.url);
const rules = require('../../rules.js');
const auditOrigin = require('../../audit-target.js');

export async function runAudit(job, browser) {
  const { url, maxPages } = job.data;
  const origin = auditOrigin(url);
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 25) {
    throw new Error('Plafond de pages invalide.');
  }
  const connection = await resolveTarget(origin);
  const context = await browser.newContext({
    userAgent: config.userAgent,
    serviceWorkers: 'block',
    viewport: { width: 1080, height: 650 },
  });
  const pages = [];
  let capturesLeft = 24;
  try {
    await installTargetRoutes(context, origin, config.userAgent, connection);
    await job.updateProgress(1);
    const summary = await crawl({
      context, connection,
      startUrl: url,
      maxPages,
      maxDepth: Math.min(config.maxDepth, 5),
      onPage: async (page, pageUrl) => {
        const errors = await page.evaluate(rules);
        for (const issue of errors.slice(0, Math.min(8, capturesLeft))) {
          const element = page.locator(issue.css).first();
          try {
            await element.scrollIntoViewIfNeeded({ timeout: 1000 });
            await element.evaluate(node => node.style.setProperty('outline', '4px solid #e11d48', 'important'));
            try {
              issue.image = (await page.screenshot({ type: 'jpeg', quality: 56, timeout: 3000 })).toString('base64');
              capturesLeft--;
            } finally {
              await element.evaluate(node => node.style.removeProperty('outline')).catch(() => {});
            }
          } catch {
            // Les éléments invisibles peuvent tout de même être signalés.
          }
        }
        const score = Math.max(0, 100 - errors.reduce((sum, error) => sum + error.weight, 0));
        pages.push({ url: pageUrl, score, errors });
        await job.updateProgress(Math.min(99, Math.round(pages.length / maxPages * 100)));
      },
    });
    if (!pages.length) throw new Error('Accès refusé ou page indisponible. Vérifiez robots.txt et collez l’adresse finale après redirection.');
    return {
      score: Math.round(pages.reduce((sum, page) => sum + page.score, 0) / pages.length),
      errors: pages.flatMap(page => page.errors.map(({ image, ...issue }) => issue)),
      pages,
      skippedByRobots: summary.skippedByRobots,
    };
  } finally {
    await context.close();
  }
}
