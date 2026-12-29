/* Carask : garde l'appli de côté pour l'ouvrir sans connexion. En ligne, c'est toujours la dernière version du site qui sert. */
const N = 'carask-30', F = ['./', 'sw.js', 'app.js', 'photos.js', 'dessin.js', 'calculs.js', 'pdf.js', 'facture.js', 'campagnes.js', 'catalogue.js', 'carburants.js', 'pieces.js', 'robots.js', 'itineraire.js', 'peages/calcul.js', 'peages/peages.json', 'peages/villes.json', 'catalogue/catalogue.json', 'enseignes/enseignes.json', 'plateforme.js', 'config.js', 'style.css', 'ton.js', 'maj.js', 'iphone.js', 'manifest.json', 'logo.svg', 'icone-192.png', 'icone-apple.png', 'icone.png', 'police/archivo.woff2', 'images/ecusson.svg', 'images/accueil.webp', 'images/entretiens.webp', 'images/planning.webp', 'images/pieces.webp', 'images/garages.webp', 'images/stations.webp', 'images/trajet.webp', 'images/depenses.webp', 'images/compte.webp'];
let faible = 0;
self.addEventListener('install', e => e.waitUntil(caches.open(N).then(c => c.addAll(F.map(f => new Request(f, {cache: 'no-cache'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('carask-') && n !== N).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), base = new URL(self.registration.scope);
  if (q.method === 'GET' && /^(upload|thumb)\.wikimedia\.org$/.test(u.hostname) && q.mode === 'cors') return e.respondWith(photo(q));
  if (q.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const page = q.mode === 'navigate', cle = page ? './' : q;
  if (page && u.pathname !== base.pathname && u.pathname !== base.pathname + 'index.html') return;
  const garde = () => caches.match(cle, {ignoreSearch: true}), reseau = fetch(q, {cache: 'no-cache'}).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(N).then(k => k.put(cle, c)).catch(() => {})); } return r; });
  e.waitUntil(reseau.catch(() => {}));
  /* réseau trop faible : après 5 secondes, la copie gardée sur l'appareil ouvre l'appli ; les fichiers suivants n'attendent plus */
  const lent = new Promise(ok => setTimeout(ok, Date.now() < faible ? 300 : 5000)).then(garde).then(r => { if (r) faible = Date.now() + 30000; return r || reseau; });
  e.respondWith(Promise.race([reseau, lent]).catch(async () => await garde() || Response.error()));
});
/* Photos des modèles : gardées sur l'appareil, les plus anciennes partent au-delà de 80. */
const photo = async q => {
  const c = await caches.open('photos-carask'), d = await c.match(q.url); if (d) return d;
  const r = await fetch(q);
  if (r.ok) { await c.put(q.url, r.clone()).catch(() => {}); const l = await c.keys(); for (const x of l.slice(0, Math.max(0, l.length - 80))) await c.delete(x); }
  return r;
};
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
