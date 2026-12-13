import http from 'node:http';
import https from 'node:https';

// Le navigateur ne contacte que l’origine configurée, via ce transport GET borné.
export async function installTargetRoutes(context, origin, userAgent) {
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || request.method() !== 'GET' || url.username || url.password) {
      return route.abort();
    }
    try {
      const response = await readTarget(url, userAgent);
      await route.fulfill(response);
    } catch {
      await route.abort().catch(() => {});
    }
  });
}

function readTarget(url, userAgent) {
  const client = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = client.get(url, {
      headers: { 'user-agent': userAgent },
      signal: AbortSignal.timeout(8000),
    }, response => {
      const status = response.statusCode;
      if (status >= 300 && status < 400) {
        response.destroy();
        reject(new Error('Redirection ignorée. Saisissez l’URL finale.'));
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
        status,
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
