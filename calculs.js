/* Calculs à partir des fiches : dates, rappels, contrôle technique, jauges, dépenses, consommation, alertes. Aucun affichage ici. */
export const D = {vehicules: [], entretiens: [], garages: [], releves: [], planifies: [], alertes: []};
export const REVISION = 'Révision annuelle', CT = 'Contrôle technique';
const pad = n => String(n).padStart(2, '0');
export const jour = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const versDate = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
export const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* le 31 janvier plus un mois donne le dernier jour de février */
export const ajoute = (s, {mois = 0, jours = 0}) => { const [a, m, j] = s.split('-').map(Number), fin = new Date(a, m + mois, 0).getDate(); return jour(new Date(a, m - 1 + mois, Math.min(j, fin) + jours)); };
export const ecart = (a, b) => Math.round((versDate(b) - versDate(a)) / 864e5);
export const parId = (c, id) => D[c].find(x => x.id === id);
/* année choisie dans la liste, sinon celle des papiers */
export const anneeDe = v => v.annee || (v.dateFab || v.dateCirc || '').slice(0, 4);
export const recents = l => [...l].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.cree || 0) - (a.cree || 0));
export const sommePieces = e => (e.pieces || []).reduce((s, p) => s + (p.prix || 0) * (p.qte ?? 1), 0);
/* une révision ou un contrôle plus récent du même véhicule remplace le rappel des précédents, même saisis après coup */
const remplace = e => [REVISION, CT].includes(e.type) && D.entretiens.some(x => x.vehiculeId === e.vehiculeId && x.type === e.type && x.id !== e.id && ((x.date || '') > (e.date || '') || x.date === e.date && (x.cree || 0) > (e.cree || 0)));
/* ce qui était planifié et que cet entretien vient de faire */
export const plansFaits = d => [REVISION, CT].includes(d.type) ? D.planifies.filter(p => !p.ech && !p.fait && p.vehiculeId === d.vehiculeId && p.type === d.type && p.date <= (d.ctRes === 'cv' ? d.date : ajoute(d.date, {jours: 60}))) : [];
export const cout = e => e.total ?? (sommePieces(e) + (e.mainOeuvre || 0));

/* ---------- Kilométrage ---------- */
/* le même jour, le plus grand kilométrage est le dernier */
export const relevesDe = id => [...D.releves, ...D.entretiens].filter(x => x.vehiculeId === id && x.km != null).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.km - a.km);
export const kmDe = id => relevesDe(id)[0];
/* kilomètres par jour, sur les 18 derniers mois ; null si les relevés sont trop rapprochés */
export const rythme = id => {
  const l = relevesDe(id), fin = l[0]; if (!fin?.date) return null;
  const debut = l.filter(x => x.date && ecart(x.date, fin.date) <= 550).at(-1), j = ecart(debut.date, fin.date), km = fin.km - debut.km;
  return j >= 30 && km > 0 ? km / j : null;
};
/* kilométrage estimé à une date, entre deux relevés ou d'après le rythme avant le premier ; null si rien ne permet de le dire */
export const kmVers = (id, date) => {
  const l = relevesDe(id).filter(x => x.date), apres = l.filter(x => x.date >= date).at(-1), avant = l.find(x => x.date <= date);
  if (avant && apres) { const j = ecart(avant.date, apres.date); return Math.round(avant.km + (j ? (apres.km - avant.km) * ecart(avant.date, date) / j : 0)); }
  const r = rythme(id); return apres && r ? Math.max(0, Math.round(apres.km - r * ecart(date, apres.date))) : null;
};

/* ---------- Contrôle technique (France) ----------
   Voiture et utilitaire léger : avant les 4 ans, puis tous les 2 ans. Moto et scooter : avant les 5 ans (immatriculés depuis 2022), puis tous les 3 ans.
   Contre-visite : 2 mois après le contrôle, et la durée suivante part du contrôle d'origine. */
