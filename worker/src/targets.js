import http from 'node:http';
import https from 'node:https';

// Le navigateur ne contacte que l’origine configurée, via ce transport GET borné.
export async function installTargetRoutes(context, origin, userAgent, connection, robots) {
  context.documents = new Map();
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || !['https:', 'http:'].includes(url.protocol) || !robots.isAllowed(url.href) || request.method() !== 'GET' || url.username || url.password) {
      return route.abort();
    }
    try {
      const response = context.documents.get(url.href) ?? await readTarget(url, userAgent, connection, robots.isAllowed);
      context.documents.delete(url.href);
      delete response.finalUrl;
      await route.fulfill(response);
    } catch {
      await route.abort().catch(() => {});
    }
  });
}

export function readTarget(url, userAgent, connection, allowed = () => true, hops = 0) {
  const client = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = client.get(url, {
      ...connection, headers: { 'user-agent': userAgent },
      signal: AbortSignal.timeout(8000),
    }, response => {
      const status = response.statusCode;
      if (status >= 300 && status < 400) {
        response.destroy();
        let next;
        try { next = new URL(response.headers.location || '', url); } catch { next = null; }
        if (!next || next.origin !== url.origin || !['http:', 'https:'].includes(next.protocol) ||
            next.username || next.password || hops >= 4 || !allowed(next.href)) {
          reject(new Error('Redirection non autorisée. Saisissez l’adresse finale publique.'));
        } else resolve(readTarget(next, userAgent, connection, allowed, hops + 1));
        return;
      }
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) response.destroy(new Error('Ressource trop volumineuse.'));
        else chunks.push(chunk);
      });
      response.on('error', reject);
      response.on('end', () => resolve({
        status, finalUrl: url.href,
        headers: {
          'content-type': response.headers['content-type'] || 'application/octet-stream',
          ...(response.headers['content-encoding'] && { 'content-encoding': response.headers['content-encoding'] }),
        },
        body: Buffer.concat(chunks),
      }));
    });
    request.on('error', reject);
  });
}
