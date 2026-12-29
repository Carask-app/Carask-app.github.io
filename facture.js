/* Lecture d'une facture sur l'appareil : le fichier n'est envoyé à personne. Le résultat est une proposition à vérifier. */
import {bitmap} from './iphone.js';
import {plat, jour, estVidange, REVISION, CT} from './calculs.js';
const ici = f => new URL('lecture/' + f, import.meta.url).href;

/* ---------- Du fichier au texte ---------- */
let ocr = null, dire = () => {};
const moteur = () => ocr ||= (async () => {
  const {default: T} = await import('./lecture/tesseract.esm.min.js');
  return T.createWorker('fra', 1, {workerPath: ici('worker.min.js'), corePath: ici('tesseract-core-simd-lstm.wasm.js'), langPath: ici('').replace(/\/$/, ''), workerBlobURL: false,
    logger: m => { if (m.status === 'recognizing text') dire(m.progress); }});
})().catch(e => { ocr = null; throw e; });
const reconnaitre = async c => (await (await moteur()).recognize(c)).data.text;
const toile = (l, h) => Object.assign(document.createElement('canvas'), {width: Math.round(l), height: Math.round(h)});
const image = async f => {
  const b = await bitmap(f), e = Math.min(2.5, 2200 / Math.max(b.width, b.height)), c = toile(b.width * e, b.height * e), g = c.getContext('2d');
  g.filter = 'grayscale(1)'; g.drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
};
const pdf = async f => {
  const J = await import('./lecture/pdf.min.mjs'); J.GlobalWorkerOptions.workerSrc = ici('pdf.worker.min.mjs');
  const d = await J.getDocument({data: await f.arrayBuffer(), isEvalSupported: false}).promise, r = [];
  for (let n = 1; n <= Math.min(4, d.numPages); n++) {
    const p = await d.getPage(n), t = (await p.getTextContent()).items.filter(i => i.str?.trim()), l = [];
    /* les morceaux à la même hauteur forment une ligne, de gauche à droite */
    for (const i of t) { const x = i.transform[4], y = i.transform[5], k = l.find(k => Math.abs(k.y - y) < 3); k ? k.m.push({x, s: i.str, f: x + i.width}) : l.push({y, m: [{x, s: i.str, f: x + i.width}]}); }
    let s = l.sort((a, b) => b.y - a.y).map(k => k.m.sort((a, b) => a.x - b.x).reduce((s, m, i, t) => s + (i ? (m.x - t[i - 1].f > 12 ? '   ' : m.x - t[i - 1].f > 1 ? ' ' : '') : '') + m.s, '')).join('\n');
    if (s.replace(/\s/g, '').length < 60) { const v = p.getViewport({scale: 2.4}), c = toile(v.width, v.height); await p.render({canvas: c, viewport: v}).promise; s = await reconnaitre(c); }
    r.push(s);
  }
  d.loadingTask?.destroy?.(); return r.join('\n');
};
export const lireFichier = async (f, avance) => { dire = avance || dire; return f.type === 'application/pdf' || /\.pdf$/i.test(f.name) ? pdf(f) : reconnaitre(await image(f)); };