export const controle = v => {
  if (v.ctSans) return {sans: true};
  const l = recents(D.entretiens.filter(e => e.vehiculeId === v.id && e.type === CT && e.date)), d = l[0], moto = v.forme === 'moto';
  if (d?.ctRes === 'cv') return {date: ajoute(d.date, {mois: 2}), cv: true, duree: 61};
  let date = '', duree = moto ? 1095 : 730;
  if (d) {
    let base = d.date;
    for (const p of l.slice(1)) if (p.ctRes === 'cv' && base <= ajoute(p.date, {mois: 3})) base = p.date; else break;
    date = d.prochainDate || ajoute(base, {mois: moto ? 36 : 24, jours: -1});
  } else {
    const c = v.dateCirc || v.dateFab;
    if (c && !(moto && c < '2022')) { const p = ajoute(c, {mois: moto ? 60 : 48, jours: -1}); /* déjà passée : on ne l'annonce que si le véhicule était suivi avant, sinon le contrôle a sans doute été fait sans être noté */ if (p >= jour() || v.cree && jour(new Date(v.cree)) <= p) { date = p; duree = moto ? 1826 : 1461; } }
  }
  if (v.ctDate && v.ctDate > date) date = v.ctDate;
  return date ? {date, duree, note: !!d?.prochainDate && !d.rappelFait && date === d.prochainDate} : {inconnu: true};
};

/* ---------- Pneus hiver ----------
   Équipement obligatoire en montagne du 1er novembre au 31 mars, pour les véhicules à quatre roues et plus (service-public.gouv.fr, A14389).
   Un seul rappel pour toutes les voitures, visible trois semaines avant chaque date. S'il n'est pas coché, celui du 1er novembre reste jusqu'au 9 mars, puis celui du 31 mars prend le relais. `hiver` d'un véhicule : {fait: date cochée, non: sans rappel}. */
const AVANT_HIVER = 21;
export const pneusHiver = l => {
  const x = l.filter(v => !v.archive && v.forme !== 'moto' && !v.hiver?.non).map(v => {
    const j = jour(), an = +j.slice(0, 4);
    return {v, date: [an, an + 1, an + 2].flatMap(a => [`${a}-03-31`, `${a}-11-01`]).find(d => d >= j && d > (v.hiver?.fait || ''))};
  });
  if (!x.length) return null;
  const date = x.map(o => o.date).sort()[0], vs = x.filter(o => o.date === date).map(o => o.v), monter = date.endsWith('11-01');
  return {id: 'hiver', hiver: true, vs, vehiculeId: vs[0].id, type: 'Pneus', titre: monter ? 'Monter les pneus hiver' : 'Enlever les pneus hiver', dit: monter ? 'obligatoires en montagne dès le 1er novembre' : 'plus obligatoires après le 31 mars', prochainDate: date};
};

const pneusEnCours = l => {
  const j = jour(), an = +j.slice(0, 4), debut = `${j >= `${an}-11-01` ? an : an - 1}-11-01`;
  if (ecart(j, `${+debut.slice(0, 4) + 1}-03-31`) <= AVANT_HIVER) return null;
  const vs = l.filter(v => !v.archive && v.forme !== 'moto' && !v.hiver?.non && (v.hiver?.fait || '') < debut);
  return vs.length ? {id: 'hiver', hiver: true, enCours: true, vs, vehiculeId: vs[0].id, type: 'Pneus', titre: 'Monter les pneus hiver', dit: 'obligatoires en montagne jusqu’au 31 mars', prochainDate: debut} : null;
};

