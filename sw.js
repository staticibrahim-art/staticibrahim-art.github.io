// خدمة الإشعارات لتطبيق حضور ستاتيك (النسخة 2: نص التنبيه يجي من السيرفر)
const API = 'https://script.google.com/macros/s/AKfycbxy3kLHHc4xrnwvugDS_h3YhZ9-C7MfayOkUJBo-8Q8P7d-lM_Cn3wz0ddibJ6aB-E/exec';
// نسخة من التطبيق على الجوال عشان يفتح بدون نت. ما فيها بيانات أحد
const SHELL = 'st-shell', HOME = new URL('./', self.registration.scope).href;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => Promise.all(['./', 'manifest.json', 'icon-192.png', 'icon.svg?2'].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { })))).catch(() => { })); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// الصفحة: من النت أول، وإذا ما رد خلال 6 ثواني أو ما فيه نت نفتح المحفوظة
async function page(req) {
  const c = await caches.open(SHELL), old = await c.match(HOME);
  const live = fetch(req).then(async r => { const u = new URL(req.url); if (r.ok && !r.redirected && (u.pathname == new URL(HOME).pathname || u.pathname.endsWith('/index.html'))) await c.put(HOME, r.clone()).catch(() => { }); return r; });
  if (!old) return live;
  return Promise.race([live.catch(() => old.clone()), new Promise(ok => setTimeout(() => ok(old.clone()), 6000))]);
}
async function asset(req) {
  const c = await caches.open(SHELL), old = await c.match(req), live = fetch(req).then(r => { if (r.ok || r.type == 'opaque') c.put(req, r.clone()).catch(() => { }); return r; });
  if (old) { live.catch(() => { }); return old; } return live;
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method != 'GET') return;
  if (u.origin == self.location.origin && (q.mode == 'navigate' || u.href == HOME)) e.respondWith(page(q));
  else if (u.hostname == 'fonts.googleapis.com' || u.hostname == 'fonts.gstatic.com' || u.origin == self.location.origin && /\/(manifest\.json|icon[^/]*)$/.test(u.pathname)) e.respondWith(asset(q));
});
// بصمات انحفظت بدون نت: يرسلها الجوال أول ما يرجع النت حتى لو التطبيق مقفل (أندرويد)
async function sendQueue() {
  const c = await caches.open('st-q'), l = []; for (const k of await c.keys()) l.push({ k, x: await (await c.match(k)).json() });
  for (const { k, x } of l.filter(i => !i.x.bad).sort((a, b) => a.x.ts - b.x.ts)) {
    const r = await (await fetch(API, { method: 'POST', body: JSON.stringify({ action: 'offPunch', sentAt: Date.now(), credId: x.credId, clientDataJSON: x.clientDataJSON, authenticatorData: x.authenticatorData, signature: x.signature, report: x.report, claim: x.claim, why: x.why }) })).json();
    if (r.ok) { await c.delete(k); await self.registration.showNotification('وصلت بصمتك للإدارة', { body: (x.type == 'in' ? 'حضورك' : 'انصرافك') + ' اللي انحفظ بدون نت انسجّل بوقته', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar', tag: 'st-q-' + x.id, data: { url: './' } }).catch(() => { }); }
    else if (r.final) { x.bad = r.error || 'صار خطأ'; await c.put(k, new Response(JSON.stringify(x))); }
    else throw new Error('retry');
  }
}
self.addEventListener('sync', e => { if (e.tag == 'st-q') e.waitUntil(sendQueue()); });
// التطبيق يسأل عن النسخة قبل ما يقول للسيرفر إن الجهاز جاهز للرسائل
self.addEventListener('message', e => { if (e.data === 'ver' && e.ports[0]) e.ports[0].postMessage(2); });

const URLS = { check: './?check=1', att: './?att=1', claim: './?reports=1', remind: './?reports=1', report: './?reports=1' };
function show(n, silent) {
  const check = n.type == 'check';
  const o = { body: n.body, icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar', tag: check ? 'st-check' : n.id, data: { url: URLS[n.type] || './?inbox=1' } };
  if (silent) { o.silent = true; if (silent === 'tone') { o.renotify = true; o.requireInteraction = check || n.type == 'remind' || n.type == 'att'; } }
  else { o.renotify = true; o.vibrate = check ? [500, 200, 500, 200, 900] : [300, 150, 300]; o.requireInteraction = check || n.type == 'remind' || n.type == 'att'; }
  return self.registration.showNotification(n.title, o);
}
// التطبيق مفتوح قدامه؟ ترن النغمة اللي اختارها. النغمة تمشي على صوت الوسائط، فإذا كان واطي ما تنسمع:
// عشان كذا صوت إشعارات الجوال ما نسكّته أبد، ونسكّته على الكمبيوتر بس (صوته واحد)
const PHONE = /Android|iPhone|iPad|Mobile/i.test(self.navigator.userAgent);
async function toned(type) {
  const ws = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.visibilityState == 'visible');
  if (!ws.length) return false;
  return new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(e.data === true); setTimeout(() => ok(false), 1000); ws[0].postMessage({ tone: type }, [c.port2]); });
}
async function onPush() {
  let j = null;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  try {
    const sub = await self.registration.pushManager.getSubscription();
    j = await (await fetch(API, { method: 'POST', body: JSON.stringify({ action: 'swMsg', ep: sub.endpoint }), signal: ctl.signal })).json();
  } catch (e) { }
  clearTimeout(t);
  if (j && j.ok && j.list.length) { const t = await toned(j.list.some(n => n.type == 'check') ? 'check' : 'msg').catch(() => false); for (const n of j.list) await show(n, t && !PHONE ? 'tone' : false); }
  else if (j && j.ok && j.last) await show(j.last, true);
  else await show({ id: 'st-new', type: 'msg', title: '🔔 عندك تنبيه جديد', body: 'افتح التطبيق وشوفه' });
  try { if (j && j.ok && self.navigator.setAppBadge) await (j.unread ? self.navigator.setAppBadge(j.unread) : self.navigator.clearAppBadge()); } catch (e) { }
  (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage('inbox'));
}
self.addEventListener('push', e => e.waitUntil(onPush()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './?inbox=1', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) {
      if (w.url.startsWith(self.registration.scope) && 'focus' in w) {
        return w.focus().then(c => (c && c.navigate) ? c.navigate(url) : null).catch(() => self.clients.openWindow(url));
      }
    }
    return self.clients.openWindow(url);
  }));
});
