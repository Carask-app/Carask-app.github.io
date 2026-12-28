/* Listes pour choisir un véhicule. Tout est dans l'appli (dossier catalogue/, voir LICENCES.md) : rien n'est envoyé. */
import {plat} from './calculs.js';
export const TYPES = [['auto', 'Voiture', 'berline'], ['utilitaire', 'Utilitaire', 'utilitaire'], ['moto', 'Moto ou scooter', 'moto'], ['quad', 'Quad ou buggy', 'moto'], ['sanspermis', 'Voiture sans permis', 'citadine'], ['campingcar', 'Camping-car ou van', 'utilitaire']];
let donnees, attente, index; const fichiers = {};
const lire = u => fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
export const charger = () => attente ||= lire('catalogue/catalogue.json').then(d => { donnees = d; }).catch(e => { attente = null; throw e; });
export const pret = () => !!donnees;
const net = s => plat(s).replace(/ø/g, 'o').replace(/[^a-z0-9+#]/g, '');
const ligneDe = (type, marque) => donnees?.[type]?.find(m => net(m[0]) === net(marque));
export const marques = type => (donnees?.[type] || []).map(([nom, rang]) => ({nom, rang}));
export const modeles = (type, marque) => (ligneDe(type, marque)?.[3] || []).map(([nom, de = 0, a = 0, forme = '', autres = []]) => ({nom, de, a, forme, autres}));

/* ---------- Versions : un fichier par marque, chargé quand il sert ---------- */
const cle = (type, marque) => `${type}-${net(marque)}`;
export const chargerVersions = (type, marque) => { const k = cle(type, marque); if (!ligneDe(type, marque)?.[2]) return Promise.resolve(); fichiers[k] ||= {}; return fichiers[k].p ||= lire(`catalogue/versions/${encodeURIComponent(k)}.json`).then(d => { fichiers[k].d = d; }).catch(e => { fichiers[k].p = null; throw e; }); };
/* Vrai quand on sait s'il y a des versions : fichier chargé, ou marque qui n'en a pas */
export const versionsPretes = (type, marque) => !ligneDe(type, marque)?.[2] || !!fichiers[cle(type, marque)]?.d;
export const versions = (type, marque, modele) => (fichiers[cle(type, marque)]?.d?.[modele] || []).map(([nom, energie, ch, de, a, gb]) => ({nom: [nom, ch && !new RegExp(`\\b${ch} ?ch\\b`, 'i').test(nom) ? ch + ' ch' : ''].filter(Boolean).join(' '), energie, de, a, gb}));

/* ---------- Recherche ---------- */
/* « VT125C » donne vt, 125, c : lettres et chiffres se cherchent séparément */
const bouts = s => plat(s).replace(/ø/g, 'o').match(/[a-z]+|\d+/g) || [];
const ecart = (a, b, max) => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({length: b.length + 1}, (_, i) => i), pp;
  for (let i = 1; i <= a.length; i++) {
    const l = [i]; for (let j = 1; j <= b.length; j++) { l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (pp && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], pp[j - 2] + 1); }
    pp = p; p = l;
  }
  return p[b.length];
};
/* 0 : le mot y est ; plus haut : avec une faute ; Infinity : absent */
const prix = (m, mots) => {
  if (/\d/.test(m)) return mots.includes(m) ? 0 : m.length > 2 && mots.some(x => x.startsWith(m)) ? .5 : Infinity;
  const max = m.length < 3 ? 0 : m.length < 6 ? 1 : 2; let r = Infinity;
  for (const x of mots) { if (x === m) return 0; if (x.startsWith(m)) r = Math.min(r, .2); else if (max && !/\d/.test(x) && x.length > 1) { const e = ecart(m, x, max); if (e <= max) r = Math.min(r, e); } }
  return r;
};
const note = (q, texte, mots) => {
  let t = 0, absents = 0;
  for (const m of q) { const p = prix(m, mots); if (p === Infinity) absents++; else t += p; }
  if (!absents) return t;
  /* « shadowvt » ou « swiftsport » écrits d'un seul bloc */
  return texte.includes(q.join('')) ? .5 : Infinity;
};
/* « c3 », « serie 3 » et « clio » trouvent C3, Série 3 et Clio ; le début du nom passe devant, les fautes de frappe après */
export const chercher = (l, q) => {
  const t = net(q); if (!t) return l;
  const juste = l.map(x => ({x, i: Math.min(...[x.nom, ...(x.autres || [])].map(n => { const i = net(n).indexOf(t); return i < 0 ? Infinity : i ? 1 : 0; }))})).filter(o => o.i < Infinity).sort((a, b) => a.i - b.i).map(o => o.x);
  if (juste.length > 4) return juste;
  const b = bouts(q), vu = new Set(juste);
  return [...juste, ...l.filter(x => !vu.has(x)).map(x => { const n = [x.nom, ...(x.autres || [])].join(' '); return {x, n: note(b, net(n), bouts(n))}; }).filter(o => o.n < Infinity).sort((a, b) => a.n - b.n).slice(0, 20).map(o => o.x)];
};
export const debute = (l, q) => l.some(x => net(x.nom).startsWith(net(q)));
export const exact = (l, q) => l.some(x => net(x.nom) === net(q));
/* Cherche « honda shadow 125 » dans toutes les marques ; le type demandé passe devant. Sans résultat, la fin est laissée aux versions : « swift sport 136 » trouve Swift. */
const VAGUES = /^(quad|moto|scooter|voiture|auto|utilitaire|camion|fourgon|camping|car|van|cv|ch|cc|cm)$/;
export const partout = (q, type = '', max = 30) => {
  if (!donnees || net(q).length < 2) return [];
  const tous = bouts(q), utiles = tous.filter(m => !VAGUES.test(m)); let r = trouver(tous, type, max);
  for (let n = utiles.length; n && !r.length; n--) r = trouver(utiles.slice(0, n), type, max);
  return r;
};
const trouver = (b, type, max) => {
  index ||= TYPES.flatMap(([t]) => (donnees[t] || []).flatMap(([marque, rang, , l]) => l.map(([nom, , , , autres = []], i) => { const n = [marque, nom, ...autres].join(' '); return {type: t, marque, nom, rang: (rang ? 0 : 1) + Math.min(i, 99) / 100, texte: net(n), mots: bouts(n), propre: bouts(nom)}; })));
  return index.map(x => ({x, n: note(b, x.texte, x.mots)})).filter(o => o.n < Infinity)
    .map(o => ({x: o.x, n: o.n + (type && o.x.type !== type ? 3 : 0) + (o.x.propre.some(m => m === b[b.length - 1] || m === b[0]) ? 0 : .3) + o.x.rang / 10})).sort((a, b) => a.n - b.n).slice(0, max).map(o => o.x);
};
/* Cherche « swift sport 136 » dans les versions déjà chargées d'une marque. */
export const chercherVersions = (type, marque, q, max = 20) => {
  const d = fichiers[cle(type, marque)]?.d, b = bouts(q), m = bouts(marque), qs = b.filter(x => !m.includes(x)); if (!d || qs.length < 2) return [];
  const r = [];
  for (const modele of Object.keys(d)) {
    const mm = bouts(modele), reste = qs.filter(x => prix(x, mm) > 1); if (reste.length === qs.length || !reste.length) continue;
    versions(type, marque, modele).forEach((v, i) => { const n = note(reste, net(v.nom), bouts(v.nom)); if (n < Infinity) r.push({modele, i, v, n: n + mm.filter(x => !qs.includes(x)).length}); });
  }
  return r.sort((a, b) => a.n - b.n || b.v.a - a.v.a).slice(0, max);
};
