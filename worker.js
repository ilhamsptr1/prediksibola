export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const routes = [
      ['/api/football-data/', 'https://api.football-data.org/', 45],
      ['/api/rss2json/', 'https://api.rss2json.com/', 300],
      ['/api/allorigins/', 'https://api.allorigins.win/', 300],
    ];

    for (const [prefix, target, ttl] of routes) {
      if (url.pathname.startsWith(prefix)) {
        const cache = caches.default;
        const cacheKey = new Request(url.toString(), { method: 'GET' });

        if (request.method === 'GET') {
          const cached = await cache.match(cacheKey);
          if (cached) {
            return cached;
          }
        }

        const upstream = target + url.pathname.slice(prefix.length) + url.search;
        const headers = new Headers(request.headers);
        headers.delete('host');
        headers.delete('origin');
        headers.delete('referer');

        const res = await fetch(upstream, { method: request.method, headers });
        const outHeaders = new Headers(res.headers);
        outHeaders.set('Access-Control-Allow-Origin', '*');

        if (request.method === 'GET' && res.status === 200) {
          outHeaders.set('Cache-Control', `public, max-age=${ttl}`);
          const response = new Response(res.body, {
            status: res.status,
            headers: outHeaders,
          });
          ctx.waitUntil(cache.put(cacheKey, response.clone()));
          return response;
        }

        return new Response(res.body, {
          status: res.status,
          headers: outHeaders,
        });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
