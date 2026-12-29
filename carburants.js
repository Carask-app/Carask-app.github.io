/* Prix des carburants : fichier officiel « Prix des carburants en France, flux instantané » (Licence Ouverte 2.0), servi par data.economie.gouv.fr.
   Rien ne part sans une demande de la personne. Sa position est arrondie à un kilomètre environ avant l'envoi ; les distances se calculent ici. */
import {plat, jour, ajoute} from './calculs.js';
const API = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records';
export const CARBURANTS = [['gazole', 'Gazole'], ['e10', 'SP95-E10'], ['sp95', 'SP95'], ['sp98', 'SP98'], ['e85', 'E85'], ['gplc', 'GPL']];
export const RAYONS = [5, 10, 20];
export const pour = v => ({Diesel: 'gazole', 'Éthanol E85': 'e85', GPL: 'gplc'}[v?.energie] || 'e10');
/* etat : '' (rien demandé), 'attente', 'ok', 'choix' (plusieurs communes) ou 'erreur' */
export const R = {etat: '', message: '', lieu: null, choix: [], liste: [], total: 0, carburant: '', rayon: 0};
let prevenir = () => {}, tour = 0; export const observer = f => { prevenir = f; };
const demander = async q => {
  const r = await fetch(API + '?' + new URLSearchParams(q), {signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer', credentials: 'omit'});
  const j = r.ok ? await r.json() : null; if (!Array.isArray(j?.results)) throw Error('carburants');
  return j;
};
export const distance = (a, b) => { const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.hypot(x, y) * 6371; };
/* « AVENUE DE LA PLAINE » s'écrit « Avenue de la Plaine » */
const joli = s => { const t = String(s || '').trim().replace(/\.(?=[^\s.])/g, '. '); return /[a-zà-ÿ]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s'’.-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Du|Des|La|Le|Les|Et|Au|Aux|En|Sur)(?= )/g, m => m.toLowerCase()).replace(/ (D|L)(?=['’])/g, m => m.toLowerCase()); };
const net = s => plat(s).replace(/[^a-z0-9]+/g, ' ').trim();
const dep = cp => /^97/.test(cp) ? cp.slice(0, 3) : cp.slice(0, 2);
/* communes ayant une station, regroupées par nom et département */
export const communes = (texte, l) => {
  const q = net(texte), g = new Map();
  for (const x of l) { if (!x.geom || !x.cp) continue; const k = net(x.ville) + dep(x.cp), c = g.get(k) || {nom: joli(x.ville), dep: dep(x.cp), pts: []}; c.pts.push(x.geom); g.set(k, c); }
  const tout = [...g.values()].map(({nom, dep, pts}) => ({nom, dep, lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lon: pts.reduce((s, p) => s + p.lon, 0) / pts.length, n: pts.length}));
  const exact = tout.filter(c => net(c.nom) === q);
  return (exact.length ? exact : tout).sort((a, b) => b.n - a.n).slice(0, 8);
};
const etat = o => { Object.assign(R, o); prevenir(); };
const essayer = async f => {
  const t = ++tour; etat({etat: 'attente', message: ''});
  try { const o = await f(); if (t === tour) etat(o); }
  catch (e) { if (t === tour) etat({etat: 'erreur', message: e?.texte || 'Le service des prix ne répond pas. Réessayez dans un instant.'}); }
};
/* enseignes par numéro officiel, livrées avec l'appli ; sans elles, l'adresse suffit */
let noms; const enseignes = () => noms ||= fetch('enseignes/enseignes.json').then(r => r.ok ? r.json() : Promise.reject()).then(j => new Map(Object.entries(j).flatMap(([n, l]) => l.map(i => [i, n])))).catch(() => { noms = null; return new Map(); });
const autour = async (lieu, carburant, rayon) => {
  const p = `${carburant}_prix`, m = `${carburant}_maj`, a = n => n.toFixed(2);
  const [j, nom] = await Promise.all([demander({select: `id,adresse,ville,cp,geom,${p},${m},horaires_automate_24_24`, where: `within_distance(geom,geom'POINT(${a(lieu.lon)} ${a(lieu.lat)})',${rayon + 1}km) and ${p} is not null and ${m}>=date'${ajoute(jour(), {jours: -30})}'`, order_by: p, limit: 100}), enseignes()]);
  const liste = j.results.filter(x => x.geom && x[p] > 0).map(x => ({id: x.id, enseigne: nom.get(+x.id) || '', adresse: joli(x.adresse), ville: joli(x.ville), lat: +x.geom.lat, lon: +x.geom.lon, prix: x[p], le: String(x[m] || '').slice(0, 10), auto: x.horaires_automate_24_24 === 'Oui', km: distance(lieu, x.geom)})).filter(x => x.km <= rayon);
  return {etat: 'ok', lieu, carburant, rayon, liste, total: j.total_count};
};
export const chercherLieu = (lieu, carburant, rayon) => essayer(() => autour(lieu, carburant, rayon));
export const chercherTexte = (texte, carburant, rayon) => essayer(async () => {
  const cp = texte.trim().match(/^\d{5}$/)?.[0], q = net(texte); if (!q || /^\d+$/.test(q) && !cp) throw {texte: 'Écrivez une ville ou un code postal à cinq chiffres.'};
  const j = await demander({select: 'ville,cp,geom', where: cp ? `cp="${cp}"` : `search(ville,"${q}")`, limit: 100}), l = communes(texte, j.results);
  if (!l.length) throw {texte: 'Aucune station connue dans cette commune. Essayez une ville voisine.'};
  if (cp) { const n = l.reduce((s, c) => s + c.n, 0); return autour({nom: l.length > 1 ? cp : l[0].nom, lat: l.reduce((s, c) => s + c.lat * c.n, 0) / n, lon: l.reduce((s, c) => s + c.lon * c.n, 0) / n}, carburant, rayon); }
  return l.length > 1 ? {etat: 'choix', choix: l} : autour(l[0], carburant, rayon);
});
export const chercherIci = (carburant, rayon) => essayer(async () => {
  if (!navigator.geolocation) throw {texte: 'Cet appareil ne donne pas sa position. Écrivez une ville.'};
  const c = await new Promise((ok, non) => navigator.geolocation.getCurrentPosition(p => ok(p.coords), e => non({texte: e.code === 1 ? 'La position est refusée pour ce site. Écrivez une ville, ou autorisez-la dans les réglages du navigateur.' : 'Position introuvable. Écrivez une ville.'}), {timeout: 15000, maximumAge: 300000}));
  return autour({nom: '', lat: c.latitude, lon: c.longitude}, carburant, rayon);
});
/* toutes les stations d'un secteur, sans se limiter aux 100 moins chères */
const relever = async (lieu, carburant, rayon, jours) => {
  const p = `${carburant}_prix`, a = n => n.toFixed(2), q = {select: `${p},geom`, where: `within_distance(geom,geom'POINT(${a(lieu.lon)} ${a(lieu.lat)})',${rayon + 1}km) and ${p} is not null and ${carburant}_maj>=date'${ajoute(jour(), {jours: -jours})}'`, order_by: 'id', limit: 100};
  const j = await demander(q), suite = [];
  for (let d = 100; d < j.total_count && d < 1000; d += 100) suite.push(demander({...q, offset: d}));
  return [j, ...await Promise.all(suite)].flatMap(x => x.results).filter(x => x.geom && x[p] > 0 && distance(lieu, {lat: +x.geom.lat, lon: +x.geom.lon}) <= rayon).map(x => x[p]);
};
/* moyenne sans les prix à plus de 30 % du prix médian, presque toujours des erreurs de saisie */
export const moyenneSure = l => {
  if (!l.length) return null;
  const t = [...l].sort((a, b) => a - b), m = (t[(t.length - 1) >> 1] + t[t.length >> 1]) / 2, bons = t.filter(x => Math.abs(x - m) <= m * .3), g = bons.length ? bons : t;
  return {prix: g.reduce((s, x) => s + x, 0) / g.length, n: g.length};
};
/* prix moyen à moins de 10 km d'un lieu, puis 30 s'il n'y a pas de station ; relevés de la semaine, ou du mois s'il y en a moins de trois. Ne touche pas à la page des stations */
export const prixAutour = async (lieu, carburant) => {
  for (const rayon of [10, 30]) {
    let l = await relever(lieu, carburant, rayon, 7); if (l.length < 3) l = await relever(lieu, carburant, rayon, 30);
    const m = moyenneSure(l); if (m) return {...m, rayon};
  }
  return null;
};
export const moyenne = () => R.liste.length ? R.liste.reduce((s, x) => s + x.prix, 0) / R.liste.length : null;
