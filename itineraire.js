/* Coût d'un trajet entre deux adresses.
   Adresses et lieux de France : Géoplateforme (IGN), sans clé. Villes étrangères : liste livrée avec l'appli (GeoNames).
   Route : Valhalla, serveur public de FOSSGIS sur les données OpenStreetMap, au plus une demande par seconde. Secours en France : itinéraire de l'IGN, sans les péages.
   Péages : peages/calcul.js. Rien ne part avant que la personne écrive une adresse ou demande le calcul. */
import {passages, calculer, decoder, coder, dist} from './peages/calcul.js';
import {jour} from './calculs.js';
import * as Carb from './carburants.js';
const IGN = 'https://data.geopf.fr/', ROUTE = 'https://valhalla1.openstreetmap.de/';
export const PAYS = {BE: 'Belgique', LU: 'Luxembourg', DE: 'Allemagne', CH: 'Suisse', IT: 'Italie', ES: 'Espagne', NL: 'Pays-Bas', GB: 'Royaume-Uni', PT: 'Portugal', AT: 'Autriche', PL: 'Pologne', CZ: 'Tchéquie', SI: 'Slovénie', HR: 'Croatie', DK: 'Danemark', SE: 'Suède', SK: 'Slovaquie', HU: 'Hongrie', RO: 'Roumanie', BG: 'Bulgarie', GR: 'Grèce', NO: 'Norvège', RS: 'Serbie', BA: 'Bosnie-Herzégovine', ME: 'Monténégro', MK: 'Macédoine du Nord', AL: 'Albanie', EE: 'Estonie', LV: 'Lettonie', LT: 'Lituanie', AD: 'Andorre', MC: 'Monaco'};
/* vignette obligatoire sur les autoroutes, même sans barrière */
const VIGNETTE = ['CH', 'AT', 'SI', 'CZ', 'SK', 'HU', 'RO', 'BG'];
/* etat : '' (rien), 'attente', 'ok' ou 'erreur' ; de, a : {nom, lat, lon} ; r : dernier résultat */
export const T = {etat: '', message: '', de: null, a: null, sans: false, r: null, props: [], champ: ''};
let prevenir = () => {}; export const observer = f => { prevenir = f; };
const net = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const json = async (u, o = {}, delai = 20000) => {
  const s = new AbortController(), t = setTimeout(() => s.abort(), delai);
  try { const r = await fetch(u, {...o, signal: s.signal, credentials: 'omit'}); if (!r.ok) throw {statut: r.status}; return await r.json(); } finally { clearTimeout(t); }
};
const local = f => { let p; return () => p ||= json(f).catch(e => { p = null; throw e; }); };
const villes = local('peages/villes.json'), tarifs = local('peages/peages.json');

/* ---------- Suggestions ---------- */
let tourS = 0, minuterie;
const proposer = async texte => {
  const q = net(texte), etr = villes().then(l => { const x = []; for (const v of l) { const n = net(v[0]), o = v[4] ? net(v[4]) : ''; if (n.startsWith(q) || o.startsWith(q)) x.push({nom: `${v[0]}, ${PAYS[v[1]] || v[1]}`, lat: v[2], lon: v[3], exact: n === q || o === q}); if (x.length > 3) break; } return x; }).catch(() => []);
  const fr = json(IGN + 'geocodage/completion/?' + new URLSearchParams({text: texte.trim().slice(0, 120), type: 'PositionOfInterest,StreetAddress', maximumResponses: 12}), {}, 8000).then(j => { const l = (j.results || []).filter(x => !x.poiType?.includes('lieu-dit non habité')).map(x => ({nom: x.fulltext, lat: x.y, lon: x.x, ville: !!x.poiType?.includes('commune') && net(x.names?.[0])})), v = new Set(l.map(x => x.ville).filter(Boolean)); return l.filter(x => x.ville || ![...v].some(n => new RegExp(`^${n}( \\d{5})? ${n}$`).test(net(x.nom)))); });
  const [e, f] = await Promise.all([etr, fr.catch(() => null)]);
  if (!f && !e.length) throw 0;
  const l = [...(f || [])].sort((a, b) => !!b.ville - !!a.ville), vus = new Set(), forte = e.filter(x => x.exact && q.length > 3), reste = e.filter(x => !forte.includes(x));
  return [...l.slice(0, 1), ...forte, ...l.slice(1, 5), ...reste].filter(x => { const k = net(x.nom); return !vus.has(k) && vus.add(k); }).slice(0, 7);
};
/* 300 ms après la dernière lettre : au plus trois demandes par seconde */
export const saisir = (champ, texte) => {
  clearTimeout(minuterie); const t = ++tourS; T[champ] = null; T.champ = champ; T.r = null; T.etat = '';
  if (net(texte).length < 3) { T.props = []; prevenir('props'); return; }
  minuterie = setTimeout(async () => {
    let l; try { l = await proposer(texte); } catch { l = null; }
    if (t !== tourS) return; T.props = l || []; T.vide = l ? (l.length ? '' : 'Aucune adresse trouvée. Ajoutez la ville ou le code postal.') : 'La recherche d’adresses ne répond pas. Vérifiez la connexion, ou écrivez la distance plus bas.'; prevenir('props');
  }, 300);
};
export const choisir = i => { const x = T.props[i]; clearTimeout(minuterie); tourS++; if (!x) return null; T[T.champ] = {nom: x.nom, lat: x.lat, lon: x.lon}; T.props = []; T.vide = ''; return x; };
export const fermer = () => { clearTimeout(minuterie); tourS++; T.props = []; T.vide = ''; };
export const inverser = () => { [T.de, T.a] = [T.a, T.de]; T.r = null; T.etat = ''; };
export const ici = () => new Promise((ok, non) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({nom: 'Ma position', lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4)}), e => non(e.code === 1 ? 'La position est refusée pour ce site. Écrivez une adresse.' : 'Position introuvable. Écrivez une adresse.'), {timeout: 15000, maximumAge: 300000}) : non('Cet appareil ne donne pas sa position. Écrivez une adresse.'));

