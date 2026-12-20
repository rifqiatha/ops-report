/* OPS Report app-shell cache. API and uploaded documents are never cached. */
const CACHE = 'ops-report-shell-20261220-r76';
const SHELL = [
  '/', '/index.html', '/styles.css?v=20261202-r15', '/image-resize.css',
  '/operational-import.css', '/data-controls.css', '/expenses-academy.css?v=20261209-r53',
  '/print-workflows.css?v=20261202-r15', '/erp-workspace.css', '/erp-final-fixes.css?v=20261209-r53',
  '/login-experience.css?v=20261209-r53', '/login-media-library.css?v=20261202-r26',
  '/responsive.css?v=20261202-r15', '/internet-report.css?v=20261124-v2',
  '/record-actions.css?v=20261124-v2', '/deployment-fixes.css?v=20261202-r15',
  '/table-sort.js?v=20261220-r74', '/app.js?v=20261220-r76', '/expenses-academy.js?v=20261220-r74',
  '/responsive.js?v=20261202-r15', '/ui-cleanup.js?v=20261123-server-actions-v1',
  '/internet-report.js?v=20261220-r74', '/record-actions.js?v=20261220-r74',
  '/ai-assistant.js?v=2026.12.19-r64', '/data-integrity.js?v=20261220-r75', '/workspace-polish.css?v=20261219-r64', '/attachments.js?v=20261219-r64',
  '/auth-workspace.css?v=20261220-r76', '/workspace-layout.js?v=20261219-r71',
  '/temperature-print.js?v=20261219-r64', '/temperature-print.css?v=20261219-r64',
  '/manifest.webmanifest?v=20261209-r53', '/icons/ops-report-icon.svg?v=20261209-r53'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ops-report-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/academy/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone(); caches.open(CACHE).then(cache => cache.put('/index.html', copy)); return response;
    }).catch(() => caches.match('/index.html')));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request).then(cached => cached || fetch(request))));
});
