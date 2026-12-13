const SKIP_EXT = /\.(pdf|zip|png|jpe?g|gif|svg|webp|ico|mp4|mp3|css|js|json|xml|woff2?)$/i;

/** Retourne une URL absolue propre (sans #ancre) ou null si on ne doit pas la visiter. */
export function normalizeUrl(href, base) {
  try {
    const u = new URL(href, base);
    if (!["http:", "https:"].includes(u.protocol)) return null;
    u.hash = "";
    u.pathname = u.pathname.replace(/\/index\.html?$/i, "/");
    if (SKIP_EXT.test(u.pathname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Même domaine que l'URL de départ ? */
export function isSameSite(url, startUrl) {
  try {
    return new URL(url).hostname === new URL(startUrl).hostname;
  } catch {
    return false;
  }
}
