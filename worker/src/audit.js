import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "./config.js";
import { crawl } from "./crawler.js";
import { rules } from "./checks/index.js";
import { helperSource } from "./checks/helpers.js";
import { captureIssue } from "./screenshot.js";
import { notifyApi } from "./notify.js";

async function analysePage(page, pageUrl, auditDir, counter) {
  const issues = [];
  let shots = 0;
  await page.evaluate(helperSource);

  for (const rule of rules) {
    let findings = [];
    try {
      findings = await rule.run(page);
    } catch (err) {
      console.warn(`[audit] règle ${rule.id} en erreur sur ${pageUrl} :`, err.message);
    }
    for (const f of findings) {
      let screenshot = null;
      if (shots < config.maxScreenshotsPerPage) {
        const n = ++counter.n;
        const file = path.join(auditDir, `${n}.png`);
        if (await captureIssue(page, f.selector, file)) {
          screenshot = path.basename(auditDir) + "/" + `${n}.png`;
          shots++;
        }
      }
      issues.push({
        id: randomUUID(),
        ruleId: rule.id,
        wcag: rule.wcag,
        level: rule.level,
        severity: rule.severity,
        pageUrl,
        selector: f.selector,
        html: f.html,
        message: f.message,
        fix: rule.fix,
        screenshot, // chemin relatif à SCREENSHOT_DIR
      });
    }
  }
  return issues;
}

/** Traite un job : { auditId, projectId, url, maxPages?, maxDepth? } */
export async function runAudit(job, browser) {
  const { auditId, projectId, url } = job.data;
  const maxPages = Math.min(job.data.maxPages ?? config.maxPages, 100);
  const maxDepth = Math.min(job.data.maxDepth ?? config.maxDepth, 5);

  const auditDir = path.join(config.screenshotDir, String(auditId));
  await fs.mkdir(auditDir, { recursive: true });

  const context = await browser.newContext({
    userAgent: config.userAgent,
    viewport: { width: 1280, height: 800 },
  });

  const issues = [];
  const counter = { n: 0 };
  let summary;
  try {
    summary = await crawl({
      context,
      startUrl: url,
      maxPages,
      maxDepth,
      onPage: async (page, pageUrl, stats) => {
        issues.push(...(await analysePage(page, pageUrl, auditDir, counter)));
        await job.updateProgress({
          auditId,
          status: "running",
          pagesAnalyzed: stats.analyzed,
          pagesQueued: stats.queued,
          currentUrl: pageUrl,
          issuesFound: issues.length,
        });
      },
    });
  } finally {
    await context.close();
  }

  const result = {
    auditId,
    projectId,
    status: "done",
    pagesAnalyzed: summary.analyzed,
    skippedByRobots: summary.skippedByRobots,
    errors: summary.errors,
    issues,
  };
  await notifyApi(result);
  return result;
}
