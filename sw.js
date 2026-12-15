const CACHE_NAME = 'mouni-baby-hub-v50';
const ASSETS = [
  './index.html',
  './manifest.json?v=50',
  './icon.svg?v=50',
  './icon-192.png?v=50',
  './icon-512.png?v=50',
  './icon-180.png?v=50',
  './upgrade.css?v=50',
  './upgrade.js?v=50',
  './reminders.js?v=50',
  './family-plan.js?v=50',
  './family-plan.css?v=50',
  './notification-plan.js?v=50',
  './reminder-settings.js?v=50'
];

// Install Service Worker
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] Caching files');
        return cache.addAll(ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate Service Worker
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(key => {
          if (key.startsWith('mouni-baby-hub-') && key !== CACHE_NAME) {
            console.log('[Service Worker] Clearing old cache', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Interceptor: Network-First for page navigation, Stale-While-Revalidate for static assets
self.addEventListener('fetch', event => {
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  const isHtml = event.request.mode === 'navigate' || 
                 (event.request.method === 'GET' && 
                  event.request.headers.get('accept') && 
                  event.request.headers.get('accept').includes('text/html'));

  if (isHtml) {
    event.respondWith(
      fetch(event.request)
        .then(networkResponse => {
          if (networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => caches.match(event.request))
    );
  } else {
    event.respondWith(
      caches.match(event.request)
        .then(cachedResponse => {
          if (cachedResponse) {
            fetch(event.request)
              .then(networkResponse => {
                if (networkResponse.status === 200) {
                  caches.open(CACHE_NAME).then(cache => cache.put(event.request, networkResponse));
                }
              })
              .catch(() => {});
            return cachedResponse;
          }
          return fetch(event.request);
        })
    );
  }
});

// A notification tap opens the current checklist, including in an installed app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  let target = new URL('./index.html#care', self.registration.scope).href;
  try{const requested=new URL(event.notification.data?.url||target);if(requested.href.startsWith(self.registration.scope)&&requested.origin===self.location.origin)target=requested.href;}catch{}
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows => {
    const existing = windows.find(client => client.url.startsWith(self.registration.scope));
    if (existing) { await existing.navigate(target); return existing.focus(); }
    return self.clients.openWindow(target);
  }));
});

self.addEventListener('push',event=>{let data={};try{data=event.data?.json()||{};}catch{}event.waitUntil(self.registration.showNotification('Family care reminder',{body:data.body||'Open your family care plan for details.',icon:'./icon-192.png',badge:'./icon-192.png',tag:String(data.tag||'family-care'),data:{url:data.url},renotify:false}));});
