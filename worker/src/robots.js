import { readTarget } from './targets.js';
import robotsParser from "robots-parser";

const ALLOW_ALL = { isAllowed: () => true, crawlDelay: 0 };

export async function loadRobots(origin, userAgent, connection) {
  const robotsUrl = new URL("/robots.txt", origin).href;
  try {
    const res = await readTarget(new URL(robotsUrl), userAgent, connection);
    if (res.status === 404 || res.status === 410) return ALLOW_ALL;
    if (res.status >= 300 || res.headers["content-encoding"]) return { unavailable: true, isAllowed: () => false, crawlDelay: 0 };
    const robots = robotsParser(robotsUrl, res.body.toString('utf8'));
    return {
      isAllowed: (url) => robots.isAllowed(url, userAgent) !== false,
      crawlDelay: robots.getCrawlDelay(userAgent) || 0,
    };
  } catch {
    return { unavailable: true, isAllowed: () => false, crawlDelay: 0 };
  }
}
