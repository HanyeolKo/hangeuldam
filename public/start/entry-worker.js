// The public home and the local editor use separate origins. Cache nothing
// here. On a network failure only, hand navigation to the already prepared
// editor at its fixed address. Do not forward referrers, paths or queries.
const entry = new URL(self.location.href);
const editor = new URL(entry.searchParams.get('editor'));
if (entry.pathname !== '/entry-worker.js' || editor.protocol !== 'https:' ||
    !entry.hostname.endsWith('.' + editor.hostname) || editor.username || editor.password ||
    editor.search || editor.hash || !editor.pathname.endsWith('/')) {
  throw new Error('Invalid offline destination');
}
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== entry.origin || !['/', '/editor/'].includes(url.pathname)) return;
  // A cross-origin redirect can reset navigator.onLine while requests still
  // fail. Send only a fixed fragment, never the guide's URL or query string.
  event.respondWith(fetch(request).catch(() => Response.redirect(editor.href + '#hangeuldam-offline', 302)));
});
