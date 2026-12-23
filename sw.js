// خدمة الإشعارات لتطبيق حضور ستاتيك
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { });

// إثبات الحضور ينرسل وقت الدوام بس. بعد 7:30 مساءً بتوقيت الرياض التنبيه يكون تذكير ابراهيم بإرسال التقارير
const isReportTime = d => ((d.getUTCHours() + 3) % 24) * 60 + d.getUTCMinutes() >= 19 * 60 + 30;
self.addEventListener('push', e => {
  if (isReportTime(new Date())) {
    e.waitUntil(self.registration.showNotification('📤 لا تنسى ترسل تقارير اليوم للإدارة', {
      body: 'اضغط هنا، عاين الملف، وأرسله للمدير',
      icon: 'icon-192.png', badge: 'icon-192.png', tag: 'st-reports', renotify: true, requireInteraction: true, vibrate: [400, 200, 400], data: { url: './?reports=1' }
    }));
    return;
  }
  e.waitUntil(self.registration.showNotification('📍 اثبت حضورك الحين', {
    body: 'افتح التطبيق واضغط "اثبت حضورك" وحط إصبعك خلال 10 دقايق',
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
  const url = new URL((e.notification.data && e.notification.data.url) || './?check=1', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) {
      if (w.url.startsWith(self.registration.scope) && 'focus' in w) {
        return w.focus().then(c => (c && c.navigate) ? c.navigate(url) : null).catch(() => self.clients.openWindow(url));
      }
    }
    return self.clients.openWindow(url);
  }));
});
