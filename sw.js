/* Jamo Sports Hub service worker (2026-11-10, Jamo picked "Opens like an app"). sports-hub/build.sh publishes it at
   /sw.js; /sports/app.js registers it. It only touches the sports pages (/sports, /cfb, /nfl, /nba, /cbb) - the rest of
   djgolding.com goes straight to the network as before - and it never touches the live-score feeds (/api/...), so live
   scores always come from the network.
   - Pages: fresh from the network first. With no connection, or after 4 seconds with no answer, the last saved copy,
     marked with the time it was saved so the page can say "Showing the copy saved at 2:14 PM".
   - Files whose address carries a version (?v=...) and the hubs' data blocks (/cfb/d/<id>.<hash>.txt; the hash is in the name
     since 2026-12-29): the saved copy (they never change; a new version has a new address). The older version of the same file is dropped when a new one is saved.
   - Logos and icons: the saved copy at once, refreshed in the background.
   - Everything else (data .json files and the like): the network first, the saved copy only when offline.
   - Live scores (2026-12-03, Jamo picked "Works on bad signal"): the score feeds (/api/cfb|nfl|nba|cbb scoreboard and
     game) come from the network first; with no answer in 6 seconds, or no connection, the last copy that came through is
     used and every open sports page is told how old it is (message 'jsh-live'), so app.js can say "scores from 5 min ago".
     With no signal at all (the phone says offline) a page opens from its saved copy at once instead of waiting.
   To switch it off for everyone: set OFF = true below and publish. It then deletes its saved copies, removes itself and
   reloads any open sports page. (One phone only: localStorage "jsh-sw" = "off", which app.js honors.) */
const OFF = false;
const V = 'jsh-2';
const PAGES = V + '-pages', FILES = V + '-files';
const HUB = /^\/(sports|cfb|nfl|nba|cbb)(\/|$)/;
const WAIT_MS = 2500;
const API = V + '-api', API_WAIT = 6000, API_KEEP = 80;
const LIVEAPI = /^\/api\/(cfb|nfl|nba|cbb)\/(scoreboard|game)$/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('jsh-') && (OFF || !k.startsWith(V + '-'))).map((k) => caches.delete(k)));
  if (OFF) {
    await self.registration.unregister();
    const open = await self.clients.matchAll({ type: 'window' });
    open.forEach((c) => { try { c.navigate(c.url); } catch (x) {} });
    return;
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  if (OFF) return;
  const r = e.request;
  if (r.method !== 'GET') return;
  let u;
  try { u = new URL(r.url); } catch (x) { return; }
  if (u.origin === self.location.origin && LIVEAPI.test(u.pathname)) { e.respondWith(live(e, r, u)); return; }
  if (u.origin !== self.location.origin || u.pathname.startsWith('/api/') || !HUB.test(u.pathname)) return;
  if (r.mode === 'navigate') { e.respondWith(page(e, u)); return; }
  if (u.searchParams.has('v') || /^\/(cfb|nfl|nba|cbb)\/d\//.test(u.pathname)) { e.respondWith(kept(e, r, u)); return; }
  if (/\.(png|svg|webp|jpe?g|gif|ico|woff2?)$/i.test(u.pathname)) { e.respondWith(quick(e, r)); return; }
  e.respondWith(netFirst(r));
});