/* ---------- Route ---------- */
let dernier = 0;
const valhalla = async (chemin, corps) => {
  const attendre = dernier + 1100 - Date.now(); if (attendre > 0) await new Promise(r => setTimeout(r, attendre));
  dernier = Date.now(); return json(ROUTE + chemin, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corps)}, 30000);
};
const ATTRIBUTS = ['edge.toll', 'edge.length', 'edge.names', 'edge.road_class', 'edge.end_shape_index', 'node.type', 'node.admin_index', 'admin.country_code', 'shape'];
/* les barrières franchies et les pays traversés. Le serveur refuse parfois un long tracé d'un seul tenant : il est alors relu par morceaux de 150 km */
const demanderTrace = (shape, costing, shape_match = 'edge_walk') => valhalla('trace_attributes', {encoded_polyline: shape, costing, shape_match, filters: {action: 'include', attributes: ATTRIBUTS}});
const tracer = async (shape, costing) => {
  try { return passages([await demanderTrace(shape, costing)]); } catch (e) { if (e?.statut !== 400) throw e; }
  const pts = decoder(shape), bouts = []; let debut = 0, km = 0;
  for (let i = 1; i < pts.length; i++) { km += dist(...pts[i - 1], ...pts[i]); if (km > 150 || i === pts.length - 1) { bouts.push(coder(pts.slice(debut, i + 1))); debut = i; km = 0; } }
  const l = []; for (const b of bouts) l.push(await demanderTrace(b, costing, 'walk_or_snap'));
  return passages(l);
};
const parValhalla = async (de, a, sans, moto) => {
  const costing = moto ? 'motorcycle' : 'auto', j = await valhalla('route', {locations: [de, a].map(p => ({lat: p.lat, lon: p.lon})), costing, ...(sans ? {costing_options: {[costing]: {use_tolls: 0, exclude_tolls: true}}} : {}), units: 'kilometers', directions_options: {directions_type: 'none'}});
  const s = j.trip.summary, r = {km: s.length, min: s.time / 60, bac: !!s.has_ferry, trace: null};
  r.trace = await tracer(j.trip.legs[0].shape, costing).catch(() => s.has_toll ? null : {km: r.km, gares: [], payants: [], pays: {}});
  return r;
};
const parIGN = async (de, a, sans) => {
  const j = await json(IGN + 'navigation/itineraire?' + new URLSearchParams({resource: 'bdtopo-osrm', start: `${de.lon},${de.lat}`, end: `${a.lon},${a.lat}`, profile: 'car', optimization: 'fastest', getSteps: 'false', distanceUnit: 'kilometer', timeUnit: 'minute', geometryFormat: 'polyline', ...(sans ? {constraints: JSON.stringify({constraintType: 'banned', key: 'wayType', operator: '=', value: 'autoroute'})} : {})}));
  if (!(j.distance > 0)) throw 0; return {km: j.distance, min: j.duration, trace: null, secours: true};
};
/* prix moyen du carburant autour du départ, le jour même */
const prixDepart = async (de, carburant) => { if (!carburant) return null; const p = await Carb.prixAutour(de, carburant).catch(() => null); return p && {...p, carburant}; };
/* o : {carburant, moto, sans} */
let tour = 0;
export const calculerTrajet = async o => {
  const t = ++tour, {de, a} = T; if (!de || !a) return;
  Object.assign(T, {etat: 'attente', message: '', r: null}); prevenir();
  try {
    if (Math.hypot(de.lat - a.lat, de.lon - a.lon) < 1e-4) throw {texte: 'Le départ et l’arrivée sont au même endroit.'};
    const prix = prixDepart(de, o.carburant);
    let r; try { r = await parValhalla(de, a, o.sans, o.moto); } catch (e) { if (t !== tour) return; if (e?.statut === 400) r = await parIGN(de, a, o.sans).catch(() => { throw {texte: 'Aucune route trouvée entre ces deux adresses.'}; }); else r = await parIGN(de, a, o.sans); }
    const tab = r.trace && await tarifs().catch(() => null), p = await prix; if (t !== tour) return;
    Object.assign(T, {etat: 'ok', r: {...r, tab, prix: p, sans: o.sans, le: jour()}}); prevenir();
  } catch (e) { if (t === tour) { Object.assign(T, {etat: 'erreur', message: e?.texte || 'Le service d’itinéraire ne répond pas. Réessayez dans un instant, ou écrivez la distance plus bas.'}); prevenir(); } }
};
/* k : classe de péage, 0 (voiture), 1 (plus de 2 m) ou 2 (moto). Rend null si les péages n'ont pas pu être calculés */
const ETE = d => { const m = d.slice(5); return m >= '06-15' && m <= '09-15'; };
export const peages = k => {
  const {r} = T; if (!r?.trace || !r.tab) return null;
  const p = calculer(r.tab, r.trace, k, ETE(r.le));
  return {...p, vignettes: Object.entries(r.trace.pays).filter(([c, x]) => x.autoroute && VIGNETTE.includes(c)).map(([c]) => c)};
};
