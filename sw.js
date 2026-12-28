/* Carask : garde l'appli de côté pour l'ouvrir sans connexion. En ligne, c'est toujours la dernière version du site qui sert. */
const N = 'carask-1', F = ['./', 'app.js', 'plateforme.js', 'config.js', 'style.css', 'manifest.json', 'icone-192.png', 'icone.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(N).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('carask-') && n !== N).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), base = new URL(self.registration.scope);
  if (q.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const page = q.mode === 'navigate', cle = page ? './' : q;
  if (page && u.pathname !== base.pathname && u.pathname !== base.pathname + 'index.html') return;
  e.respondWith(fetch(q, {cache: 'no-cache'}).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(N).then(k => k.put(cle, c))); } return r; })
    .catch(async () => await caches.match(cle, {ignoreSearch: true}) || Response.error()));
});
/* Notifications : le serveur envoie {t: titre, c: texte}. */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(String(d.t || 'Carask').slice(0, 120), {body: String(d.c || 'Un entretien est à prévoir.').slice(0, 400), icon: 'icone-192.png', badge: 'badge.png', lang: 'fr'}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({type: 'window', includeUncontrolled: true}), c = l.find(c => c.url.startsWith(self.registration.scope));
    if (c) try { await c.focus(); return c.postMessage({ouvre: 'planning'}); } catch {}
    await self.clients.openWindow('./#planning');
  })());
});
