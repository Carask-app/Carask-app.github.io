/* Carask : écrans et formulaires. Les données et le compte sont dans plateforme.js. */
import * as P from './plateforme.js';

/* ---------- Outils ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => 'abcdefghijklmnopqrstuvwxyz234567'[n % 32]).join('');
const pad = n => String(n).padStart(2, '0');
const jour = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const versDate = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const fdate = s => s ? versDate(s).toLocaleDateString('fr-FR', {day:'numeric', month:'short', year:'numeric'}) : '';
const fnum = n => Number(n).toLocaleString('fr-FR');
const fkm = n => n == null ? '' : fnum(n) + ' km';
const feur = n => Number(n).toLocaleString('fr-FR', {style:'currency', currency:'EUR'});
const lire = s => { const t = String(s ?? '').replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) && n >= 0 ? n : NaN; };
const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let tt; const toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 5000); };

/* ---------- Données ---------- */
const D = {vehicules: [], entretiens: [], garages: [], releves: [], planifies: []};
const {db, factures: assets, infos} = P;
const actif = () => !!P.compte();
const REVISION = 'Révision annuelle';
const TYPES = [REVISION, 'Réparation', 'Contrôle technique', 'Nettoyage véhicule', 'Autre'];
/* les anciens types restent valables pour les entretiens déjà enregistrés */
const typesAvec = l => [...new Set([...TYPES, ...l.filter(Boolean)])];
const FORMES = {citadine:'Citadine', berline:'Berline', break:'Break', suv:'SUV ou 4x4', utilitaire:'Utilitaire ou fourgon', moto:'Moto ou scooter'};
const ENERGIES = ['Essence', 'Diesel', 'Hybride', 'Électrique', 'GPL', 'Éthanol E85', 'Autre'];
const parId = (c, id) => D[c].find(x => x.id === id);
const nomV = v => v ? v.nom || [v.marque, v.modele].filter(Boolean).join(' ') : 'Véhicule supprimé';
const sommePieces = e => (e.pieces || []).reduce((s, p) => s + (p.prix || 0) * (p.qte ?? 1), 0);
const cout = e => e.total ?? (sommePieces(e) + (e.mainOeuvre || 0));
const auteur = e => e.par === 'garage' ? parId('garages', e.garageId)?.nom || 'Garage non précisé' : 'Fait par moi-même';
const recents = l => [...l].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.cree || 0) - (a.cree || 0));
const relevesDe = id => recents([...D.releves, ...D.entretiens].filter(x => x.vehiculeId === id && x.km != null));
const kmDe = id => relevesDe(id)[0];
const aFaire = () => [...D.entretiens, ...D.planifies.filter(p => !p.fait).map(p => ({...p, plan: true, prochainDate: p.date}))];
const rappels = id => aFaire().filter(e => (e.prochainDate || e.prochainKm != null) && !e.rappelFait && (!id || e.vehiculeId === id) && parId('vehicules', e.vehiculeId) && !parId('vehicules', e.vehiculeId).archive).map(e => {
  const jours = e.prochainDate ? Math.round((versDate(e.prochainDate) - versDate(jour())) / 864e5) : Infinity;
  const reste = e.prochainKm != null ? e.prochainKm - (kmDe(e.vehiculeId)?.km ?? 0) : Infinity;
  const etat = jours < 0 || reste <= 0 ? 0 : jours <= 30 || reste <= 1500 ? 1 : 2;
  return {e, jours, reste, etat};
}).sort((a, b) => a.etat - b.etat || a.jours - b.jours || a.reste - b.reste);