/* ---------- Rappels ---------- */
export const rappels = id => {
  const actifs = D.vehicules.filter(v => !v.archive && (!id || v.id === id)), ids = new Set(actifs.map(v => v.id));
  const plans = D.planifies.filter(p => !p.fait && !(p.ech && p.tacite && !p.quand));
  const cts = actifs.map(v => ({v, c: controle(v)})).filter(({v, c}) => c.date && !c.note && !plans.some(p => p.vehiculeId === v.id && p.type === CT && p.date <= c.date))
    .map(({v, c}) => ({id: 'ct-' + v.id, ct: true, vehiculeId: v.id, type: CT, titre: c.cv ? 'Contre-visite' : CT, prochainDate: c.date}));
  const h = pneusHiver(actifs), mtn = pneusEnCours(actifs), pneus = mtn ? [mtn] : h && ecart(jour(), h.prochainDate) <= AVANT_HIVER ? [h] : [];
  return [...D.entretiens.filter(e => !remplace(e)), ...pneus, ...plans.map(p => ({...p, plan: true, prochainDate: p.date})), ...cts].filter(e => (e.prochainDate || e.prochainKm != null) && !e.rappelFait && ids.has(e.vehiculeId)).map(e => {
    /* pas un retard : l'obligation ne vaut qu'en montagne ; les rappels datés passent devant */
    if (e.enCours) return {e, jours: Infinity, reste: Infinity, etat: 1};
    const jours = e.prochainDate ? ecart(jour(), e.prochainDate) : Infinity;
    const reste = e.prochainKm != null ? e.prochainKm - (kmDe(e.vehiculeId)?.km ?? 0) : Infinity;
    return {e, jours, reste, etat: jours < 0 || reste <= 0 ? 0 : jours <= (e.type === CT ? 60 : 30) || reste <= 1500 ? 1 : 2};
  }).sort((a, b) => a.etat - b.etat || a.jours - b.jours || a.reste - b.reste);
};

