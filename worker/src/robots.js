import robotsParser from "robots-parser";

const ALLOW_ALL = { isAllowed: () => true, crawlDelay: 0 };

export async function loadRobots(origin, userAgent) {
  const robotsUrl = new URL("/robots.txt", origin).href;
  try {
    const res = await fetch(robotsUrl, {
      headers: { "user-agent": userAgent },
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (res.status === 404 || res.status === 410) return ALLOW_ALL;
    if (!res.ok) return { isAllowed: () => false, crawlDelay: 0 };
    const robots = robotsParser(robotsUrl, await res.text());
    return {
      isAllowed: (url) => robots.isAllowed(url, userAgent) !== false,
      crawlDelay: robots.getCrawlDelay(userAgent) || 0,
    };
  } catch {
    return { isAllowed: () => false, crawlDelay: 0 };
  }
}
