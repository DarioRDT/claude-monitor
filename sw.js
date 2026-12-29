// Shows the monitor's notifications on the phone. The push arrives empty, so what is new is asked from the
// Google script with the code the page left in the cache. Nothing else of the page is cached or changed here.
const STORE = 'claude-monitor-push';
// by the start of the item's id; everything else (Claude, the test) keeps the monitor's icon
const PRODUCT = 'https://www.gstatic.com/images/branding/product/2x/';
const LOGOS = { mail: PRODUCT + 'gmail_2020q4_48dp.png', meet: PRODUCT + 'calendar_2020q4_48dp.png' };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const read = async (cache, key, fallback) => { const hit = await cache.match(key); return hit ? hit.json() : fallback; };

async function show() {
  const cache = await caches.open(STORE), config = await read(cache, 'config', null);
  let items = null;
  try {
    const answer = await (await fetch(config.url, { method: 'POST', body: JSON.stringify({ code: config.code, action: 'news' }) })).json();
    if (answer.ok) items = answer.items;
  } catch (e) {}
  const shown = await read(cache, 'shown', []);
  const fresh = (items || []).filter(i => !shown.includes(i.id));
  const options = { icon: 'icon-192.png?v=3', badge: 'claude-spark.png', dir: 'rtl', lang: 'he' };
  // One notification for each thing, with the logo of where it came from (his choice, 29/12, although with two
  // or more Android shows an icon of its own in the status bar).
  for (const i of fresh) {
    const source = i.id.split('-')[0];
    await self.registration.showNotification(i.title, { ...options, icon: LOGOS[source] || options.icon, body: i.body, tag: i.id, timestamp: i.at });
  }
  if (fresh.length) await cache.put('shown', new Response(JSON.stringify([...shown, ...fresh.map(i => i.id)].slice(-50))));
  // A push must end with something on screen, otherwise the browser writes a notification of its own.
  else if (!(await self.registration.getNotifications()).length) {
    await self.registration.showNotification('מוניטור קלוד', { ...options, body: 'יש משהו חדש', tag: 'news' });
  }
}

// one push at a time, so two that arrive together do not show the same thing twice
let last = Promise.resolve();
self.addEventListener('push', e => e.waitUntil(last = last.then(show, show)));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(open => {
    const page = open.find(c => c.url.startsWith(self.registration.scope));
    return page ? page.focus() : self.clients.openWindow('./');
  }));
});