/* ---------- Jauges : usure estimée depuis le dernier remplacement ---------- */
export const ELEMENTS = {huile: 'Vidange', pneus: 'Pneus', freins: 'Freins', liqFrein: 'Liquide de frein', filtreAir: 'Filtre à air', habitacle: 'Filtre d’habitacle', filtreGazole: 'Filtre à gazole', batterie: 'Batterie 12 V', distrib: 'Distribution'};
/* toujours affichés, même sans date connue ; les autres pièces attendent d'être notées */
export const PRINCIPAUX = ['huile', 'pneus', 'freins', 'ct'];
/* valeurs courantes, réglables par véhicule ; 0 : ce critère ne compte pas */
const USUELS = {
  auto: {huile: {km: 15000, mois: 12}, pneus: {km: 40000, mois: 72}, freins: {km: 40000, mois: 0}, liqFrein: {km: 0, mois: 24}, filtreAir: {km: 30000, mois: 24}, habitacle: {km: 15000, mois: 12}, filtreGazole: {km: 60000, mois: 48}, batterie: {km: 0, mois: 60}, distrib: {km: 120000, mois: 72}},
  moto: {huile: {km: 10000, mois: 12}, pneus: {km: 12000, mois: 60}, freins: {km: 20000, mois: 0}, liqFrein: {km: 0, mois: 24}, filtreAir: {km: 20000, mois: 24}, batterie: {km: 0, mois: 48}}
};
export const elementsDe = v => Object.keys(USUELS[v.forme === 'moto' ? 'moto' : 'auto']).filter(k => !(v.energie === 'Électrique' && ['huile', 'filtreAir', 'distrib'].includes(k)) && (k !== 'filtreGazole' || v.energie === 'Diesel'));
export const intervalle = (v, k) => ({...USUELS[v.forme === 'moto' ? 'moto' : 'auto'][k], ...v.reglages?.[k]});
export const devine = (type, texte) => {
  /* une pièce voisine ne compte pas : « Capteur de pression des pneus » n'est pas un pneu */
  const t = plat(texte).replace(/capteurs? de pression( des)? pneus?/g, ''), l = [];
  /* vidanger la boîte ou le liquide de frein ne change pas l'huile du moteur ; 75W80 est une huile de boîte */
  const m = t.replace(/\b(vidange|huile)s?( (de|du|des|la|le|circuit))*( l['’]| )(boites?|liquide|pont|fourche|differentiel|refroidissement|direction|freins?|transmission|embrayage)\b/g, '');
  if (type === REVISION || /vidange|filtres? a huile|huile moteur|\b(0|5|10|15|20|25)w-?\d\d\b/.test(m)) l.push('huile');
  if (/\bpneus?\b/.test(t) && (!/pression|crev|permut|equilibr|gonfl/.test(t) || /\b(chang|rempla|neuf|mont(age|e)|pose|achat)/.test(t.replace(/\b(chang|rempla)\w*( (de|du|des|la|le|les))* (valves?|roues?)/g, '')))) l.push('pneus');
  if (/plaquettes?|disques? de frein|\bfreins?\b/.test(t.replace(/temoins? d.usure des plaquettes?|(etriers?|flexibles?|cables?|leviers?|pedale|capteurs?|temoins?) de freins?( a main)?/g, '').replace(/(liquide|controle|purge|vidange|nettoyage)( (des?|du|la|liquide|circuit))* freins?/g, ''))) l.push('freins');
  if (/(liquide|purge)( (des?|du|circuit|liquide))* freins?/.test(t) && !/(niveau|controle)( (des?|du))* (liquide|purge)/.test(t)) l.push('liqFrein');
  if (/filtre/.test(t)) { if (/\ba air\b/.test(t)) l.push('filtreAir'); if (/habitacle|pollen/.test(t)) l.push('habitacle'); if (/\b(a|au) (gazole|gasoil|carburant)\b/.test(t)) l.push('filtreGazole'); }
  if (/\bbatterie\b/.test(t) && !/(recharge|charge|test|controle)( (de|la|du))* batterie|traction/.test(t)) l.push('batterie');
  if (/\bdistribution\b/.test(t) && !/controle( (de|la|du|courroie))* distribution/.test(t)) l.push('distrib');
  return l;
};
/* « suivi » : la personne a vu toutes les pièces au moment de cocher. Avant, il n'y avait que les trois premières. */
export const faits = e => {
  if (e.fait && (e.suivi || e.type === CT)) return e.fait;
  const l = devine(e.type, [e.titre, ...(e.pieces || []).map(p => p.nom)].join(' '));
  return e.fait ? [...e.fait, ...l.filter(k => !PRINCIPAUX.includes(k))] : l;
};
const etatDe = r => r <= 0 ? 0 : r <= .2 ? 1 : 2;
export const jauges = v => {
  const l = recents(D.entretiens.filter(e => e.vehiculeId === v.id)), km = kmDe(v.id)?.km, circ = v.dateCirc || v.dateFab;
  const r = elementsDe(v).filter(k => { const i = intervalle(v, k); return i.km || i.mois; }).map(k => {
    const i = intervalle(v, k), e = l.find(e => faits(e).includes(k)), base = e || (circ ? {date: circ, km: 0} : null);
    const parts = [];
    const pose = base?.km ?? (base?.date && i.km ? kmVers(v.id, base.date) : null);
    if (i.km && pose != null && km != null) parts.push({reste: 1 - (km - pose) / i.km, km: pose + i.km - km});
    if (base?.date && i.mois) { const fin = ajoute(base.date, {mois: i.mois}); parts.push({reste: ecart(jour(), fin) / Math.max(1, ecart(base.date, fin)), jours: ecart(jour(), fin)}); }
    const p = parts.sort((a, b) => a.reste - b.reste)[0];
    /* sans remplacement noté, seul un véhicule encore assez neuf a une jauge */
    if (!p || (!e && (p.reste <= 0 || km == null && i.km))) return {k, nom: ELEMENTS[k], inconnu: true, sansKm: !!e};
    return {k, nom: ELEMENTS[k], ...p, reste: Math.max(0, Math.min(1, p.reste)), etat: etatDe(p.reste)};
  });
  const c = controle(v);
  if (!c.sans) { const j = c.date && ecart(jour(), c.date); r.push(c.date ? {k: 'ct', nom: c.cv ? 'Contre-visite' : CT, reste: Math.max(0, Math.min(1, j / c.duree)), jours: j, etat: j < 0 ? 0 : j <= 60 ? 1 : 2} : {k: 'ct', nom: CT, inconnu: true}); }
  return r;
};

/* ---------- Dépenses et consommation ---------- */
export const plein = r => r.qte != null;
export const frais = ids => [
  ...D.entretiens.map(e => ({date: e.date, v: e.vehiculeId, cat: 'entretien', type: e.type, s: cout(e)})),
  ...D.releves.filter(plein).map(r => ({date: r.date, v: r.vehiculeId, cat: 'energie', type: r.unite === 'kWh' ? 'Recharges' : 'Carburant', s: r.prix || 0})),
  ...D.planifies.filter(p => p.ech && p.fait).map(p => ({date: p.date, v: p.vehiculeId, cat: 'ech', type: p.type, s: p.montant || 0}))
].filter(f => f.s && (!ids || ids.includes(f.v)));
/* d'un plein complet au suivant, pleins partiels compris */
export const conso = id => ['L', 'kWh'].map(u => {
  const l = D.releves.filter(r => r.vehiculeId === id && plein(r) && (r.unite || 'L') === u && r.km != null).sort((a, b) => a.km - b.km || a.date.localeCompare(b.date));
  let depuis = null, q = 0; const t = [];
  for (const r of l) { if (depuis != null) q += r.qte; if (r.complet === false) continue; if (depuis != null && r.km > depuis) t.push({date: r.date, km: r.km - depuis, q, c: q / (r.km - depuis) * 100}); if (depuis == null || r.km > depuis) { depuis = r.km; q = 0; } }
  const km = t.reduce((s, x) => s + x.km, 0);
  return {u, n: l.length, trajets: t, moyenne: km ? t.reduce((s, x) => s + x.q, 0) / km * 100 : null, derniere: t.at(-1)?.c ?? null};
}).filter(x => x.n);
/* coût d'un trajet. litres et prix d'abord saisis, sinon la moyenne et le dernier prix payé ; un hybride rechargeable ajoute ses recharges */
export const dernierPrix = (id, u) => { const r = recents(D.releves.filter(r => r.vehiculeId === id && plein(r) && (r.unite || 'L') === u && r.prix && r.qte))[0]; return r ? r.prix / r.qte : null; };
export const trajet = (v, {km, retour, c, prix, peage, n}) => {
  const u = v.energie === 'Électrique' ? 'kWh' : 'L', d = km * (retour ? 2 : 1), q = d * c / 100, l = [{u, q, s: q * prix}];
  const a = conso(v.id).find(x => x.u !== u && x.moyenne), pa = a && dernierPrix(v.id, a.u);
  if (a && pa) l.push({u: a.u, q: d * a.moyenne / 100, s: d * a.moyenne / 100 * pa});
  const total = l.reduce((s, x) => s + x.s, 0) + (peage || 0) * (retour ? 2 : 1);
  return {km: d, energies: l, peage: (peage || 0) * (retour ? 2 : 1), total, chacun: n > 1 ? total / n : null};
};
export const coutKm = id => {
  const l = relevesDe(id), a = l.at(-1), b = l[0]; if (!a?.date || b.km - a.km < 500) return null;
  return frais([id]).filter(f => f.date > a.date && f.date <= b.date).reduce((s, f) => s + f.s, 0) / (b.km - a.km) || null;
};

/* ---------- Échéances qui se renouvellent seules ----------
   Rend les fiches à écrire. L'identifiant de la suivante dépend de sa date : deux appareils ne la créent pas en double. */
export const suivante = p => {
  if (!p.mois) return null;
  const rang = (p.rang || 0) + 1, debut = p.debut || p.date, date = ajoute(debut, {mois: p.mois * rang});
  if (p.fin && date > p.fin) return null;
  const {id, ...d} = p, alerte = p.avant === '' || p.avant == null ? '' : ajoute(date, {jours: -p.avant});
  return {id: id.split('_')[0] + '_' + date.replaceAll('-', ''), d: {...d, date, debut, rang, alerte, quand: alerte ? instant(alerte) : '', fait: false}};
};
export const renouveler = () => {
  const l = [];
  for (let p of D.planifies.filter(p => p.ech && p.tacite && !p.fait && p.date < jour())) for (let i = 0; i < 120 && p && p.date < jour(); i++) {
    const {id, ...d} = p, s = suivante(p); l.push({id, d: {...d, fait: true}}); if (s) l.push(s); p = s && {id: s.id, ...s.d};
  }
  return l;
};
export const instant = (j, heure = '09:00') => { const d = versDate(j), [h, m] = heure.split(':').map(Number); d.setHours(h, m); return d.toISOString(); };

/* ---------- Alertes des rappels ----------
   Le serveur envoie les fiches « planifies » dont l'heure est venue. Chaque rappel (à refaire, contrôle technique) y pose
   des fiches cachées (auto) : 30 et 7 jours avant la date, ou deux semaines avant d'atteindre le kilométrage estimé. */
export const alertesAFaire = () => {
  const voulu = new Map(), ici = new Date().toISOString(), base = e => ({auto: true, vehiculeId: e.vehiculeId, type: e.type, heure: '09:00', notes: '', fait: false});
  const h = pneusHiver(D.vehicules);
  if (h) {
    const alerte = ajoute(h.prochainDate, {jours: -AVANT_HIVER}), a = parId('alertes', 'auto-hiver'), quand = instant(alerte), vehiculeId = h.vs.length > 1 ? '' : h.vehiculeId;
    if (quand > ici || a?.date === h.prochainDate) voulu.set('auto-hiver', a?.date === h.prochainDate && a.vehiculeId === vehiculeId ? null : {...base(h), vehiculeId, titre: h.titre, date: h.prochainDate, alerte, quand});
  }
  for (const {e, reste} of rappels()) {
    if (e.plan || e.hiver) continue;
    if (e.prochainDate) for (const n of e.titre === 'Contre-visite' ? [14, 3] : [30, 7]) {
      const alerte = ajoute(e.prochainDate, {jours: -n}), id = `auto-${e.id}-${n}`, a = parId('alertes', id), quand = instant(alerte);
      if (quand > ici || a?.date === e.prochainDate) voulu.set(id, a?.date === e.prochainDate && a.titre === e.titre ? null : {...base(e), titre: e.titre, date: e.prochainDate, alerte, quand});
    }
    const r = rythme(e.vehiculeId);
    if (e.prochainKm != null && r && reste > 0 && reste / r < 1500) {
      const id = `auto-${e.id}-km`, a = parId('alertes', id), demain = ajoute(jour(), {jours: 1}), vise = ajoute(jour(), {jours: Math.round(reste / r) - 14}), alerte = vise > demain ? vise : demain;
      const garde = a && a.ref === e.prochainKm && (a.quand <= ici || Math.abs(ecart(a.alerte, alerte)) < 7);
      voulu.set(id, garde ? null : {...base(e), titre: `${e.titre} (vers ${e.prochainKm.toLocaleString('fr-FR')} km)`, date: '', ref: e.prochainKm, alerte, quand: instant(alerte)});
    } else if (e.prochainKm != null && parId('alertes', `auto-${e.id}-km`)?.ref === e.prochainKm) voulu.set(`auto-${e.id}-km`, null);
  }
  return {poser: [...voulu].filter(x => x[1]), oter: D.alertes.filter(a => !voulu.has(a.id)).map(a => a.id)};
};
