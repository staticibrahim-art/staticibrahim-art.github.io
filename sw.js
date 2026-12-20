// خدمة الإشعارات لتطبيق حضور ستاتيك
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { });

self.addEventListener('push', e => {
  e.waitUntil(self.registration.showNotification('📍 اثبت حضورك دلوقتي', {
    body: 'افتح التطبيق ودوس "اثبت حضورك" وحط صباعك خلال 10 دقايق',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: 'st-check',
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [500, 200, 500, 200, 900],
    data: { url: './?check=1' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./?check=1', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) {
      if (w.url.startsWith(self.registration.scope) && 'focus' in w) {
        return w.focus().then(c => (c && c.navigate) ? c.navigate(url) : null).catch(() => self.clients.openWindow(url));
      }
    }
    return self.clients.openWindow(url);
  }));
});