/* ---------- Du texte aux champs ---------- */
const MOIS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
const prix = s => Number(s.replace(/[\s\u00a0\u202f.](?=\d{3}(\D|$))/g, '').replace(',', '.'));
/* écrites en texte : un iPhone resté avant iOS 16.4 ne connaît pas (?<!…), et l'appli entière ne s'ouvrirait pas */
const regle = s => { try { return new RegExp(s, 'g'); } catch { return new RegExp(s.replace(/\(\?<!.*?\]\)/g, ''), 'g'); } };
const PRIX = regle(String.raw`(?<![\d,.])\d{1,3}(?:[\s\u00a0\u202f.]\d{3})+[.,]\d{2}(?!\d)|(?<![\d,.])\d{1,6}[.,]\d{2}(?!\d)`);
const KMS = regle(String.raw`(?<![\d,.\/])(\d{1,3}(?:[ .\u00a0]\d{3})+|\d{4,6})\s*kms?\b`);
const montants = l => (l.match(PRIX) || []).map(prix);
const dates = t => {
  const r = [], pose = (a, m, j, i) => { a = +a < 100 ? 2000 + +a : +a; const d = new Date(a, m - 1, +j); if (d.getMonth() === m - 1 && a > 1989 && jour(d) <= jour()) r.push(jour(d)); };
  for (const x of t.matchAll(/\b(\d{1,2})\s?[\/.-]\s?(\d{1,2})\s?[\/.-]\s?(\d{4}|\d{2})\b/g)) pose(x[3], +x[2], x[1]);
  for (const x of t.matchAll(/\b(\d{1,2})(?:er)?\s+([a-z]{3,9})\.?\s+(\d{4})\b/g)) { const m = MOIS.findIndex(m => x[2].startsWith(m)); if (m >= 0) pose(x[3], m + 1, x[1]); }
  return r;
};
const TRAVAUX = [[/vidange/, 'Vidange'], [/distribution/, 'Distribution'], [/embrayage/, 'Embrayage'], [/plaquette/, 'Plaquettes de frein'], [/disques?( de)? frein/, 'Disques de frein'], [/\bpneus?\b|\b\d{3}[ \/]\d{2} ?z?r ?\d{2}\b/, 'Pneus'], [/geometrie|parallelisme/, 'Géométrie'], [/batterie/, 'Batterie'], [/amortisseur/, 'Amortisseurs'], [/bougies?/, 'Bougies'], [/climatisation/, 'Climatisation'], [/pare.?brise/, 'Pare-brise'], [/essuie.?glace|balais/, 'Essuie-glaces'], [/echappement/, 'Échappement'], [/alternateur/, 'Alternateur'], [/demarreur/, 'Démarreur'], [/courroie/, 'Courroie'], [/filtre a air/, 'Filtre à air'], [/filtre habitacle|filtre a pollen/, 'Filtre d’habitacle']];
const PAS_PIECE = /total|t\.?v\.?a|remise|acompte|regle|payer|solde|escompte|siret|capital|telephone|\btel\b|iban|echeance|taux|base ht|montant/;
const MO = /main.?d.?.?(oe|œ|ce|c)uvre|\bm\.?o\.?\b|temps passe|forfait pose/;

