import robotsParser from "robots-parser";

const ALLOW_ALL = { isAllowed: () => true, crawlDelay: 0 };

export async function loadRobots(origin, userAgent) {
  const robotsUrl = new URL("/robots.txt", origin).href;
  try {
    const res = await fetch(robotsUrl, {
      headers: { "user-agent": userAgent },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return ALLOW_ALL; // pas de robots.txt = tout est permis
    const robots = robotsParser(robotsUrl, await res.text());
    return {
      isAllowed: (url) => robots.isAllowed(url, userAgent) !== false,
      crawlDelay: robots.getCrawlDelay(userAgent) || 0,
    };
  } catch {
    return ALLOW_ALL;
  }
}
