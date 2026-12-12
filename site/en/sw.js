// Timetable + Study Studio Service Worker (r36 demo)
// Home page uses stale-while-revalidate; study data uses cache-first once downloaded offline.
const V = 'xk36-20261206';
const PREFIX = 'schedule-en-pwa-';
const CACHE = PREFIX + V;
const CORE = ['/en/', '/en/pwa-v4.js?v=' + V, '/en/manifest.webmanifest', '/icons/favicon-v3.svg'];
const OPTIONAL = ['/en/showcase-xk2.css?v=' + V, '/en/showcase-xk2.js?v=' + V, '/icons/app-192-v3.png', '/icons/app-512-v3.png', '/icons/app-maskable-v3.png', '/icons/apple-touch-v3.png'];
const KNOWN_PATHS = new Set([...CORE, ...OPTIONAL].map(p => p.split('?')[0]));
const BYPASS = new Set(['/en/sw.js', '/en/calendar.ics']);

const STUDY_CACHE = 'schedule-en-study';
const NAV_TIMEOUT = 2500;
const isStudy = p => p === '/en/study' || p === '/en/study.html' || p === '/en/study.css' || p === '/en/study.js' || p.startsWith('/en/study-data/') || p.startsWith('/study-img/') || p.startsWith('/fonts/');
const isImmutable = url => url.pathname === '/en/study.js' || url.pathname === '/en/study.css' || (url.pathname.startsWith('/en/study-data/') && url.pathname !== '/en/study-data/index.json') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/study-img/');
const studyKey = url => url.pathname === '/en/study.html' ? '/en/study' : url.pathname;
const studyCacheKey = url => isImmutable(url) && url.search ? url.pathname + url.search : studyKey(url);
const keyOf = url => url.pathname + url.search;

async function putVersion(cache, url, res) {
  for (const req of await cache.keys()) {
    const old = new URL(req.url);
    if (old.pathname === url.pathname && old.search !== url.search) await cache.delete(req);
  }
  await cache.put(keyOf(url), res);
}

async function putFresh(cache, path) {
  const res = await fetch(new Request(path, { cache: 'reload' }));
  if (!res.ok) throw new Error(path + ' ' + res.status);
  await putVersion(cache, new URL(path, self.location.origin), res);
}

async function putStudyCache(cache, url, res) {
  const key = studyCacheKey(url);
  if (isImmutable(url) && url.search) {
    for (const req of await cache.keys()) {
      const u = new URL(req.url);
      if (u.pathname === url.pathname && u.pathname + u.search !== key) await cache.delete(req);
    }
  }
  try { await cache.put(key, res); } catch (_) {}
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(CORE.map(p => putFresh(cache, p)));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener('message', event => {
  const port = event.ports?.[0];
  if (event.data?.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (event.data?.type === 'WARM_OPTIONAL') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(OPTIONAL.map(async p => {
        if (!await cache.match(p)) await putFresh(cache, p);
      }));
    })());
  }
  if (event.data?.type === 'STUDY_OFFLINE') {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(STUDY_CACHE);
        for (const u of event.data.urls || []) {
          const url = new URL(u, self.location.origin);
          if (url.origin !== self.location.origin) continue;
          const res = await fetch(new Request(url.pathname + url.search, { cache: 'reload' }));
          if (!res.ok || res.redirected) throw new Error(url.pathname + ' ' + res.status);
          await putStudyCache(cache, url, res);
        }
        port?.postMessage({ ok: true });
      } catch (e) { port?.postMessage({ ok: false, error: String(e) }); }
    })());
  }
  if (event.data?.type === 'STUDY_OFFLINE_OFF') {
    event.waitUntil(caches.delete(STUDY_CACHE).then(() => port?.postMessage({ ok: true })));
  }
});

async function notifyUpdated() {
  for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
    client.postMessage({ type: 'SHELL_UPDATED' });
  }
}

async function revalidateShell(cache, hit) {
  try {
    const res = await fetch(new Request('/en/', { cache: 'no-cache' }));
    if (!res.ok) return;
    const oldTag = hit.headers.get('etag'), newTag = res.headers.get('etag');
    const changed = (oldTag && newTag) ? oldTag !== newTag : (await res.clone().text()) !== (await hit.clone().text());
    if (changed) {
      await cache.put('/en/', res.clone());
      await notifyUpdated();
    }
  } catch (_) {}
}

async function shell(request, event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match('/en/');
  if (hit) {
    event.waitUntil(revalidateShell(cache, hit));
    return hit;
  }
  try {
    const res = await fetch(request, { cache: 'no-cache' });
    if (res && res.ok) {
      await cache.put('/en/', res.clone());
      return res;
    }
  } catch (_) {}
  return new Response('Offline — please reconnect once to cache the timetable.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

async function revalidate(url) {
  try {
    const res = await fetch(new Request(keyOf(url), { cache: 'no-cache' }));
    if (res.ok) await putVersion(await caches.open(CACHE), url, res);
  } catch (_) {}
}

async function studyFetch(request, url) {
  if (!await caches.has(STUDY_CACHE)) return fetch(request);
  const cache = await caches.open(STUDY_CACHE);
  if (isImmutable(url) && request.cache !== 'reload') {
    const hit = await cache.match(studyCacheKey(url));
    if (hit) return hit;
    try {
      const res = await fetch(request);
      if (res.ok && !res.redirected && res.type === 'basic') await putStudyCache(cache, url, res.clone());
      return res;
    } catch (_) {
      const fallback = await cache.match(url.pathname, { ignoreSearch: true });
      if (fallback) return fallback;
      throw _;
    }
  }
  const network = fetch(request).then(async res => {
    if (res.ok && !res.redirected && res.type === 'basic') await putStudyCache(cache, url, res.clone());
    return res;
  });
  network.catch(() => {});
  try {
    const res = await Promise.race([network, new Promise(r => setTimeout(r, NAV_TIMEOUT, null))]);
    if (res && res.ok) return res;
  } catch (_) {}
  const hit = await cache.match(studyCacheKey(url)) || (url.search ? await cache.match(url.pathname, { ignoreSearch: true }) : null);
  if (hit) return hit;
  return network;
}

self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || BYPASS.has(url.pathname)) return;
  if (isStudy(url.pathname)) { event.respondWith(studyFetch(request, url)); return; }
  if (request.mode === 'navigate' && (url.pathname === '/en/' || url.pathname === '/en/index.html')) {
    event.respondWith(shell(request, event)); return;
  }
  if (KNOWN_PATHS.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE), hit = await cache.match(keyOf(url));
      if (hit) { event.waitUntil(revalidate(url)); return hit; }
      try {
        const res = await fetch(new Request(keyOf(url), { cache: 'reload' }));
        if (res.ok) await putVersion(cache, url, res.clone());
        return res;
      } catch (_) {
        for (const req of await cache.keys()) if (new URL(req.url).pathname === url.pathname) return cache.match(req);
        return Response.error();
      }
    })());
  }
});