/* a page: the network first, the saved copy when the network is down or slow */
async function page(e, u) {
  const key = u.origin + u.pathname;
  const cache = await caches.open(PAGES);
  const net = fetch(e.request).then(async (res) => {
    if (res && res.ok && res.type === 'basic') {
      const body = await res.clone().arrayBuffer();
      const h = new Headers(res.headers);
      h.set('x-jsh-saved', String(Date.now()));
      await cache.put(key, new Response(body, { status: 200, headers: h }));
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  /* the phone says there is no connection: the saved copy at once */
  if (self.navigator && self.navigator.onLine === false) { const s0 = await cache.match(key); if (s0) return marked(s0); }
  let timer;
  const slow = new Promise((ok) => { timer = setTimeout(ok, WAIT_MS, 'slow'); });
  let first = null;
  try { first = await Promise.race([net, slow]); } catch (x) { first = null; }
  clearTimeout(timer);
  if (first && first !== 'slow' && first.status < 500) return first;
  const saved = await cache.match(key);
  if (saved) return marked(saved);
  return first && first !== 'slow' ? first : net;
}

/* the saved copy of a page, with the time it was saved (window.__jshSaved, read by app.js) */
async function marked(res) {
  const ts = +res.headers.get('x-jsh-saved') || 0;
  const text = await res.text();
  const tag = '<script>window.__jshSaved=' + ts + '</script>';
  const out = /<head[^>]*>/i.test(text) ? text.replace(/<head[^>]*>/i, (m) => m + tag) : tag + text;
  const h = new Headers(res.headers);
  h.delete('content-length');
  h.delete('x-jsh-saved');
  return new Response(out, { status: 200, headers: h });
}

/* versioned files and data blocks: the saved copy, else the network (and keep only the newest version of each file) */
const stem = (p) => p.replace(/\.[0-9a-f]{10}(?=\.(txt|js|css)$)/, '');
async function kept(e, r, u) {
  const cache = await caches.open(FILES);
  const hit = await cache.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    e.waitUntil((async () => {
      const old = await cache.keys();
      await Promise.all(old.filter((k) => { const x = new URL(k.url); return stem(x.pathname) === stem(u.pathname) && k.url !== r.url; }).map((k) => cache.delete(k)));
      await cache.put(r, copy);
    })());
  }
  return res;
}

/* logos and icons: the saved copy at once, refreshed in the background */
async function quick(e, r) {
  const cache = await caches.open(FILES);
  const hit = await cache.match(r);
  const net = fetch(r).then((res) => { if (res.ok && res.type === 'basic') cache.put(r, res.clone()); return res; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

/* everything else: the network, the saved copy only when offline */
async function netFirst(r) {
  const cache = await caches.open(FILES);
  try {
    const res = await fetch(r);
    if (res.ok && res.type === 'basic') cache.put(r, res.clone());
    return res;
  } catch (x) {
    const hit = await cache.match(r);
    if (hit) return hit;
    throw x;
  }
}

/* live scores: the network first; slow or offline, the last copy that came through, and the open pages are told its age */
async function tell(msg) { try { const all = await self.clients.matchAll({ type: 'window' }); all.forEach((c) => c.postMessage(msg)); } catch (x) {} }
async function live(e, r, u) {
  const cache = await caches.open(API); const key = u.origin + u.pathname + u.search;
  const net = fetch(r).then(async (res) => {
    if (res && res.ok) { const body = await res.clone().arrayBuffer(); const h = new Headers(res.headers); h.set('x-jsh-saved', String(Date.now()));
      await cache.put(key, new Response(body, { status: 200, headers: h }));
      const ks = await cache.keys(); if (ks.length > API_KEEP) await Promise.all(ks.slice(0, ks.length - API_KEEP).map((k) => cache.delete(k)));
      tell({ type: 'jsh-live', ok: true, ts: Date.now() }); }
    return res; });
  e.waitUntil(net.catch(() => {}));
  let timer; const slow = new Promise((ok) => { timer = setTimeout(ok, API_WAIT, 'slow'); });
  let first = null; try { first = await Promise.race([net, slow]); } catch (x) { first = null; } clearTimeout(timer);
  if (first && first !== 'slow' && first.ok) return first;
  const saved = await cache.match(key);
  if (saved) { const ts = +saved.headers.get('x-jsh-saved') || 0; tell({ type: 'jsh-live', ok: false, ts }); return saved; }
  tell({ type: 'jsh-live', ok: false, ts: 0 });
  if (first && first !== 'slow') return first;
  return net; }