/* ---------- Dessin des véhicules ---------- */
/* carrosserie, vitrage, roue avant, roue arrière, rayon, montants, feu avant (y), feu arrière (x, y) */
const SIL = {
  citadine: ['M30 126C23 112 25 97 34 89 52 77 86 73 114 69 138 47 164 34 200 32H252C292 32 318 46 335 69 352 74 364 84 367 98 370 110 369 119 364 126Z', 'M130 69C150 51 170 42 200 41H252C278 41 298 51 313 68Z', 97, 302, 28, [218], 92, 366, 92],
  berline: ['M16 126C10 113 13 99 22 93 46 81 86 77 120 73 148 52 174 40 210 40 254 40 284 53 310 71 342 73 372 77 382 87 389 99 389 114 382 126Z', 'M136 73C158 56 180 49 210 48 246 48 270 57 291 71Z', 88, 315, 28, [215], 96, 385, 94],
  break: ['M16 126C10 113 13 99 22 93 46 81 86 77 120 73 146 51 170 38 206 38H316C341 38 353 53 364 75 381 83 388 98 382 126Z', 'M136 73C156 54 178 46 206 46H311C330 46 338 57 346 71Z', 88, 315, 28, [214, 286], 96, 379, 90],
  suv: ['M22 124C15 105 18 83 30 77 54 67 86 65 114 61 134 37 156 24 192 22H310C339 22 353 40 363 65 380 75 384 93 376 124Z', 'M130 60C147 41 164 32 192 31H305C326 31 336 44 342 59Z', 93, 308, 32, [208, 284], 82, 375, 82],
  utilitaire: ['M20 126C14 106 18 85 34 79 52 73 66 71 78 67 96 38 112 18 148 16H354C373 16 381 26 381 43V115C381 122 377 126 370 126Z', 'M94 67C108 44 123 28 148 27H172V67Z', 90, 313, 28, [], 88, 380, 80]
};
let nDessin = 0;
const roue = (x, r) => `<circle cx="${x}" cy="${151 - r}" r="${r}" fill="#0a0b0d"/><g class="r"><circle cx="${x}" cy="${151 - r}" r="${r * .7}" fill="#2a2d32" stroke="#d5d9df" stroke-width="2"/>${[0, 72, 144, 216, 288].map(a => `<path d="M${x - 2.6} ${151 - r}L${x - 1.2} ${151 - r * 1.66}h2.4L${x + 2.6} ${151 - r}z" fill="#d5d9df" transform="rotate(${a} ${x} ${151 - r})"/>`).join('')}<circle cx="${x}" cy="${151 - r}" r="${r * .15}" fill="#f1f3f5"/></g>`;
const teinte = v => /^#[0-9a-f]{6}$/i.test(v.couleur) ? v.couleur : '#d8dade';
const auto = v => {
  const c = teinte(v), k = 'd' + ++nDessin, mix = (avec, p) => `style="stop-color:color-mix(in oklab,${c},${avec} ${p}%)"`;
  const defs = `<defs><linearGradient id="${k}a" x2="0" y2="1"><stop ${mix('#fff', 42)}/><stop offset=".45" ${mix('#fff', 6)}/><stop offset=".62" ${mix('#000', 14)}/><stop offset="1" ${mix('#000', 62)}/></linearGradient><linearGradient id="${k}b" x2="1" y2="1"><stop stop-color="#59636f"/><stop offset=".5" stop-color="#1b1f25"/><stop offset="1" stop-color="#0d0f12"/></linearGradient><radialGradient id="${k}s"><stop stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><ellipse cx="200" cy="151" rx="196" ry="11" fill="url(#${k}s)"/>`;
  if (v.forme === 'moto') return `<svg viewBox="0 0 400 168" aria-hidden="true">${defs}${roue(104, 35)}${roue(298, 35)}<path d="M104 116 142 44M128 38l30-7" stroke="#aeb4bd" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M298 116 226 106" stroke="#7b818b" stroke-width="9" stroke-linecap="round"/><path d="M160 80h72l10 42q-36 14-70 0z" fill="#33373d"/><path d="M168 122q34 14 74 2l72-10" stroke="#aeb4bd" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M142 58C158 40 188 34 212 48L236 64 294 54C314 50 326 44 332 38 334 54 318 72 294 76L232 84C190 88 152 80 142 58Z" fill="url(#${k}a)" stroke="#ffffff73"/><path d="M216 50 288 44C304 42 314 38 322 34 318 48 306 54 294 55L238 64Z" fill="#14161a"/><ellipse cx="137" cy="52" rx="10" ry="12" fill="#f4f8ff"/><path d="M331 42l1 9" stroke="#ff4b3a" stroke-width="4" stroke-linecap="round"/></svg>`;
  const [corps, vitres, a, b, r, montants, ya, xb, yb] = SIL[v.forme] || SIL.citadine, cy = 151 - r;
  return `<svg viewBox="0 0 400 168" aria-hidden="true">${defs}<clipPath id="${k}c"><path d="${corps}"/></clipPath><clipPath id="${k}v"><path d="${vitres}"/></clipPath><path d="${corps}" fill="url(#${k}a)"/><g clip-path="url(#${k}c)"><path d="M0 ${ya + 10}Q200 ${ya - 14} 400 ${ya + 4}" stroke="#ffffff8c" stroke-width="1.6" fill="none"/><path d="M60 119H340V130H60z" fill="#0a0b0d" opacity=".75"/><path d="M14 ${ya}l34-7" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M${xb + 6} ${yb}h-24" stroke="#ff4b3a" stroke-width="5" stroke-linecap="round"/><circle cx="${a}" cy="${cy}" r="${r + 5}" fill="#050607"/><circle cx="${b}" cy="${cy}" r="${r + 5}" fill="#050607"/></g><path d="${vitres}" fill="url(#${k}b)"/><g clip-path="url(#${k}v)"><path d="M190 0h34l-60 90h-34zM240 0h12l-60 90h-12z" fill="#fff" opacity=".13"/>${montants.map(x => `<path d="M${x} 0V90" stroke="#0a0b0d" stroke-width="6"/>`).join('')}</g>${(montants.length ? montants : [180]).map(x => `<path d="M${x} ${ya - 16}V117M${x + 10} ${ya}h15" stroke="#0000006b" stroke-width="1.8" stroke-linecap="round"/>`).join('')}<path d="${corps}" fill="none" stroke="#ffffff66" stroke-width="1.2"/>${roue(a, r)}${roue(b, r)}</svg>`;
};
const plaque = v => v.immat ? `<span class="plaque"><span>${esc(v.immat)}</span></span>` : '';
const age = v => { if (!v.dateFab) return ''; const m = (Date.now() - versDate(v.dateFab)) / 2629746e3; return m < 0 ? '' : m < 24 ? pl(Math.floor(m), 'mois').replace('moiss', 'mois') : pl(Math.floor(m / 12), 'an'); };
let entree = true;
const scene = (v, boutons) => {
  const k = kmDe(v.id), r = rappels(v.id)[0], a = jour().slice(0, 4), dep = D.entretiens.filter(e => e.vehiculeId === v.id && (e.date || '').startsWith(a)).reduce((s, e) => s + cout(e), 0);
  const quand = r && [r.e.prochainDate && fdate(r.e.prochainDate), r.e.prochainKm != null && fkm(r.e.prochainKm)].filter(Boolean).join(' ou ');
  const cl = entree ? ' entre' : ''; entree = false;
  return `<section class="scene"><div class="wrap"><div class="fond"><div class="haut"><div><h1>${esc(nomV(v))}</h1>${plaque(v)}</div><div class="actions">${boutons}</div></div><div class="voiture${cl}">${auto(v)}</div></div>
  <div class="mesures"><div><span>Kilométrage${k ? ', le ' + fdate(k.date) : ''}</span><strong class="km">${k ? fkm(k.km) : 'À relever'}</strong></div><div><span>${r ? (r.etat ? 'Prochain entretien' : '<span class="bad" style="font-size:inherit">Entretien en retard</span>') : 'Prochain entretien'}</span><strong class="txt">${r ? esc(r.e.titre) + `<br><span>${quand}</span>` : 'Rien de prévu'}</strong></div><div><span>Dépensé en ${a}</span><strong>${feur(dep)}</strong></div><div><span>Fabriqué${v.dateFab ? ' le ' + fdate(v.dateFab) : ''}</span><strong${age(v) ? '' : ' class="txt"'}>${age(v) || 'Non précisé'}</strong></div></div></div></section>`;
};

