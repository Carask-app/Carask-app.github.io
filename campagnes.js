/* Rappels constructeur : alertes officielles de la Commission européenne (Safety Gate, licence CC0), servies par Opendatasoft.
   La recherche envoie seulement la marque et le modèle. Le tri par date se fait ici ; seul le numéro de série permet au constructeur de confirmer. */
import {plat, versDate} from './calculs.js';
const API = 'https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/healthref-europe-rapex-fr/records', PRE = 'al-rc:', JOUR = 864e5;
const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let prevenir = () => {}; export const observer = f => { prevenir = f; };
const mots = s => plat(s).replace(/[^a-z0-9]+/g, ' ').trim();
const contient = (t, m) => (' ' + mots(t) + ' ').includes(' ' + m + ' ');
const MARQUES = {vw: 'volkswagen', mercedes: 'mercedes', 'mercedes benz': 'mercedes'};
/* « Clio 4 » ou « Clio IV RS » se cherche « clio » ; « 208 », « C3 », « Série 3 » et « MT-07 » restent entiers */
export const cle = v => {
  const marque = mots(v.marque), t = mots(v.modele).split(' ').filter(Boolean); if (!marque || !t.length) return null;
  const modele = /^(serie|classe|class|id|model|ds|e|mt|t|grand|santa|land|range|kia|xsr|cb|z)$/.test(t[0]) && t[1] ? t.slice(0, 2).join(' ') : t[0];
  /* « Classe A » s'écrit aussi « A-Class », « Série 3 » « 3 Series » */
  const [x, y] = modele.split(' '), autre = x === 'classe' ? `${y} class` : x === 'serie' ? `${y} series` : '';
  return {marque: MARQUES[marque] || marque, modele, noms: [modele, autre].filter(Boolean)};
};
/* « 7.06.2023 – 21.01.2026 » : début et fin de fabrication, sur la ligne du modèle s'il y en a une */
const MOIS = ['jan', 'fe[bv]', 'mar', 'a[pv]r', 'ma[iy]', 'jui?n', 'jui?l', 'ao?u[gt]', 'sep', 'oct', 'nov', 'dec'], NOM = `(?:${MOIS.join('|')})[a-z]*\\.?`;
/* dates d'un texte libre, français ou anglais ; « entre le 7 et le 12 juin 2018 » reprend le mois et l'année de la date suivante */
const datesDe = brut => {
  const t = plat(brut).replace(/\bvin\b.*?(?=\/\/|\n|$)/g, ' ').replace(/[\u00a0\u202f\t]/g, ' '), r = [];
  const re = new RegExp(`\\b(20\\d\\d|19\\d\\d)[.\\/-](\\d{1,2})[.\\/-](\\d{1,2})\\b|\\b(\\d{1,2})[.\\/-](\\d{1,2})[.\\/-]((?:19|20)?\\d\\d)\\b|\\b(\\d{1,2})[.\\/-]((?:19|20)\\d\\d)\\b|\\b(?:(\\d{1,2})(?:st|nd|rd|th|er)? +(?:of +)?)?(${NOM})(?: +(?:of +)?((?:19|20)\\d\\d))?\\b|\\b(?:between|from|entre|du)(?: le)? +(\\d{1,2})(?= +(?:and|to|et|au)\\b)`, 'g');
  for (const x of t.matchAll(re)) {
    if (x[1]) r.push({a: +x[1], m: +x[2], j: +x[3]}); else if (x[4]) r.push({a: +x[6] < 100 ? 2000 + +x[6] : +x[6], m: +x[5], j: +x[4]}); else if (x[7]) r.push({a: +x[8], m: +x[7]});
    else if (x[10]) r.push({a: +x[11] || 0, m: MOIS.findIndex(m => new RegExp('^' + m).test(x[10])) + 1, j: +x[9] || 0}); else if (x[12]) r.push({j: +x[12]});
  }
  for (let i = r.length - 2; i >= 0; i--) { r[i].m ||= r[i + 1].m; r[i].a ||= r[i + 1].a; }
  const l = r.filter(d => d.a && d.m >= 1 && d.m <= 12 && (d.j || 1) <= 31).flatMap(d => d.j ? [+new Date(d.a, d.m - 1, d.j)] : [+new Date(d.a, d.m - 1, 1), +new Date(d.a, d.m, 0)]);
  if (l.length === 1 && /\b(before|prior|until|up to|avant|jusqu)/.test(t)) l.unshift(0);
  return l;
};
/* début et fin de fabrication, sur la ligne du modèle s'il y en a une */
export const periode = (texte, noms) => {
  const l = String(texte || '').split(/\n/).filter(x => noms.some(m => contient(x, m)) && datesDe(x).length), d = datesDe(l.length ? l.join('\n') : texte);
  return d.length ? [Math.min(...d), Math.max(...d)] : null;
};
const chercher = async k => {
  const p = new URLSearchParams({limit: 100, order_by: 'alert_date desc', select: 'alert_number,alert_date,product_name,product_model_type,product_production_date,product_recall_code,alert_description,rapex_url,product_brand',
    where: `product_category="Véhicules à moteur" and search(product_brand,"${k.marque}") and (${k.noms.map(m => `search(product_name,"${m}") or search(product_model_type,"${m}")`).join(' or ')})`});
  const r = await fetch(API + '?' + p, {signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer', credentials: 'omit'}); if (!r.ok) throw Error('campagnes');
  return ((await r.json()).results || []).filter(x => k.noms.some(m => contient(x.product_name, m) || contient(x.product_model_type, m))).map(x => ({
    n: String(x.alert_number || '').slice(0, 40), d: String(x.alert_date || '').slice(0, 10), nom: String(x.product_name || '').slice(0, 160), code: String(x.product_recall_code || '').slice(0, 60),
    t: String(x.alert_description || '').slice(0, 900), p: periode(x.product_production_date, k.noms), u: /^https:\/\/ec\.europa\.eu\//.test(x.rapex_url) ? x.rapex_url : ''})).filter(x => x.n);
};
const enCours = new Set(); let pause = 0;
/* {liste, fiable, attente} : fiable si la date du véhicule a servi au tri */
export const campagnes = v => {
  const k = cle(v); if (!k) return {liste: [], manque: true};
  const c = PRE + k.marque + '|' + k.modele, m = lire(c);
  if ((!m || Date.now() - m.le > JOUR) && !enCours.has(c) && Date.now() > pause) {
    enCours.add(c); chercher(k).then(l => { ecrire(c, {l, le: Date.now()}); prevenir(); }, () => { pause = Date.now() + 300000; if (!m) prevenir(); }).finally(() => enCours.delete(c));
  }
  if (!m) return {liste: [], attente: Date.now() > pause, echec: Date.now() <= pause};
  const f = v.dateFab && +versDate(v.dateFab), i = v.dateCirc && +versDate(v.dateCirc);
  /* avec l'année seule : tout ce qui a pu sortir d'usine entre le début de l'année d'avant et la fin de celle-ci */
  const an = !f && !i && +v.annee, d0 = an && +new Date(an - 1, 0, 1), d1 = an && +new Date(an, 11, 31);
  /* une voiture est souvent immatriculée quelques mois après sa fabrication */
  const dedans = x => an ? (x.p ? d1 >= x.p[0] && d0 <= x.p[1] : d0 <= +versDate(x.d)) : !x.p ? !(f || i) || (f || i) <= +versDate(x.d) : (f ? f >= x.p[0] - 5 * JOUR && f <= x.p[1] + 5 * JOUR : i ? i >= x.p[0] && i <= x.p[1] + 365 * JOUR : true);
  return {liste: m.l.filter(x => dedans(x) && !v.campagnes?.[x.n]), traitees: m.l.filter(x => v.campagnes?.[x.n]).length, fiable: !!(f || i || an)};
};
