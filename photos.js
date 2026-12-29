/* Photos des véhicules : celle de la personne, sinon une photo libre du modèle sur Wikimedia Commons, sinon le dessin. */
import {factures} from './plateforme.js';
import {bitmap} from './iphone.js';
import {anneeDe} from './calculs.js';

const API = 'https://commons.wikimedia.org/w/api.php', IMG = /^https:\/\/(upload|thumb)\.wikimedia\.org\//, PAGE = 'https://commons.wikimedia.org/';
const CACHE = 'photos-carask', PRE = 'al-ph:', SEMAINE = 6048e5;
const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const texte = h => new DOMParser().parseFromString(String(h ?? ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
let prevenir = () => {};
export const observer = f => { prevenir = f; };

/* ---------- Recherche ---------- */
const sur = x => IMG.test(x?.u) && String(x?.p).startsWith(PAGE);
const demander = async source => {
  const p = new URLSearchParams({origin: '*', action: 'query', format: 'json', formatversion: 2, ...source, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 1280, iiextmetadatafilter: 'Artist|LicenseShortName'});
  const r = await fetch(API + '?' + p, {signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer', credentials: 'omit'});
  const j = r.ok ? await r.json() : null; if (!j || j.error) throw Error('photos');
  return (j.query?.pages || []).sort((a, b) => (a.index || 0) - (b.index || 0)).map(x => {
    const i = x.imageinfo?.[0] || {}, m = i.extmetadata || {};
    return {u: String(i.thumburl).split('?')[0], p: i.descriptionurl, a: texte(m.Artist?.value).slice(0, 80), l: texte(m.LicenseShortName?.value).slice(0, 40), t: x.title.replace(/^File:|\.\w+$/g, ''), r: i.width / i.height, w: i.width};
  }).filter(x => sur(x) && x.w >= 700 && x.r > 1.15 && x.r < 2.4);
};
const parMots = q => demander({generator: 'search', gsrnamespace: 6, gsrlimit: 40, gsrsearch: q + ' filetype:bitmap'});
/* les fichiers dont le nom commence ainsi : « 2019 Renault Clio… » */
const parNom = q => demander({generator: 'allimages', gaiprefix: q, gailimit: 40});
/* l'habitacle, le moteur ou un détail ne font pas une bonne couverture */
const DETAIL = /interior|interieur|innen|dashboard|cockpit|cabin|engine|moteur|motorraum|badge|logo|emblem|wheel|jante|felge|seats|trunk|kofferraum|crash|wreck|burn|rally|rallye|wrc|police|polizei|taxi|ambulance|museum|toy|miniature|headlight|taillight|detail/;
const mots = s => plat(s).replace(/[^a-z0-9]+/g, ' ').trim();
const contient = (t, m) => (' ' + t + ' ').includes(' ' + m + ' ');
const note = (x, an) => { const t = mots(x.t); return (/front|vorne|avant/.test(t) ? 4 : 0) - (/rear|back|heck|arriere|hinten|posterior/.test(t) ? 6 : 0) + (an && contient(t, an) ? 3 : 0) + (x.r >= 1.3 && x.r <= 1.9 ? 1 : 0); };
const classer = (l, an) => l.map((x, i) => ({x, n: note(x, an) - i / 10})).sort((a, b) => b.n - a.n).map(o => o.x);
/* « RENAULT clio » s'écrit « Renault Clio » dans les noms de fichiers, « BMW » reste « BMW » */
const casse = s => String(s || '').trim().replace(/[^\s-]+/g, m => m.length > 3 && m === m.toUpperCase() && !/\d/.test(m) ? m[0] + m.slice(1).toLowerCase() : m[0].toUpperCase() + m.slice(1));
/* Commons nomme « 3 Series » et « A-Class » ce que l'on appelle ici Série 3 et Classe A */
const anglais = m => String(m || '').replace(/^s[ée]rie (\d)$/i, '$1 Series').replace(/^classe (\w+).*$/i, '$1-Class');
export const requete = v => [v.marque, anglais(v.modele), anneeDe(v)].filter(Boolean).join(' ').trim();
export const chercher = async q => {
  const an = q.match(/\b(19|20)\d\d\b/)?.[0] || '', nom = casse(q.replace(an, ' ').replace(/\s+/g, ' '));
  const l = await parMots(q).catch(async e => { const r = [...(an ? await parNom(`${an} ${nom}`) : []), ...await parNom(nom)]; if (!r.length) throw e; return r; });
  const net = l.filter(x => !DETAIL.test(plat(x.t)));
  return classer(net.length >= 4 ? net : l, an);
};
const auto = async v => {
  const marque = mots(v.marque), modele = mots(anglais(v.modele)), an = anneeDe(v), nom = casse(v.marque + ' ' + anglais(v.modele));
  const bon = l => classer(l.filter(x => { const t = mots(x.t); return contient(t, modele) && contient(t, marque) && !DETAIL.test(t); }), an)[0];
  const x = (an && bon(await parNom(`${an} ${nom}`))) || bon(await parMots(`${nom} ${an}`.trim()).catch(() => parNom(nom))) || (an && bon(await parMots(nom)));
  return x ? {u: x.u, p: x.p, a: x.a, l: x.l} : null;
};

/* ---------- Photo à montrer ---------- */
const enCours = new Set(), propres = new Map(), pause = {};
const propre = async id => {
  const cle = new Request(new URL('_photo/' + id, location.href)), c = await caches.open(CACHE).catch(() => null);
  let r = await c?.match(cle);
  if (!r) { const b = await factures.contenu(id); r = new Response(b, {headers: {'Content-Type': b.type || 'image/jpeg'}}); await c?.put(cle, r.clone()).catch(() => {}); }
  propres.set(id, URL.createObjectURL(await r.blob()));
};
/* après un échec, une minute sans nouvel essai ; la photothèque en panne ne bloque pas les photos personnelles */
const lancer = (cle, qui, f) => { if (enCours.has(cle) || Date.now() < (pause[qui] || 0)) return; enCours.add(cle); f().then(() => prevenir(), () => { pause[qui] = Date.now() + 60000; }).finally(() => enCours.delete(cle)); };
export const photo = v => {
  const p = v.photo;
  if (p?.dessin) return null;
  if (p?.id) { if (propres.has(p.id)) return {src: propres.get(p.id)}; lancer(p.id, p.id, () => propre(p.id)); return null; }
  if (sur(p)) return {src: p.u, a: p.a, l: p.l, p: p.p};
  if (!v.marque || !v.modele) return null;
  const cle = PRE + plat(requete(v)), m = lire(cle);
  if (m && (m.x || Date.now() - m.le < SEMAINE)) return sur(m.x) ? {src: m.x.u, a: m.x.a, l: m.x.l, p: m.x.p} : null;
  lancer(cle, 'commons', async () => ecrire(cle, {x: await auto(v), le: Date.now()}));
  return null;
};
export const petite = u => u.replace('/1280px-', '/500px-');

/* ---------- Photos réduites avant l'envoi ---------- */
const enJpeg = async (im, cote, qualite) => {
  const k = Math.min(1, cote / Math.max(im.width, im.height)), c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); im.close();
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', qualite));
};
/* photo d'une facture : assez grande pour rester lisible, bien plus légère. Un PDF ou une petite image part tel quel. */
export const alleger = async f => {
  const autre = !['image/jpeg', 'image/png', 'image/webp'].includes(f.type); /* HEIC de l'iPhone : toujours changée en JPEG */
  if (!f.type.startsWith('image/') || f.size < 4e5 && !autre) return f;
  try { const b = await enJpeg(await bitmap(f), 2200, .8); return b && (autre || b.size < f.size * .9) ? new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', {type: 'image/jpeg'}) : f; }
  catch { return f; }
};
/* photo du véhicule */
export const envoyer = async fichier => {
  let im; try { im = await bitmap(fichier); } catch { throw {texte: 'Cette image ne peut pas être lue. Essayez une photo JPEG ou PNG.'}; }
  const b = await enJpeg(im, 1600, .85);
  return (await factures.upload(new File([b], 'photo.jpg', {type: 'image/jpeg'}))).id;
};