export const analyser = (texte, {vehicules = [], garages = []} = {}) => {
  const brut = texte.split(/\n/).map(l => l.trim()).filter(Boolean), p = brut.map(plat), tout = p.join('\n'), r = {pieces: []};
  /* date : celle de la facture d'abord, jamais l'échéance ni la mise en circulation */
  const c = p.flatMap((l, i) => dates(l).map(d => ({d, n: (/echeance|circulation|\bmec\b|1ere|immat|prochain|valable|naissance|livraison/.test(l) ? -5 : 0) + (/date|facture|\ble\b/.test(l) ? 2 : 0) + (/facture/.test(p[i - 1] || '') ? 1 : 0) - i / 100}))).sort((a, b) => b.n - a.n)[0];
  if (c && c.n > -4) r.date = c.d;
  const km = [...tout.matchAll(/(?:kilometrage|kms?|compteur)\s*(?:compteur|releve|vehicule|actuel)?\s*[:.=]?\s*(\d{1,3}(?:[ .\u00a0]\d{3})+|\d{3,6})(?![\d,\/])/g), ...tout.matchAll(KMS)].map(x => ({n: +x[1].replace(/\D/g, ''), avant: tout.slice(Math.max(0, x.index - 40), x.index)})).filter(x => x.n >= 100 && x.n < 1e6 && !/prochain|garantie|tous les|avant/.test(x.avant));
  if (km.length) r.km = km[0].n;
  /* total : la ligne la plus sûre, sinon rien plutôt qu'un chiffre au hasard */
  for (const m of [/net a (payer|regler)|total a (payer|regler)|reste a payer/, /total.{0,12}t\.?t\.?c|montant.{0,12}t\.?t\.?c|t\.?t\.?c.{0,12}total/, /\bt\.?t\.?c\b/, /^\W*total\b(?!.*(h\.?t|tva))/]) {
    const l = p.flatMap((x, i) => m.test(x) ? [...montants(x), ...(montants(x).length ? [] : montants(p[i + 1] || ''))] : []).filter(x => x > 0);
    if (l.length) { r.total = Math.max(...l); break; }
  }
  /* pièces : désignation, quantité, prix unitaire, montant ; gardées seulement si le calcul tombe juste */
  let mo = 0;
  for (const [i, l] of brut.entries()) {
    const m = montants(l); if (PAS_PIECE.test(p[i]) || !m.length) continue;
    if (MO.test(p[i])) { mo += m.length > 1 ? Math.max(...m) : m[0]; continue; }
    if (m.length < 2) continue;
    const a = l.search(PRIX), tete = l.slice(0, a).trim(); let nom = tete, qte = null, pu = null;
    const q = tete.match(/^(.*\D)\s+(\d{1,3})$/), nets = m;
    if (q && nets.some((x, k) => nets.slice(k + 1).some(y => Math.abs(x * q[2] - y) < .06))) { nom = q[1]; qte = +q[2]; pu = nets.find((x, k) => nets.slice(k + 1).some(y => Math.abs(x * qte - y) < .06)); }
    else for (let k = 0; k + 2 < nets.length + 0 && pu == null; k++) if (Math.abs(nets[k] * nets[k + 1] - nets[k + 2]) < .06) { qte = nets[k]; pu = nets[k + 1]; }
    if (pu == null || nom.length < 3) continue;
    let ref = ''; const x = nom.match(/^((?=[A-Z0-9.\-\/]*\d)[A-Z0-9][A-Z0-9.\-\/]{3,})\s+(?=\S{3})/); if (x) { ref = x[1]; nom = nom.slice(x[0].length); }
    nom = nom.replace(/^[\W_]+|[\s|:;.,_-]+$/g, '').replace(/\s+/g, ' '); if (nom.replace(/[^a-zà-ÿ]/gi, '').length < 3) continue;
    if (r.pieces.length < 30) r.pieces.push({nom: nom.slice(0, 80), ref, qte, prix: pu});
  }
  if (mo) r.mainOeuvre = Math.round(mo * 100) / 100;
  /* garage : un nom déjà connu, sinon une ligne d'en-tête qui y ressemble */
  const colle = s => plat(s).replace(/[^a-z0-9]/g, ''), g = garages.find(g => colle(g.nom).length > 3 && colle(tout).includes(colle(g.nom)));
  if (g) r.garageId = g.id; else {
    const i = p.slice(0, 14).findIndex(l => /garage|\bauto\b|automobiles?|norauto|feu vert|speedy|midas|euromaster|point s\b|\bpneus?\b|carrosserie|concession|autodistribution|\bad expert|motos?\b|carglass|securitest|autosur|dekra|autovision/.test(l) && !/facture|client|vehicule|marque|modele|@|www|adresse/.test(l));
    if (i >= 0) r.garageNom = brut[i].split(/ {3,}|\s[|•]\s/)[0].replace(/^[\W_]+|[\s|:;.,_-]+$/g, '').slice(0, 60);
  }
  const im = texte.toUpperCase().replace(/[^A-Z0-9]/g, ''), v = vehicules.find(v => { const x = (v.immat || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return x.length > 4 && im.includes(x); });
  if (v) r.vehiculeId = v.id;
  const corps = p.filter(l => !/prochain|conseil|prevoir|recommand/.test(l)).join('\n'), t = TRAVAUX.filter(([m]) => m.test(corps)).map(x => x[1]);
  r.type = /proces.verbal de controle|controle technique (periodique|volontaire)|contre.visite/.test(corps) || (/controle technique/.test(corps) && !t.length) ? CT : estVidange(corps) || /\brevision\b/.test(corps) ? REVISION : t.length || r.pieces.length ? 'Réparation' : '';
  r.titre = r.type === CT ? CT : t.length ? t.slice(0, 3).map((x, i) => i ? x[0].toLowerCase() + x.slice(1) : x).join(', ') : r.type === REVISION ? REVISION : '';
  return r;
};