/* ---------- Morceaux de page ---------- */
const ouverts = new Set();
const ligne = (e, avecV) => {
  const v = parId('vehicules', e.vehiculeId), c = cout(e), nf = (e.factures || []).length;
  const sous = [avecV && nomV(v), e.type, fkm(e.km), auteur(e), nf && pl(nf, 'facture')].filter(Boolean).map(esc).join(' · ');
  const pieces = (e.pieces || []).length ? `<table><thead><tr><th>Pièce</th><th>Référence</th><th class="n">Qté</th><th class="n">Prix unit.</th></tr></thead><tbody>${e.pieces.map(p => `<tr><td>${esc(p.nom)}</td><td>${esc(p.ref)}</td><td class="n">${fnum(p.qte ?? 1)}</td><td class="n">${p.prix != null ? feur(p.prix) : ''}</td></tr>`).join('')}</tbody></table>` : '';
  const proch = [e.prochainDate && 'le ' + fdate(e.prochainDate), e.prochainKm != null && 'à ' + fkm(e.prochainKm)].filter(Boolean).join(' ou ');
  return `<details class="ligne" data-id="${esc(e.id)}" ${ouverts.has(e.id) ? 'open' : ''}><summary><time>${fdate(e.date)}</time><b>${esc(e.titre)}</b><span class="prix">${c ? feur(c) : ''}</span><span class="sous" style="grid-column:-3/-1">${sous}</span></summary>
  <div class="plus">${e.notes ? `<p class="note">${esc(e.notes)}</p>` : ''}${pieces}${e.mainOeuvre ? `<p>Main-d'œuvre : ${feur(e.mainOeuvre)}</p>` : ''}${proch ? `<p>À refaire ${proch}${e.rappelFait ? ' (rappel clos)' : ''}</p>` : ''}
  ${nf ? `<div class="docs">${e.factures.map(lienFacture).join('')}</div>` : ''}<div class="actions"><button class="btn" data-do="entretien" data-id="${esc(e.id)}">Modifier</button></div></div></details>`;
};
const lienFacture = f => `<button type="button" class="lien" data-do="facture" data-id="${esc(f.id)}">${esc(f.nom)}</button>`;
const lignes = (l, avecV, vide) => l.length ? `<div>${l.map(e => ligne(e, avecV)).join('')}</div>` : `<p class="vide">${vide}</p>`;
const quandAlerte = p => `${fdate(p.alerte)} à ${(p.heure || '09:00').replace(':', ' h ')}`;
const blocRappels = (l, avecV) => l.map(({e, jours, reste, etat}) => {
  const q = [e.prochainDate && (jours < 0 ? `prévu le ${fdate(e.prochainDate)}` : `${e.plan ? '' : 'avant '}le ${fdate(e.prochainDate)}`), e.prochainKm != null && (reste <= 0 ? `dépassé de ${fkm(-reste)}` : `dans ${fkm(reste)}`)].filter(Boolean).join(', ou ');
  return `<div class="rappel"><h3>${esc(e.titre)}</h3><p>${avecV ? esc(nomV(parId('vehicules', e.vehiculeId))) + ' · ' : ''}<span class="${etat ? '' : 'bad'}">${etat === 0 ? 'En retard, ' : etat === 1 ? 'Bientôt, ' : ''}${q}</span></p>${e.plan && e.alerte ? `<p class="dim">Alerte le ${esc(quandAlerte(e))}</p>` : ''}${e.plan && e.notes ? `<p class="note dim">${esc(e.notes)}</p>` : ''}<div class="actions">${e.plan ? `<button class="lien" data-do="planfait" data-id="${esc(e.id)}">C’est fait</button><button class="lien" data-do="plan" data-id="${esc(e.id)}">Modifier</button>` : `<button class="lien" data-do="refait" data-id="${esc(e.id)}">Enregistrer</button><button class="lien" data-do="clore" data-id="${esc(e.id)}">Ne plus rappeler</button>`}</div></div>`;
}).join('') || '<p class="vide">Rien de prévu. Planifiez un entretien à venir pour le voir ici.</p>';

/* ---------- Pages ---------- */
const F = {choisi: '', q: '', v: '', type: '', par: '', qp: '', vp: ''};
const optsV = sel => D.vehicules.map(v => `<option value="${esc(v.id)}" ${v.id === sel ? 'selected' : ''}>${esc(nomV(v))}</option>`).join('');
const trouve = (q, ...champs) => { const t = plat(champs.join(' ')); return plat(q).split(/\s+/).every(m => t.includes(m)); };
const filtres = () => recents(D.entretiens).filter(e => (!F.v || e.vehiculeId === F.v) && (!F.type || e.type === F.type) && (!F.par || (F.par === 'moi' ? e.par !== 'garage' : F.par === 'garage' ? e.par === 'garage' : e.garageId === F.par)) && trouve(F.q, e.titre, e.notes, auteur(e), nomV(parId('vehicules', e.vehiculeId)), ...(e.pieces || []).flatMap(p => [p.nom, p.ref])));
const listes = {
  entretiens: () => { const l = filtres(); return `<div class="titre"><p><b>${pl(l.length, 'intervention')}</b>, ${feur(l.reduce((s, e) => s + cout(e), 0))} au total</p>${l.length ? '<button class="lien" data-do="csv">Exporter en CSV</button>' : ''}</div>` + lignes(l, true, D.entretiens.length ? 'Aucun entretien ne correspond à ces filtres.' : 'Aucun entretien enregistré pour l’instant.'); },
  pieces: () => {
    const l = recents(D.entretiens).filter(e => !F.vp || e.vehiculeId === F.vp).flatMap(e => (e.pieces || []).map(p => ({p, e}))).filter(({p, e}) => trouve(F.qp, p.nom, p.ref, e.titre));
    return l.length ? `<p style="margin-bottom:10px"><b>${pl(l.length, 'pièce')}</b></p>` + l.map(({p, e}) => `<div class="ligne"><div class="rappel" style="border:0"><h3>${esc(p.nom)}${(p.qte ?? 1) !== 1 ? ' × ' + fnum(p.qte) : ''}</h3><p>${[p.ref && 'Réf. ' + esc(p.ref), p.prix != null && feur(p.prix)].filter(Boolean).join(' · ')}</p><p class="dim">${esc(nomV(parId('vehicules', e.vehiculeId)))} · ${fdate(e.date)}${e.km != null ? ' · ' + fkm(e.km) : ''} · <a href="#v-${esc(e.vehiculeId)}" data-ouvre="${esc(e.id)}">${esc(e.titre)}</a></p></div></div>`).join('') : `<p class="vide">${F.qp || F.vp ? 'Aucune pièce ne correspond.' : 'Les pièces saisies dans vos entretiens seront listées ici, avec leur référence, leur prix et le véhicule concerné.'}</p>`;
  }
};
const choisi = () => { const l = D.vehicules.filter(v => !v.archive); return l.find(v => v.id === F.choisi) || l[0]; };
const pages = {
  vehicules: () => {
    const act = D.vehicules.filter(v => !v.archive), arch = D.vehicules.filter(v => v.archive), der = recents(D.entretiens).slice(0, 8);
    const v = choisi();
    const flotte = act.map(x => `<button data-do="choisir" data-id="${esc(x.id)}" aria-pressed="${x === v}">${auto(x)}<b>${esc(nomV(x))}</b><span class="dim">${fkm(kmDe(x.id)?.km) || 'Km à relever'}</span>${rappels(x.id)[0]?.etat === 0 ? '<span class="bad">Entretien en retard</span>' : ''}</button>`).join('');
    return (v ? scene(v, `<a class="btn" href="#v-${esc(v.id)}">Ouvrir le carnet</a>`) + `<div class="wrap"><div class="flotte" id="flotte">${flotte}<button class="plus1" data-do="vehicule">Ajouter un véhicule</button></div></div>`
      : `<section class="scene"><div class="wrap"><div class="fond"><div class="haut"><div><h1>Votre garage est prêt</h1><p>Ajoutez un premier véhicule : marque, plaque, date de fabrication, kilométrage.</p></div><div class="actions"><button class="btn main" data-do="vehicule">Ajouter un véhicule</button></div></div><div class="voiture">${auto({forme: 'break', couleur: '#aab3be'})}</div></div></div></section>`) + `
    <div class="wrap corps">${act.length || D.entretiens.length ? `<div class="cols"><section class="pan"><div class="titre"><h2>Derniers entretiens</h2>${D.entretiens.length > 8 ? '<a href="#entretiens">Tout voir</a>' : ''}</div>${lignes(der, true, 'Aucun entretien enregistré. Utilisez « Ajouter un entretien » pour noter le premier.')}</section><section class="pan"><h2>À prévoir</h2>${blocRappels(rappels(), true)}<button class="lien" data-do="plan">Planifier un entretien</button></section></div>` : ''}
    ${arch.length ? `<section class="pan"><h2>Anciens véhicules</h2>${arch.map(v => `<p class="rappel"><a href="#v-${esc(v.id)}">${esc(nomV(v))}</a> ${esc(v.immat)}</p>`).join('')}</section>` : ''}</div>`;
  },
  vehicule: id => {
    const v = parId('vehicules', id);
    if (!v) return '<div class="wrap corps"><p>Ce véhicule n’existe plus. <a href="#vehicules">Revenir aux véhicules</a></p></div>';
    const l = recents(D.entretiens.filter(e => e.vehiculeId === id)), k = kmDe(id), an = {};
    l.forEach(e => { const a = (e.date || '').slice(0, 4); an[a] = (an[a] || 0) + cout(e); });
    const max = Math.max(1, ...Object.values(an)), tot = l.reduce((s, e) => s + cout(e), 0);
    const infos = [['Marque et modèle', [v.marque, v.modele].filter(Boolean).join(' ')], ['Date de fabrication', fdate(v.dateFab)], ['Date d’achat', fdate(v.dateAchat)], ['Énergie', v.energie], ['Conducteur habituel', v.conducteur], ['N° de série (VIN)', v.vin]].filter(x => x[1]);
    const rel = D.releves.filter(r => r.vehiculeId === id);
    return scene(v, `<button class="btn" data-do="releve" data-v="${esc(id)}">Relever le kilométrage</button><button class="btn" data-do="vehicule" data-id="${esc(id)}">Modifier la fiche</button>`) + `
    <div class="wrap corps"><div class="cols"><section class="pan"><div class="titre"><h2>Carnet d’entretien</h2><button class="lien" data-do="entretien" data-v="${esc(id)}">Ajouter un entretien</button></div>${lignes(l, false, 'Rien dans le carnet pour l’instant.')}</section>
    <div class="pile"><section class="pan"><h2>À prévoir</h2>${blocRappels(rappels(id))}<button class="lien" data-do="plan" data-v="${esc(id)}">Planifier un entretien</button></section>
    ${infos.length || v.notes ? `<section class="pan"><h2>Fiche</h2><dl>${infos.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${v.notes ? `<p class="note" style="margin-top:12px">${esc(v.notes)}</p>` : ''}</section>` : ''}
    ${tot ? `<section class="pan"><h2>Dépenses</h2><p style="margin:6px 0 10px">${feur(tot)} depuis le début du carnet</p>${Object.entries(an).filter(x => x[1]).sort((a, b) => b[0].localeCompare(a[0])).map(([a, s]) => `<div class="annee"><span>${esc(a)}</span><i style="width:${s / max * 100}%"></i><span class="n">${feur(s)}</span></div>`).join('')}</section>` : ''}
    ${rel.length ? `<section class="pan"><h2>Relevés de kilométrage</h2>${recents(rel).map(r => `<div class="titre" style="margin:0;border-bottom:1px solid var(--line)"><span>${fdate(r.date)} · ${fkm(r.km)}</span><button class="lien" data-do="releve" data-id="${esc(r.id)}">Modifier</button></div>`).join('')}</section>` : ''}</div></div></div>`;
  },
  entretiens: () => `<div class="wrap corps" style="gap:18px"><h1>Entretiens</h1><div class="pan"><div class="outils"><input id="f-q" type="search" data-f="q" placeholder="Rechercher" aria-label="Rechercher" value="${esc(F.q)}"><select id="f-v" data-f="v" aria-label="Véhicule"><option value="">Tous les véhicules</option>${optsV(F.v)}</select><select id="f-type" data-f="type" aria-label="Type"><option value="">Tous les types</option>${typesAvec(D.entretiens.map(e => e.type)).map(t => `<option ${t === F.type ? 'selected' : ''}>${t}</option>`).join('')}</select><select id="f-par" data-f="par" aria-label="Fait par"><option value="">Garage ou moi-même</option><option value="moi" ${F.par === 'moi' ? 'selected' : ''}>Fait par moi-même</option><option value="garage" ${F.par === 'garage' ? 'selected' : ''}>Tous les garages</option>${D.garages.map(g => `<option value="${esc(g.id)}" ${F.par === g.id ? 'selected' : ''}>${esc(g.nom)}</option>`).join('')}</select></div><div id="liste">${listes.entretiens()}</div></div></div>`,
  planning: () => {
    const l = rappels(), g = [['En retard', l.filter(x => x.etat === 0)], ['Bientôt', l.filter(x => x.etat === 1)], ['Plus tard', l.filter(x => x.etat === 2)]].filter(x => x[1].length);
    return `<div class="wrap corps" style="gap:18px"><div class="titre"><h1>Planning</h1><button class="btn" data-do="plan">Planifier un entretien</button></div>${g.map(([t, x]) => `<section class="pan"><h2>${t}</h2>${blocRappels(x, true)}</section>`).join('') || `<div class="pan">${blocRappels([])}</div>`}</div>`;
  },
  pieces: () => `<div class="wrap corps" style="gap:18px"><h1>Pièces</h1><div class="pan"><div class="outils"><input id="f-qp" type="search" data-f="qp" placeholder="Nom ou référence" aria-label="Rechercher une pièce" value="${esc(F.qp)}"><select id="f-vp" data-f="vp" aria-label="Véhicule"><option value="">Tous les véhicules</option>${optsV(F.vp)}</select></div><div id="liste">${listes.pieces()}</div></div></div>`,
  compte: () => {
    const c = P.compte(), msg = infos.message ? `<p class="avis" role="status">${esc(infos.message)}</p>` : '';
    const sauvegarde = `<section class="pan"><h2>Sauvegarde</h2><p class="dim">Un seul fichier avec vos fiches et vos factures.</p><div class="actions"><button class="btn" data-do="exporter">Télécharger une sauvegarde</button><label class="btn">Importer une sauvegarde<input type="file" id="c-import" accept="application/json,.json"></label></div><p id="c-etat" role="status"></p></section>`;
    if (!P.enLigne) return `<div class="wrap corps etroit"><h1>Mon compte</h1><section class="pan"><h2>Sur cet appareil</h2><p>Les comptes ne sont pas encore ouverts. Vos fiches restent sur cet appareil.</p></section>${sauvegarde}</div>`;
    if (P.recuperation()) return `<div class="wrap corps etroit"><h1>Nouveau mot de passe</h1><form class="pan pile" id="f-mdp"><label class="c">Mot de passe, 8 caractères au moins<input id="c-mdp" type="password" autocomplete="new-password" minlength="8"></label><p class="err" id="c-err" role="alert"></p><button class="btn main">Changer le mot de passe</button></form></div>`;
    if (!c) return `<div class="wrap corps etroit"><h1>Mon compte</h1>${msg}<form class="pan pile" id="f-compte"><p>Avec un compte, vos véhicules et vos factures vous suivent sur tous vos appareils.</p>${infos.google ? '<button type="button" class="btn" data-do="google">Continuer avec Google</button>' : ''}<label class="c">Adresse e-mail<input id="c-mail" type="email" autocomplete="email"></label><label class="c">Mot de passe, 8 caractères au moins<input id="c-mdp" type="password" autocomplete="current-password"></label><p class="err" id="c-err" role="alert"></p><div class="actions"><button class="btn main" value="connexion">Se connecter</button><button class="btn" value="inscription">Créer un compte</button></div><button type="button" class="lien" data-do="oubli">Mot de passe oublié</button></form>${sauvegarde}</div>`;
    const n = P.aEnvoyer(), sync = {encours: 'Synchronisation en cours…', ok: n ? '' : 'Tout est synchronisé.', 'hors-ligne': 'Hors connexion.', erreur: 'La synchronisation n’a pas abouti. Nouvel essai automatique.'}[infos.sync] || '';
    const notif = {actif: '<p>Les alertes du planning arrivent sur cet appareil.</p><div class="actions"><button class="btn" data-do="essai">Envoyer un test</button><button class="btn" data-do="notifoff">Désactiver ici</button></div>', refuse: '<p>Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur.</p>', impossible: '<p>Ce navigateur ne reçoit pas de notifications. Sur iPhone, ajoutez d’abord l’appli à l’écran d’accueil et ouvrez-la depuis son icône.</p>'}[infos.notif] || '<p>À activer une fois sur chaque appareil qui doit recevoir les alertes du planning.</p><div class="actions"><button class="btn main" data-do="notif">Activer les notifications</button></div>';
    return `<div class="wrap corps etroit"><h1>Mon compte</h1>${msg}<section class="pan"><h2>${esc(c.mail)}</h2><p class="dim">${sync}${n ? ` ${pl(n, 'modification')} à envoyer.` : ''}</p><div class="actions"><button class="btn" data-do="synchro">Synchroniser</button><button class="btn" data-do="sortir">Se déconnecter</button></div></section><section class="pan"><h2>Notifications</h2>${notif}</section>${sauvegarde}<section class="pan"><h2>Supprimer le compte</h2><p class="dim">Efface définitivement vos fiches et vos factures, sur tous vos appareils.</p><button class="btn bad" data-do="supprcompte">Supprimer mon compte</button></section><p class="err" id="c-err" role="alert"></p></div>`;
  },
  garages: () => `<div class="wrap corps" style="gap:18px"><div class="titre"><h1>Garages</h1><button class="btn" data-do="garage">Ajouter un garage</button></div><div class="pan">${[...D.garages].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(g => { const l = D.entretiens.filter(e => e.par === 'garage' && e.garageId === g.id); return `<div class="rappel"><h3>${esc(g.nom)}</h3><p>${[g.tel, g.adresse].filter(Boolean).map(esc).join(' · ')}</p>${g.notes ? `<p class="note">${esc(g.notes)}</p>` : ''}<p class="dim">${l.length ? `${pl(l.length, 'intervention')}, ${feur(l.reduce((s, e) => s + cout(e), 0))}` : 'Aucune intervention enregistrée'}</p><div class="actions"><button class="lien" data-do="garage" data-id="${esc(g.id)}">Modifier</button>${l.length ? `<button class="lien" data-do="voirg" data-id="${esc(g.id)}">Voir les interventions</button>` : ''}</div></div>`; }).join('') || '<p class="vide">Aucun garage. Ils s’ajoutent ici, ou directement en saisissant un entretien.</p>'}</div></div>`
};
const route = () => { const h = location.hash.slice(1); return h.startsWith('v-') ? ['vehicule', h.slice(2)] : pages[h] && h !== 'vehicule' ? [h] : ['vehicules']; };
const rendre = (haut) => {
  if (haut) entree = true;
  const gauche = $('flotte')?.scrollLeft || 0;
  const [p, id] = route();
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + (p === 'vehicule' ? 'vehicules' : p) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('moi').toggleAttribute('data-ici', p === 'compte');
  if (!haut && $('liste') && $('vue').querySelector('.outils')?.contains(document.activeElement)) { $('liste').innerHTML = listes[p](); return; }
  $('ajout').hidden = !D.vehicules.some(v => !v.archive);
  $('vue').innerHTML = pages[p](id);
  if (haut) scrollTo(0, 0);
  if ($('flotte')) $('flotte').scrollLeft = gauche;
};

/* ---------- Formulaires ---------- */
let S = null; /* formulaire ouvert : {genre, id, pieces, factures, retirees, rappelDe} ; fichiers à part */
let fichiers = [], occupe = false;
const champ = (id, lab, val = '', at = '', aide = '', cl = '') => `<label class="c ${cl}">${lab}<input id="${id}" value="${esc(val)}" ${at}>${aide ? `<small>${aide}</small>` : ''}</label>`;
const choix = (id, lab, opts, val, cl = '') => `<label class="c ${cl}">${lab}<select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const zone = (id, lab, val = '') => `<label class="c large">${lab}<textarea id="${id}">${esc(val)}</textarea></label>`;
const nb = n => n == null ? '' : String(n).replace('.', ',');
const KM = 'inputmode="numeric" autocomplete="off"', EU = 'inputmode="decimal" autocomplete="off"';
const noteAlerte = () => infos.notif === 'actif' ? 'La notification arrivera sur les appareils où vous l’avez activée.' : 'Pour recevoir l’alerte, activez les notifications dans « Mon compte ».';
const formes = {
  plan: p => [p.id ? 'Modifier la planification' : 'Planifier un entretien', `<div class="champs">${choix('x-vehiculeId', 'Véhicule', [...(p.vehiculeId ? [] : [['', 'Choisir…']]), ...D.vehicules.filter(v => !v.archive || v.id === p.vehiculeId).map(v => [v.id, nomV(v)])], p.vehiculeId || '')}${choix('x-type', 'Type', [...(p.type ? [] : [['', 'Choisir…']]), ...typesAvec([p.type]).map(t => [t, t])], p.type || '')}${champ('x-titre', 'Travaux à faire', p.titre, 'placeholder="Changer les pneus avant"', 'Facultatif, le type sert de titre sinon', 'large')}${champ('x-date', 'Date prévue', p.date, 'type="date" required')}</div>
    <fieldset><legend>Alerte</legend><div class="champs">${champ('x-alerte', 'M’alerter le', p.alerte, 'type="date" required')}${champ('x-heure', 'À', p.heure || '09:00', 'type="time" required')}</div><p class="dim">${noteAlerte()}</p></fieldset>${zone('x-notes', 'Notes', p.notes)}`],
  vehicule: v => [v.id ? 'Modifier le véhicule' : 'Nouveau véhicule', `<div class="champs">${champ('x-nom', 'Nom dans l’appli', v.nom, 'placeholder="La Clio de maman"', 'Facultatif si marque et modèle sont remplis')}${champ('x-marque', 'Marque', v.marque)}${champ('x-modele', 'Modèle', v.modele)}${champ('x-immat', 'Immatriculation', v.immat, 'autocapitalize="characters" autocomplete="off"')}${champ('x-dateFab', 'Date de fabrication', v.dateFab, 'type="date"', 'À défaut, la 1re immatriculation de la carte grise')}${champ('x-dateAchat', 'Date d’achat', v.dateAchat, 'type="date"')}${v.id ? '' : champ('x-km', 'Kilométrage actuel', '', KM)}${choix('x-forme', 'Carrosserie', Object.entries(FORMES), v.forme || 'citadine')}${champ('x-couleur', 'Couleur', v.couleur || '#d8dade', 'type="color"')}${choix('x-energie', 'Énergie', [['', 'Non précisée'], ...ENERGIES.map(e => [e, e])], v.energie || '')}${champ('x-conducteur', 'Conducteur habituel', v.conducteur)}${champ('x-vin', 'N° de série (VIN)', v.vin, 'autocomplete="off"')}${zone('x-notes', 'Notes', v.notes)}</div>${v.id ? `<label class="k"><input type="checkbox" id="x-archive" ${v.archive ? 'checked' : ''}> Véhicule vendu ou plus utilisé</label>` : ''}`],
  releve: r => ['Kilométrage', `<p>${esc(nomV(parId('vehicules', r.vehiculeId)))}</p><div class="champs">${champ('x-km', 'Kilométrage au compteur', r.km, KM + ' required')}${champ('x-date', 'Date du relevé', r.date || jour(), 'type="date" required')}</div>`],
  garage: g => [g.id ? 'Modifier le garage' : 'Nouveau garage', `<div class="champs">${champ('x-nom', 'Nom du garage', g.nom, 'required')}${champ('x-tel', 'Téléphone', g.tel, 'type="tel"')}${champ('x-adresse', 'Adresse', g.adresse, '', '', 'large')}${zone('x-notes', 'Notes', g.notes)}</div>`],
  entretien: e => [e.id ? 'Modifier l’entretien' : 'Nouvel entretien', `<div class="champs">${choix('x-vehiculeId', 'Véhicule', [...(e.vehiculeId || D.vehicules.filter(v => !v.archive).length === 1 ? [] : [['', 'Choisir…']]), ...D.vehicules.filter(v => !v.archive || v.id === e.vehiculeId).map(v => [v.id, nomV(v)])], e.vehiculeId)}${choix('x-type', 'Type', [...(e.type ? [] : [['', 'Choisir…']]), ...typesAvec([e.type]).map(t => [t, t])], e.type || '')}${champ('x-titre', 'Travaux effectués', e.titre, 'required placeholder="Vidange et filtre à huile"', '', 'large')}${champ('x-date', 'Date', e.date || jour(), 'type="date" required')}${champ('x-km', 'Kilométrage', e.km, KM)}</div>
    <fieldset><legend>Fait par</legend><div class="choix"><label><input type="radio" name="par" id="x-moi" value="moi" ${e.par !== 'garage' ? 'checked' : ''}>Moi-même</label><label><input type="radio" name="par" id="x-gar" value="garage" ${e.par === 'garage' ? 'checked' : ''}>Un garage</label></div><div class="champs" id="z-garage">${choix('x-garageId', 'Quel garage', [['', 'Choisir…'], ...D.garages.map(g => [g.id, g.nom]), ['+', 'Nouveau garage…']], e.garageId || '')}${champ('x-garageNom', 'Nom du nouveau garage')}</div></fieldset>
    <fieldset><legend>Pièces</legend><div id="z-pieces" style="display:grid;gap:10px"></div><div><button type="button" class="btn" data-do="piece">Ajouter une pièce</button></div></fieldset>
    <fieldset><legend>Coût</legend><div class="champs">${champ('x-mainOeuvre', 'Main-d’œuvre (€)', nb(e.mainOeuvre), EU)}${champ('x-total', 'Total payé (€)', nb(e.total), EU, '<span id="z-total"></span>')}</div></fieldset>
    <fieldset><legend>Factures</legend><div class="docs" id="z-factures"></div>${actif() ? '<label class="c">Joindre des PDF ou des photos<input type="file" id="x-fichiers" multiple accept="application/pdf,image/jpeg,image/png,image/webp"><small>32 Mo maximum par fichier</small></label>' : '<p class="dim">Connectez-vous dans « Mon compte » pour joindre des factures.</p>'}</fieldset>
    <fieldset><legend>À refaire</legend><div class="champs">${champ('x-prochainDate', 'Avant le', e.prochainDate, 'type="date"')}${champ('x-prochainKm', 'Ou au kilométrage', e.prochainKm, KM)}</div></fieldset>${zone('x-notes', 'Notes', e.notes)}`]
};
const dessinePieces = () => {
  $('z-pieces').innerHTML = S.pieces.map((p, i) => [['nom', 'Pièce', ''], ['ref', 'Référence', 'autocomplete="off"'], ['qte', 'Qté', EU], ['prix', 'Prix unit. €', EU]].map(([k, l, a]) => `<label>${l}<input id="p-${k}-${i}" data-p="${k}" data-i="${i}" value="${esc(p[k])}" ${a}></label>`).join('') + `<button type="button" data-do="otepiece" data-i="${i}" aria-label="Retirer cette pièce">×</button>`).map(h => `<div class="piece">${h}</div>`).join('');
};
const dessineFactures = () => { $('z-factures').innerHTML = S.factures.map((f, i) => `<span>${lienFacture(f)}<button type="button" data-do="otefacture" data-i="${i}">Retirer</button></span>`).join('') + fichiers.map((f, i) => `<span>${esc(f.name)}<button type="button" data-do="otefichier" data-i="${i}">Retirer</button></span>`).join(''); };
const majForm = () => {
  if (S?.genre !== 'entretien') return;
  const g = $('x-gar').checked; $('z-garage').hidden = !g; $('x-garageNom').closest('label').hidden = $('x-garageId').value !== '+';
  const s = S.pieces.reduce((t, p) => t + (lire(p.prix) || 0) * (lire(p.qte) ?? 1), 0) + (lire($('x-mainOeuvre').value) || 0);
  $('z-total').textContent = s ? `Laissez vide pour utiliser ${feur(s)} (pièces et main-d’œuvre)` : '';
};
/* Révision annuelle : propose le titre et un rappel un an plus tard, sans écraser une saisie */
const majRevision = () => {
  if (S?.genre !== 'entretien' || S.id) return;
  const oui = $('x-type').value === REVISION, t = $('x-titre'), p = $('x-prochainDate'), d = $('x-date').value;
  if (oui && !t.value.trim()) t.value = REVISION; else if (!oui && t.value === REVISION) t.value = '';
  if (p.value && p.value !== S.dateAuto) return;
  if (oui && d) { const n = versDate(d); n.setFullYear(n.getFullYear() + 1); p.value = S.dateAuto = jour(n); } else if (!oui) p.value = S.dateAuto = '';
};
const ouvrir = (genre, base = {}) => {
  fichiers = [];
  const txt = p => ({nom: p.nom || '', ref: p.ref || '', qte: nb(p.qte ?? 1), prix: nb(p.prix)});
  S = {genre, id: base.id || '', base, rappelDe: base.rappelDe || '', planDe: base.planDe || '', pieces: (base.pieces || []).map(txt), factures: [...(base.factures || [])], retirees: []};
  const [t, corps] = formes[genre](S.base);
  $('dlg').innerHTML = `<form id="form" novalidate><h2 id="dlgt">${t}</h2>${corps}<div class="pied">${S.id ? '<button type="button" class="btn bad" data-do="supprimer">Supprimer</button>' : ''}<p class="err" id="err" role="alert" style="flex:1 1 100%" hidden></p><button type="button" class="btn" data-do="fermer" style="margin-left:auto">Annuler</button><button class="btn main" id="ok">Enregistrer</button></div></form>`;
  if (genre === 'entretien') { dessinePieces(); dessineFactures(); }
  if (base.type === REVISION) majRevision();
  majForm();
  if (!$('dlg').open) $('dlg').showModal();
};
const fermer = () => { if (occupe) return; S = null; fichiers = []; $('dlg').close(); };
const erreur = (m, id) => { $('err').textContent = m; $('err').hidden = false; if (id) $(id)?.focus(); };
const messageErreur = e => e?.texte || 'L’enregistrement n’a pas abouti. Réessayez.';
const val = id => $(id)?.value.trim() || '';
const nombre = (id, lab, entier) => { const n = lire(val(id)); if (Number.isNaN(n) || (entier && n != null && !Number.isInteger(n))) throw {champ: id, message: `${lab} : entrez un nombre valide.`}; return n; };
const exige = (id, m) => { const v = val(id); if (!v) throw {champ: id, message: m}; return v; };
const ecrire = (col, id, data) => db.set(col + '/' + id, data);
const enreg = {
  async plan() {
    const b = S.base, type = exige('x-type', 'Choisissez le type.');
    const d = {vehiculeId: exige('x-vehiculeId', 'Choisissez un véhicule.'), type, titre: val('x-titre') || type, date: exige('x-date', 'Indiquez la date prévue.'), alerte: exige('x-alerte', 'Indiquez la date de l’alerte.'), heure: exige('x-heure', 'Indiquez l’heure de l’alerte.'), notes: val('x-notes'), fait: false, cree: b.cree || Date.now()};
    const [h, m] = d.heure.split(':').map(Number), quand = versDate(d.alerte); quand.setHours(h, m);
    if (quand <= new Date() && (d.alerte !== b.alerte || d.heure !== b.heure)) throw {champ: 'x-alerte', message: 'L’alerte doit être dans le futur.'};
    d.quand = quand.toISOString();
    await ecrire('planifies', S.id || (S.nouvelId ||= uid()), d);
  },
  async vehicule() {
    const b = S.base, d = {...b, nom: val('x-nom'), marque: val('x-marque'), modele: val('x-modele'), immat: val('x-immat').toUpperCase(), dateFab: val('x-dateFab'), dateAchat: val('x-dateAchat'), forme: val('x-forme'), couleur: val('x-couleur'), energie: val('x-energie'), conducteur: val('x-conducteur'), vin: val('x-vin').toUpperCase(), notes: val('x-notes'), archive: !!$('x-archive')?.checked, cree: b.cree || Date.now()};
    if (!nomV(d)) throw {champ: 'x-nom', message: 'Donnez un nom, une marque ou un modèle.'};
    const km = S.id ? null : nombre('x-km', 'Kilométrage', true), id = S.id || (S.nouvelId ||= uid());
    await ecrire('vehicules', id, sansId(d));
    if (km != null) await ecrire('releves', S.releveId ||= uid(), {vehiculeId: id, km, date: jour(), cree: Date.now()});
    if (!S.id) { F.choisi = id; location.hash = 'v-' + id; }
  },
  async releve() {
    const km = nombre('x-km', 'Kilométrage', true); if (km == null) throw {champ: 'x-km', message: 'Indiquez le kilométrage.'};
    await ecrire('releves', S.id || (S.nouvelId ||= uid()), {vehiculeId: S.base.vehiculeId, km, date: exige('x-date', 'Indiquez la date.'), cree: S.base.cree || Date.now()});
  },
  async garage() { await ecrire('garages', S.id || (S.nouvelId ||= uid()), {nom: exige('x-nom', 'Indiquez le nom du garage.'), tel: val('x-tel'), adresse: val('x-adresse'), notes: val('x-notes')}); },
  async entretien() {
    const b = S.base, par = $('x-gar').checked ? 'garage' : 'moi';
    const d = {vehiculeId: exige('x-vehiculeId', 'Choisissez un véhicule.'), type: exige('x-type', 'Choisissez le type.'), titre: exige('x-titre', 'Décrivez les travaux effectués.'), date: exige('x-date', 'Indiquez la date.'), km: nombre('x-km', 'Kilométrage', true), par, garageId: '', mainOeuvre: nombre('x-mainOeuvre', 'Main-d’œuvre'), total: nombre('x-total', 'Total payé'), prochainDate: val('x-prochainDate'), prochainKm: nombre('x-prochainKm', 'Kilométrage à refaire', true), notes: val('x-notes'), cree: b.cree || Date.now()};
    d.rappelFait = !!b.rappelFait && d.prochainDate === (b.prochainDate || '') && d.prochainKm === (b.prochainKm ?? null);
    d.pieces = S.pieces.map((p, i) => {
      const q = lire(p.qte), x = lire(p.prix), nom = p.nom.trim(), ref = p.ref.trim();
      if (!nom && !ref && x == null) return null;
      if (Number.isNaN(q) || Number.isNaN(x)) throw {champ: `p-${Number.isNaN(q) ? 'qte' : 'prix'}-${i}`, message: 'Pièces : entrez des nombres valides.'};
      if (!nom) throw {champ: `p-nom-${i}`, message: 'Donnez un nom à cette pièce.'};
      return {nom, ref, qte: q ?? 1, prix: x};
    }).filter(Boolean);
    if (par === 'garage') {
      d.garageId = exige('x-garageId', 'Choisissez le garage.');
      if (d.garageId === '+') {
        const nom = exige('x-garageNom', 'Indiquez le nom du garage.'), deja = D.garages.find(g => plat(g.nom) === plat(nom));
        d.garageId = deja?.id || (S.garageId ||= uid());
        if (!deja) await ecrire('garages', d.garageId, {nom, tel: '', adresse: '', notes: ''});
      }
    }
    while (fichiers.length) {
      const f = fichiers[0]; $('ok').textContent = 'Envoi de la facture…';
      const r = await assets.upload(f);
      S.factures.push({id: r.id, nom: f.name}); fichiers.shift(); dessineFactures();
    }
    d.factures = S.factures;
    await ecrire('entretiens', S.id || (S.nouvelId ||= uid()), d);
    if (S.planDe) await db.update('planifies/' + S.planDe, {fait: true});
    if (S.rappelDe) await db.update('entretiens/' + S.rappelDe, {rappelFait: true});
    for (const f of S.retirees) try { await assets.delete(f.id); } catch {}
  }
};
const sansId = ({id, rappelDe, planDe, ...d}) => d;
const effacerEntretien = async e => { await db.delete('entretiens/' + e.id); for (const f of e.factures || []) try { await assets.delete(f.id); } catch {} };
const suppr = {
  async vehicule(id) { for (const e of D.entretiens.filter(e => e.vehiculeId === id)) await effacerEntretien(e); for (const r of D.releves.filter(r => r.vehiculeId === id)) await db.delete('releves/' + r.id); for (const p of D.planifies.filter(p => p.vehiculeId === id)) await db.delete('planifies/' + p.id); await db.delete('vehicules/' + id); location.hash = 'vehicules'; },
  plan: id => db.delete('planifies/' + id),
  releve: id => db.delete('releves/' + id),
  garage: id => db.delete('garages/' + id),
  entretien: id => effacerEntretien(parId('entretiens', id))
};
const travailler = async (fn, fini) => {
  if (occupe) return; 
  occupe = true; $('ok').disabled = true; $('ok').textContent = 'Enregistrement…'; $('err').hidden = true;
  try { await fn(); occupe = false; fermer(); toast(fini); }
  catch (e) { occupe = false; $('ok').disabled = false; $('ok').textContent = 'Enregistrer'; e?.champ ? erreur(e.message, e.champ) : erreur(messageErreur(e)); }
};

/* ---------- Actions ---------- */
const telecharger = (nom, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const csv = () => {
  const c = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const rows = [['Véhicule', 'Immatriculation', 'Date', 'Kilométrage', 'Type', 'Travaux', 'Fait par', 'Pièces', 'Coût (€)', 'Factures', 'Notes'], ...filtres().map(e => { const v = parId('vehicules', e.vehiculeId); return [nomV(v), v?.immat, e.date, e.km, e.type, e.titre, auteur(e), (e.pieces || []).map(p => `${nb(p.qte ?? 1)} x ${p.nom}${p.ref ? ` (${p.ref})` : ''}`).join(', '), nb(Math.round(cout(e) * 100) / 100), (e.factures || []).map(f => f.nom).join(', '), e.notes]; })];
  telecharger(`carask-entretiens-${jour()}.csv`, new Blob(['\ufeff' + rows.map(r => r.map(c).join(';')).join('\r\n')], {type: 'text/csv'}));
};
const auCompte = async (b, f) => { if (b) b.disabled = true; $('c-err') && ($('c-err').textContent = ''); try { await f(); } catch (e) { $('c-err') ? $('c-err').textContent = messageErreur(e) : toast(messageErreur(e)); } finally { if (b) b.disabled = false; } };
const avancement = (n, t) => { if ($('c-etat')) $('c-etat').textContent = `Facture ${n} sur ${t}…`; };
const actions = {
  facture: async d => {
    /* l'onglet s'ouvre pendant le toucher, sinon le navigateur le bloque */
    const w = window.open('', '_blank');
    try { const u = await assets.adresse(d.id); w ? w.location.replace(u) : location.assign(u); } catch (e) { w?.close(); toast(messageErreur(e)); }
  },
  google: (d, b) => auCompte(b, P.google),
  oubli: (d, b) => auCompte(b, async () => { if (!$('c-mail').value.trim()) throw {texte: 'Écrivez d’abord votre adresse e-mail.'}; await P.oubli($('c-mail').value); }),
  synchro: (d, b) => auCompte(b, P.synchro),
  sortir: (d, b) => auCompte(b, async () => {
    if (await P.deconnexion(!!b.dataset.sur)) { toast('Déconnecté.'); return; }
    const x = document.querySelector('[data-do=sortir]'); x.dataset.sur = 1; x.textContent = 'Se déconnecter et perdre ces modifications';
    throw {texte: 'Des modifications ne sont pas encore envoyées.'};
  }),
  supprcompte: (d, b) => { if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Confirmer la suppression définitive'; return; } auCompte(b, async () => { await P.supprimerCompte(); toast('Compte supprimé.'); }); },
  notif: (d, b) => auCompte(b, P.activerNotif),
  notifoff: (d, b) => auCompte(b, P.desactiverNotif),
  essai: (d, b) => auCompte(b, async () => { await P.essaiNotif(); toast('Test envoyé.'); }),
  exporter: (d, b) => auCompte(b, async () => { const f = await P.exporter(avancement); telecharger(`carask-sauvegarde-${jour()}.json`, f); $('c-etat').textContent = ''; toast('Sauvegarde téléchargée.'); }),
  vehicule: d => ouvrir('vehicule', d.id ? parId('vehicules', d.id) : {}),
  garage: d => ouvrir('garage', d.id ? parId('garages', d.id) : {}),
  releve: d => ouvrir('releve', d.id ? parId('releves', d.id) : {vehiculeId: d.v}),
  entretien: d => {
    if (d.id) return ouvrir('entretien', parId('entretiens', d.id));
    if (!D.vehicules.some(v => !v.archive)) { ouvrir('vehicule'); return toast('Ajoutez d’abord un véhicule.'); }
    const [p, id] = route(); ouvrir('entretien', {vehiculeId: d.v || (p === 'vehicule' ? id : '')});
  },
  plan: d => {
    if (d.id) return ouvrir('plan', parId('planifies', d.id));
    const act = D.vehicules.filter(v => !v.archive);
    if (!act.length) { ouvrir('vehicule'); return toast('Ajoutez d’abord un véhicule.'); }
    ouvrir('plan', {vehiculeId: d.v || (act.length === 1 ? act[0].id : '')});
  },
  planfait: d => { const p = parId('planifies', d.id); ouvrir('entretien', {vehiculeId: p.vehiculeId, titre: p.titre, type: p.type, notes: p.notes, planDe: p.id}); },
  refait: d => { const e = parId('entretiens', d.id); ouvrir('entretien', {vehiculeId: e.vehiculeId, titre: e.titre, type: e.type, par: e.par, garageId: e.garageId, rappelDe: e.id}); },
  clore: async d => { try { await db.update('entretiens/' + d.id, {rappelFait: true}); toast('Rappel clos.'); } catch (e) { toast(messageErreur(e)); } },
  voirg: d => { Object.assign(F, {q: '', v: '', type: '', par: d.id}); location.hash = 'entretiens'; },
  csv,
  choisir: d => { F.choisi = d.id; entree = true; rendre(); document.querySelector('.flotte [aria-pressed=true]')?.focus({preventScroll: true}); },
  fermer,
  piece: () => { S.pieces.push({nom: '', ref: '', qte: '1', prix: ''}); dessinePieces(); $('p-nom-' + (S.pieces.length - 1)).focus(); },
  otepiece: d => { S.pieces.splice(d.i, 1); dessinePieces(); majForm(); },
  otefacture: d => { S.retirees.push(...S.factures.splice(d.i, 1)); dessineFactures(); },
  otefichier: d => { fichiers.splice(d.i, 1); dessineFactures(); },
  supprimer: (d, b) => {
    const {genre, id} = S;
    if (genre === 'garage' && D.entretiens.some(e => e.garageId === id)) return erreur('Ce garage est utilisé dans des entretiens, il ne peut pas être supprimé.');
    if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Confirmer la suppression'; const n = D.entretiens.filter(e => e.vehiculeId === id).length; return erreur(genre === 'vehicule' ? `Le véhicule, ses ${pl(n, 'entretien')} et leurs factures seront effacés définitivement. Pour garder l’historique, cochez plutôt « vendu ».` : 'La suppression est définitive.'); }
    travailler(() => suppr[genre](id), 'Supprimé.');
  }
};
document.addEventListener('click', ev => {
  const o = ev.target.closest('[data-ouvre]'); if (o) ouverts.add(o.dataset.ouvre);
  const b = ev.target.closest('[data-do]'); if (!b || (occupe && $('dlg').contains(b))) return;
  actions[b.dataset.do](b.dataset, b);
});
document.addEventListener('toggle', ev => { const id = ev.target.dataset?.id; if (id && ev.target.matches('details')) ev.target.open ? ouverts.add(id) : ouverts.delete(id); }, true);
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.f) { F[t.dataset.f] = t.value; $('liste').innerHTML = listes[route()[0]](); }
  if (t.dataset.p) S.pieces[t.dataset.i][t.dataset.p] = t.value;
  if (S) S.modifie = true;
  if (t.id !== 'x-fichiers') majForm();
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'x-type' || ev.target.id === 'x-date') { majRevision(); }
  if (ev.target.id === 'c-import') { const f = ev.target.files[0]; ev.target.value = ''; if (f) auCompte(null, async () => { const n = await P.importer(f, avancement); if ($('c-etat')) $('c-etat').textContent = ''; toast(n ? `${pl(n, 'fiche')} importée${n > 1 ? 's' : ''}.` : 'Toutes ces fiches étaient déjà là.'); }); return; }
  if (ev.target.id !== 'x-fichiers') return;
  const l = [...ev.target.files], gros = l.filter(f => f.size > 32 * 1048576);
  fichiers.push(...l.filter(f => !gros.includes(f))); ev.target.value = ''; dessineFactures();
  if (gros.length) erreur(`Trop volumineux (32 Mo maximum) : ${gros.map(f => f.name).join(', ')}`);
});
document.addEventListener('submit', ev => { ev.preventDefault();
  if (ev.target.id === 'f-compte' || ev.target.id === 'f-mdp') return auCompte(ev.submitter, async () => {
    const mdp = $('c-mdp').value; if (mdp.length < 8) throw {texte: 'Le mot de passe doit faire au moins 8 caractères.'};
    if (ev.target.id === 'f-mdp') return P.nouveauMdp(mdp);
    if (!/^\S+@\S+\.\S+$/.test($('c-mail').value.trim())) throw {texte: 'Vérifiez votre adresse e-mail.'};
    await P[ev.submitter?.value === 'inscription' ? 'inscription' : 'connexion']($('c-mail').value, mdp);
  });
  const g = S.genre; travailler(enreg[g], 'Enregistré.'); });
$('dlg').addEventListener('cancel', ev => { ev.preventDefault(); S?.modifie ? erreur('Des saisies ne sont pas enregistrées. Touchez « Annuler » pour les abandonner.') : fermer(); });
$('dlg').addEventListener('close', () => { if (!occupe) { S = null; fichiers = []; } });
addEventListener('hashchange', () => rendre(true));

/* ---------- Démarrage ---------- */
let pret = false;
for (const c of P.COLS) db.suivre(c, l => {
  D[c] = l;
  if (c === 'vehicules') D[c].sort((a, b) => (a.cree || 0) - (b.cree || 0));
  if (pret && route()[0] !== 'compte') rendre();
});
/* la page du compte n'est pas redessinée pendant une saisie */
P.observer(() => { $('moi').toggleAttribute('data-alerte', infos.sync === 'erreur'); if (route()[0] === 'compte' && !['c-mail', 'c-mdp'].includes(document.activeElement?.id)) rendre(); else if ($('c-mail') && (P.compte() || infos.message)) rendre(); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.ouvre === 'planning') location.hash = 'planning'; });
pret = true; rendre(); P.demarrer();
