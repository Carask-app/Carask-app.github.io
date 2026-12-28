/* Péages d'un itinéraire : chaque gare franchie est rapprochée des tarifs officiels (peages.json).
   Rien n'est inventé : un tronçon payant sans tarif connu est chiffré au kilomètre et signalé comme estimation. */
const R = Math.PI / 180;
export const dist = (a, b, c, d) => 111.2 * Math.hypot(a - c, (b - d) * Math.cos(a * R)); // km, assez juste sur quelques kilomètres
/* tracé encodé, précision 6 */
export const decoder = s => {
  const l = []; let i = 0, la = 0, lo = 0;
  const lire = () => { let r = 0, d = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << d; d += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { la += lire(); lo += lire(); l.push([la / 1e6, lo / 1e6]); }
  return l;
};
/* repli : prix moyen au kilomètre, mesuré sur les tarifs entre gares éloignées */
export const AU_KM = [0.115, 0.175, 0.068];
const RAYON = 2, PRES = 0.6;

export const coder = l => {
  let s = '', la = 0, lo = 0;
  const ecrire = n => { n = n < 0 ? ~(n << 1) : n << 1; while (n >= 32) { s += String.fromCharCode((32 | n & 31) + 63); n >>>= 5; } s += String.fromCharCode(n + 63); };
  for (const [a, o] of l) { const x = Math.round(a * 1e6), y = Math.round(o * 1e6); ecrire(x - la); ecrire(y - lo); la = x; lo = y; }
  return s;
};

/* traces : réponses de trace_attributes, dans l'ordre. Rend les barrières franchies et les tronçons payants, avec leur kilomètre */
export const passages = traces => {
  const gares = [], payants = [], pays = {};
  let km = 0;
  for (const t of [].concat(traces)) {
    const sh = decoder(t.shape);
    for (const e of t.edges) {
      const n = e.end_node || {}, ad = t.admins?.[n.admin_index], c = ad ? ad.country_code || '??' : 'FR', de = km; km += e.length;
      if (e.toll) {
        const d = payants.at(-1); (pays[c] ||= {km: 0}).km += e.length;
        if (d && d.c === c && de - d.a < 3) { d.a = km; d.km += e.length; } else payants.push({de, a: km, km: e.length, c});
      }
      if (n.type === 'toll_booth' || n.type === 'toll_gantry') { const [la, lo] = sh[e.end_shape_index], voie = (e.names || []).some(x => /^A ?\d/.test(x)), p = gares.at(-1); if (!p || km - p.km > .4) gares.push({km, la, lo, c, voie}); }
      if (e.road_class === 'motorway' && c !== 'FR') (pays[c] ||= {km: 0}).autoroute = true;
    }
  }
  return {km, gares, payants, pays};
};

/* k : 0 voiture, 1 véhicule haut, 2 moto. ete : tarif d'été du viaduc de Millau */
export const calculer = (D, P, k = 0, ete = false) => {
  D.par ||= D.prix.map(() => new Map());
  if (!D.pret) { D.prix.forEach((l, a) => { for (let i = 0; i < l.length; i += 4) { const p = l.slice(i + 1, i + 4); D.par[a].set(l[i], p); D.par[l[i]].set(a, p); } }); D.pret = true; }
  const lignes = [], G = P.gares.filter(g => g.c === 'FR'), pris = new Set();
  /* 1. portiques qui se facturent ensemble */
  for (const [nom, pts, tout, note, haut, mini] of D.groupes) {
    const l = G.filter(g => !pris.has(g) && pts.some(p => dist(g.la, g.lo, p[0], p[1]) < PRES)); if (!l.length) continue;
    const vus = pts.filter(p => l.some(g => dist(g.la, g.lo, p[0], p[1]) < PRES)), p = ete && haut ? haut[k] : vus.length >= mini || pts.length < 2 ? tout[k] : vus.reduce((s, x) => s + x[2 + k], 0);
    l.forEach(g => pris.add(g)); if (p) lignes.push({nom, p, note, de: l[0].km, a: l.at(-1).km});
  }
  /* 2. barrières à prix fixe : chacune ne compte qu'une fois */
  const fixe = g => { let m = null; for (const f of D.fixes) for (const [la, lo] of f[1]) { const d = dist(g.la, g.lo, la, lo); if (d < PRES && (!m || d < m.d)) m = {f, d}; } return m?.f; };
  const proches = g => D.gares.map((x, i) => [dist(g.la, g.lo, x[1], x[2]), i]).filter(x => x[0] < RAYON).sort((a, b) => a[0] - b[0]);
  const l = G.filter(g => !pris.has(g)).map(g => ({...g, f: fixe(g), c: proches(g)}));
  /* 3. le meilleur enchaînement de tickets : on préfère un tarif de gare à gare, puis un prix fixe, puis rien */
  const n = l.length, best = Array(n + 1).fill(null); best[0] = {cout: 0, s: []};
  const mieux = (j, cout, s) => { if (!best[j] || cout < best[j].cout) best[j] = {cout, s}; };
  for (let i = 0; i < n; i++) {
    const b = best[i]; if (!b) continue;
    mieux(i + 1, b.cout + (l[i].f ? 1 : 100), [...b.s, l[i].f ? {nom: l[i].f[0], p: l[i].f[2][k], note: l[i].f[3], de: l[i].km, a: l[i].km, f: l[i].f} : {inconnu: true, de: l[i].km, a: l[i].km}]);
    for (let j = i + 1; j < Math.min(n, i + 9); j++) {
      let m = null;
      for (const [d1, a] of l[i].c) for (const [d2, c] of l[j].c) {
        const p = D.par[a].get(c); if (!p) continue;
        const v = d1 + d2 + (l[i].voie === !!D.gares[a][3] ? .8 : 0) + (l[j].voie === !!D.gares[c][3] ? .8 : 0);
        if (!m || v < m.v) m = {v, p: p[k], nom: `${D.gares[a][0]} → ${D.gares[c][0]}`};
      }
      /* un prix sans rapport avec la distance trahit une gare mal reconnue */
      const km = l[j].km - l[i].km; if (!m || m.p / 100 > 4 + km * AU_KM[k] * 3) continue;
      const fixes = l.slice(i, j + 1).filter((x, q) => x.f && ((q && q < j - i) || x.f[4])), sautes = l.slice(i + 1, j).filter(x => !x.f).length;
      /* une barrière fixe peut aussi ouvrir un ticket (A150) : son prix s'ajoute */
      mieux(j + 1, b.cout + 2 + m.v / 10 + sautes * .5, [...b.s, ...fixes.map(x => ({nom: x.f[0], p: x.f[2][k], note: x.f[3], de: x.km, a: x.km, f: x.f})), {nom: m.nom, p: m.p, de: l[i].km, a: l[j].km}]);
    }
  }
  const faits = new Set();
  for (const s of best[n].s) { if (s.f) { if (faits.has(s.f)) { lignes.push({...s, p: 0, muet: true}); continue; } faits.add(s.f); } lignes.push(s); }
  /* 4. une gare franchie sans tarif connu : le tronçon payant est chiffré au kilomètre. Sans gare ni portique, il n'y a rien à payer (Nice, Tours, entrée de Paris) */
  for (const s of lignes.filter(s => s.inconnu)) {
    const t = P.payants.find(t => t.c === 'FR' && t.de - 1 <= s.de && t.a + 1 >= s.a); if (!t) continue;
    if (t.vu) { s.muet = true; continue; } t.vu = true;
    const x = lignes.filter(y => !y.inconnu && y.a >= t.de - 1 && y.de <= t.a + 1), de = Math.max(t.de, ...x.filter(y => y.a <= s.de).map(y => y.a)), a = Math.min(t.a, ...x.filter(y => y.de >= s.a).map(y => y.de));
    Object.assign(s, {inconnu: false, estime: true, nom: 'Tronçon au tarif non trouvé', km: a - de, p: Math.max(50, Math.round((a - de) * AU_KM[k] * 10) * 10)});
  }
  const vus = lignes.filter(s => !s.inconnu && !s.muet).sort((a, b) => a.de - b.de);
  const seuls = lignes.filter(s => s.inconnu && !s.muet);
  return {lignes: vus.map(({nom, p, note, estime, km}) => ({nom, p: p / 100, note, estime, km})), total: vus.reduce((s, x) => s + x.p, 0) / 100, estime: vus.filter(x => x.estime).reduce((s, x) => s + x.p, 0) / 100, inconnus: seuls.length, etranger: Object.entries(P.pays).filter(([c, x]) => c !== 'FR' && (x.km > 1 || x.autoroute)).map(([c, x]) => ({c, km: x.km}))};
};
