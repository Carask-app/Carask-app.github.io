/* Carask : écrans et formulaires. Les données et le compte sont dans plateforme.js. */
import * as P from './plateforme.js';
import * as Ph from './photos.js';
import {scene as dessin} from './dessin.js';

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

/* ---------- Images et pictogrammes ---------- */
const ic = (p, t = 24) => `<svg class="ic" viewBox="0 0 24 24" width="${t}" height="${t}" aria-hidden="true">${p}</svg>`;
const I = {
  plus: '<path d="M12 5v14M5 12h14"/>', suite: '<path d="m9 5 7 7-7 7"/>', retour: '<path d="M15 5 8 12l7 7"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', crayon: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>',
  photo: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>', cle: '<path d="M14.500 6.500a4 4 0 0 0-5 5L4 17l3 3 5.500-5.500a4 4 0 0 0 5-5L15 12l-3-3z"/>', goutte: '<path d="M12 3.500c3.500 4.500 6 7 6 10.500a6 6 0 0 1-12 0c0-3.500 2.500-6 6-10.500z"/><path d="M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500"/>',
  bouclier: '<path d="M12 3.500 19 6v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z"/><path d="m9 12 2.200 2.200L15 10"/>', eclat: '<path d="M11 4c.8 4.500 2 5.700 6.500 6.500C13 11.300 11.800 12.500 11 17c-.8-4.500-2-5.700-6.500-6.500C9 9.700 10.200 8.500 11 4zM18 15c.4 2 1 2.600 3 3-2 .4-2.600 1-3 3-.4-2-1-2.600-3-3 2-.4 2.600-1 3-3z"/>',
  points: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>', piece: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', compteur: '<path d="M4.500 18a9 9 0 1 1 15 0"/><path d="m12 14 4-5"/>', agenda: '<rect x="3.500" y="5" width="17" height="15" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4"/>'
};
const GENRE = {[REVISION]: ['goutte', 'rev'], Entretien: ['goutte', 'rev'], 'Réparation': ['cle', 'rep'], 'Contrôle technique': ['bouclier', 'ct'], 'Nettoyage véhicule': ['eclat', 'net']};
const tuile = t => { const [p, c] = GENRE[t] || ['points', 'aut']; return `<span class="tuile ${c}">${ic(I[p], 28)}</span>`; };
/* photo du véhicule, posée sur le dessin qui reste visible si elle ne se charge pas */
const image = (v, petit) => { const p = Ph.photo(v); return `<span class="im">${p && !casse.has(p.src) ? '' : dessin(v)}${p && !casse.has(p.src) ? `<img src="${esc(petit ? Ph.petite(p.src) : p.src)}" data-src="${esc(p.src)}" alt="" ${p.p ? `referrerpolicy="no-referrer" ${direct.has(p.src) ? '' : 'crossorigin="anonymous"'}` : ''}>` : ''}</span>`; };
/* une photo qui échoue est redemandée sans CORS (elle n'est alors pas gardée hors connexion), puis abandonnée */
const casse = new Set(), direct = new Set();
document.addEventListener('error', ev => { const t = ev.target, s = t.dataset?.src; if (!s) return; if (t.crossOrigin && !direct.has(s)) direct.add(s); else casse.add(s); rendre(); }, true);
const plaque = v => v.immat ? `<span class="plaque"><span>${esc(v.immat)}</span></span>` : '';
const age = v => { if (!v.dateFab) return ''; const m = (Date.now() - versDate(v.dateFab)) / 2629746e3; return m < 0 ? '' : m < 24 ? pl(Math.floor(m), 'mois').replace('moiss', 'mois') : pl(Math.floor(m / 12), 'an'); };
const dans = j => j < 0 ? `En retard de ${pl(-j, 'jour')}` : j === 0 ? 'Aujourd’hui' : j === 1 ? 'Demain' : j < 60 ? `Dans ${j} jours` : j < 730 ? `Dans ${Math.round(j / 30.4)} mois` : `Dans ${Math.floor(j / 365)} ans`;
/* échéance la plus proche, en mots */
const delai = ({e, jours, reste}) => e.prochainDate && (reste === Infinity || jours < 0 || reste > 0) ? dans(jours) : reste <= 0 ? `Dépassé de ${fkm(-reste)}` : `Dans ${fkm(reste)}`;
const annee = () => jour().slice(0, 4);
const depense = (l, a) => l.filter(e => !a || (e.date || '').startsWith(a)).reduce((s, e) => s + cout(e), 0);
const nums = l => `<div class="nums">${l.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div>`;
const tt2 = (t, lien = '') => `<div class="tt"><h2>${t}</h2>${lien}</div>`;

/* ---------- Morceaux de page ---------- */
const ouverts = new Set();
const ligne = (e, avecV) => {
  const v = parId('vehicules', e.vehiculeId), c = cout(e), nf = (e.factures || []).length;
  const sous = [avecV && nomV(v), fkm(e.km), auteur(e), nf && pl(nf, 'facture')].filter(Boolean).map(esc).join('\u00a0· ');
  const pieces = (e.pieces || []).length ? `<table><thead><tr><th>Pièce</th><th>Référence</th><th class="n">Qté</th><th class="n">Prix unit.</th></tr></thead><tbody>${e.pieces.map(p => `<tr><td>${esc(p.nom)}</td><td>${esc(p.ref)}</td><td class="n">${fnum(p.qte ?? 1)}</td><td class="n">${p.prix != null ? feur(p.prix) : ''}</td></tr>`).join('')}</tbody></table>` : '';
  const proch = [e.prochainDate && 'le ' + fdate(e.prochainDate), e.prochainKm != null && 'à ' + fkm(e.prochainKm)].filter(Boolean).join(' ou ');
  return `<details class="ligne" data-id="${esc(e.id)}" ${ouverts.has(e.id) ? 'open' : ''}><summary>${tuile(e.type)}<span class="mi"><time>${fdate(e.date)}</time><b>${esc(e.titre)}</b><span class="sous">${sous}</span></span><span class="prix">${c ? feur(c) : ''}</span></summary>
  <div class="plus">${e.notes ? `<p class="note">${esc(e.notes)}</p>` : ''}${pieces}${e.mainOeuvre ? `<p>Main-d’œuvre : ${feur(e.mainOeuvre)}</p>` : ''}${proch ? `<p>À refaire ${proch}${e.rappelFait ? ' (rappel clos)' : ''}</p>` : ''}
  ${nf ? `<div class="docs">${e.factures.map(lienFacture).join('')}</div>` : ''}<div class="actions"><button class="btn alt" data-do="entretien" data-id="${esc(e.id)}">Modifier</button></div></div></details>`;
};
const lienFacture = f => `<button type="button" class="lien" data-do="facture" data-id="${esc(f.id)}">${esc(f.nom)}</button>`;
const vide = (t, bouton = '') => `<div class="vide"><p>${t}</p>${bouton}</div>`;
const lignes = (l, avecV) => `<div class="liste">${l.map(e => ligne(e, avecV)).join('')}</div>`;
const quandAlerte = p => `${fdate(p.alerte)} à ${(p.heure || '09:00').replace(':', '\u00a0h\u00a0')}`;
const cocher = e => `<button class="ck" data-do="${e.plan ? 'planfait' : 'refait'}" data-id="${esc(e.id)}" aria-label="C’est fait : ${esc(e.titre)}">${ic(I.ok)}</button>`;
const blocRappels = (l, avecV) => `<div class="liste">${l.map(r => {
  const {e, etat} = r, d = e.prochainDate && versDate(e.prochainDate);
  const sous = [avecV && nomV(parId('vehicules', e.vehiculeId)), e.prochainKm != null && 'à ' + fkm(e.prochainKm), e.plan && e.alerte && 'alerte le ' + quandAlerte(e)].filter(Boolean).map(esc).join('\u00a0· ');
  return `<div class="row"><span class="date${etat ? '' : ' tard'}">${d ? `<b>${d.getDate()}</b>${d.toLocaleDateString('fr-FR', {month: 'short'})}<small>${d.getFullYear()}</small>` : ic(I.compteur, 30)}</span><div class="mi"><span class="when${etat ? '' : ' bad'}">${delai(r)}</span><b>${esc(e.titre)}</b><span class="sous">${sous}</span>${e.plan && e.notes ? `<span class="sous note">${esc(e.notes)}</span>` : ''}<button class="lien" data-do="${e.plan ? 'plan' : 'clore'}" data-id="${esc(e.id)}">${e.plan ? 'Modifier' : 'Ne plus rappeler'}</button></div>${cocher(e)}</div>`;
}).join('')}</div>`;

/* ---------- Pages ---------- */
const F = {q: '', v: '', type: '', par: '', qp: '', vp: ''};
const chips = (cle, l) => `<div class="rail chips" id="chips"><button class="chip${F[cle] ? '' : ' on'}" data-do="filtre" data-c="${cle}" data-id="">Tous</button>${l.map(v => `<button class="chip${F[cle] === v.id ? ' on' : ''}" data-do="filtre" data-c="${cle}" data-id="${esc(v.id)}">${image(v, true)}${esc(nomV(v))}</button>`).join('')}</div>`;
const trouve = (q, ...champs) => { const t = plat(champs.join(' ')); return plat(q).split(/\s+/).every(m => t.includes(m)); };
const filtres = () => recents(D.entretiens).filter(e => (!F.v || e.vehiculeId === F.v) && (!F.type || e.type === F.type) && (!F.par || (F.par === 'moi' ? e.par !== 'garage' : F.par === 'garage' ? e.par === 'garage' : e.garageId === F.par)) && trouve(F.q, e.titre, e.notes, e.type, auteur(e), nomV(parId('vehicules', e.vehiculeId)), ...(e.pieces || []).flatMap(p => [p.nom, p.ref])));
const listes = {
  entretiens: () => {
    const l = filtres(); if (!l.length) return D.entretiens.length ? vide('Aucun entretien ne correspond à cette recherche.') : vide('Aucun entretien pour l’instant. Notez le premier : date, travaux, pièces et facture.', '<button class="btn" data-do="entretien">Ajouter un entretien</button>');
    const an = [...new Set(l.map(e => (e.date || '').slice(0, 4)))];
    return an.map(a => { const x = l.filter(e => (e.date || '').startsWith(a)), s = depense(x); return `<section>${tt2(a || 'Sans date', s ? `<span class="dim">${feur(s)}</span>` : '')}${lignes(x, true)}</section>`; }).join('') + '<button class="lien" data-do="csv">Exporter cette liste en CSV</button>';
  },
  pieces: () => {
    const l = recents(D.entretiens).filter(e => !F.vp || e.vehiculeId === F.vp).flatMap(e => (e.pieces || []).map(p => ({p, e}))).filter(({p, e}) => trouve(F.qp, p.nom, p.ref, e.titre));
    return l.length ? `<div class="liste">${l.map(({p, e}) => `<a class="row" href="#v-${esc(e.vehiculeId)}" data-ouvre="${esc(e.id)}"><span class="tuile aut">${ic(I.piece, 28)}</span><div class="mi"><b>${esc(p.nom)}${(p.qte ?? 1) !== 1 ? ' × ' + fnum(p.qte) : ''}</b>${p.ref ? `<span class="ref">Réf. ${esc(p.ref)}</span>` : ''}<span class="sous">${[nomV(parId('vehicules', e.vehiculeId)), fdate(e.date), fkm(e.km)].filter(Boolean).map(esc).join('\u00a0· ')}</span></div><span class="prix">${p.prix != null ? feur(p.prix) : ''}</span></a>`).join('')}</div>`
      : vide(F.qp || F.vp ? 'Aucune pièce ne correspond.' : 'Les pièces notées dans vos entretiens apparaîtront ici, avec leur référence et leur prix.');
  }
};
const pastille = r => r && r.etat < 2 ? `<span class="pastille${r.etat ? '' : ' tard'}">${r.etat ? 'Bientôt' : 'En retard'}</span>` : '';
const carteV = v => {
  const k = kmDe(v.id), r = rappels(v.id)[0];
  return `<a class="vcard" href="#v-${esc(v.id)}">${image(v)}${pastille(r)}<span class="tx"><strong>${esc(nomV(v))}</strong><span class="ident">${plaque(v)}${v.dateFab ? `<span>${v.dateFab.slice(0, 4)}</span>` : ''}${v.energie ? `<span>${esc(v.energie)}</span>` : ''}</span><span class="bas"><span><b>${k ? fkm(k.km) : 'À relever'}</b>Kilométrage</span><span><b>${r ? delai(r) : 'Rien'}</b>${r ? esc(r.e.titre) : 'À prévoir'}</span></span></span></a>`;
};
const pages = {
  vehicules: () => {
    const act = D.vehicules.filter(v => !v.archive), arch = D.vehicules.filter(v => v.archive), der = recents(D.entretiens).slice(0, 5), r = rappels().slice(0, 8);
    if (!D.vehicules.length) return `<section class="accueil"><span class="im">${dessin({forme: 'citadine', couleur: '#2f6fb0'})}</span><div class="wrap"><h2>Tout l’entretien de vos voitures, au même endroit</h2><p>Kilométrage, révisions, pièces et factures : ajoutez un premier véhicule pour ouvrir son carnet.</p><button class="btn large" data-do="vehicule">Ajouter un véhicule</button>${P.enLigne && !P.compte() ? '<a class="btn alt large" href="#compte">J’ai déjà un compte</a>' : ''}</div></section>`;
    return `<div class="wrap page"><div class="rail gar" id="gar">${act.map(carteV).join('')}<button class="vplus" data-do="vehicule">${ic(I.plus, 30)}<span>Ajouter un véhicule</span></button></div>
    ${act.length ? `<div class="gestes"><button class="btn" data-do="entretien">${ic(I.cle)}Ajouter un entretien</button><button class="btn alt" data-do="km">${ic(I.compteur)}Kilométrage</button><button class="btn alt" data-do="plan">${ic(I.agenda)}Planifier</button></div>` : ''}
    ${r.length ? `<section>${tt2('À prévoir', '<a class="lien" href="#planning">Tout voir</a>')}<div class="rail" id="prevoir">${r.map(x => { const v = parId('vehicules', x.e.vehiculeId); return `<div class="gde"><a class="vue" href="#v-${esc(v.id)}" aria-label="${esc(nomV(v))}">${image(v, true)}<span class="when${x.etat ? '' : ' tard'}">${delai(x)}</span></a><div><div><b>${esc(x.e.titre)}</b><span class="sous">${esc([nomV(v), fdate(x.e.prochainDate) || fkm(x.e.prochainKm)].join('\u00a0· '))}</span></div>${cocher(x.e)}</div></div>`; }).join('')}</div></section>` : ''}
    <section>${tt2('Derniers entretiens', D.entretiens.length > 5 ? '<a class="lien" href="#entretiens">Tout voir</a>' : '')}${der.length ? lignes(der, true) : vide('Le carnet est encore vide. Notez une vidange, des pneus ou un contrôle technique pour commencer l’historique.')}</section>
    ${D.entretiens.length ? `<section>${tt2('En chiffres')}${nums([['dépensés en ' + annee(), feur(depense(D.entretiens, annee()))], ['depuis le début', feur(depense(D.entretiens))], [D.entretiens.length > 1 ? 'interventions' : 'intervention', D.entretiens.length], ['faites par vous-même', D.entretiens.filter(e => e.par !== 'garage').length]])}</section>` : ''}
    ${arch.length ? `<section>${tt2('Anciens véhicules')}<div class="liste">${arch.map(v => `<a class="row" href="#v-${esc(v.id)}"><span class="vig">${image(v, true)}</span><div class="mi"><b>${esc(nomV(v))}</b><span class="sous">${esc(v.immat)}</span></div>${ic(I.suite)}</a>`).join('')}</div></section>` : ''}</div>`;
  },
  vehicule: id => {
    const v = parId('vehicules', id);
    if (!v) return `<div class="wrap page">${vide('Ce véhicule n’existe plus.', '<a class="btn" href="#vehicules">Revenir à l’accueil</a>')}</div>`;
    const l = recents(D.entretiens.filter(e => e.vehiculeId === id)), k = kmDe(id), an = {}, r = rappels(id), p = Ph.photo(v);
    l.forEach(e => { const a = (e.date || '').slice(0, 4); an[a] = (an[a] || 0) + cout(e); });
    const max = Math.max(1, ...Object.values(an)), tot = depense(l);
    const fiche = [['Marque et modèle', [v.marque, v.modele].filter(Boolean).join(' ')], ['Date de fabrication', fdate(v.dateFab)], ['Date d’achat', fdate(v.dateAchat)], ['Énergie', v.energie], ['Conducteur habituel', v.conducteur], ['N° de série (VIN)', v.vin]].filter(x => x[1]);
    const rel = recents(D.releves.filter(r => r.vehiculeId === id));
    return `<section class="fh">${image(v)}<div class="bt"><a href="#vehicules" aria-label="Retour à l’accueil">${ic(I.retour)}</a><span></span><button data-do="photo" data-id="${esc(id)}" aria-label="Changer la photo">${ic(I.photo)}</button><button data-do="vehicule" data-id="${esc(id)}" aria-label="Modifier la fiche">${ic(I.crayon)}</button></div><div class="ti wrap"><h1>${esc(nomV(v))}</h1><p class="ident">${plaque(v)}${[age(v), v.energie, v.conducteur].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</p></div></section>
    <div class="wrap page"><div class="cols"><div><div class="compteur"><div><b>${k ? fkm(k.km) : 'Kilométrage à relever'}</b>${k ? `<span class="dim">relevé le ${fdate(k.date)}</span>` : ''}</div><button class="btn alt" data-do="releve" data-v="${esc(id)}">${ic(I.compteur)}Relever</button></div>
    <div class="gestes deux"><button class="btn" data-do="entretien" data-v="${esc(id)}">${ic(I.cle)}Ajouter un entretien</button><button class="btn alt" data-do="plan" data-v="${esc(id)}">${ic(I.agenda)}Planifier un entretien</button></div>
    ${r.length ? `<section>${tt2('À prévoir')}${blocRappels(r)}</section>` : ''}
    <section>${tt2('Carnet d’entretien', l.length ? `<span class="dim">${pl(l.length, 'intervention')}</span>` : '')}${l.length ? lignes(l) : vide('Rien dans le carnet pour l’instant.')}</section></div>
    <div>${tot ? `<section>${tt2('Dépenses')}${nums([['en ' + annee(), feur(depense(l, annee()))], ['depuis le début', feur(tot)]])}<div class="annees">${Object.entries(an).filter(x => x[1]).sort((a, b) => b[0].localeCompare(a[0])).map(([a, s]) => `<div class="h"><span>${esc(a)}</span><span class="bar"><i style="width:${s / max * 100}%"></i></span><span>${feur(s)}</span></div>`).join('')}</div></section>` : ''}
    ${fiche.length || v.notes ? `<section>${tt2('Fiche')}<div class="carte">${fiche.length ? `<dl>${fiche.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}${v.notes ? `<p class="note">${esc(v.notes)}</p>` : ''}</div></section>` : ''}
    ${rel.length ? `<section>${tt2('Relevés de kilométrage')}<div class="carte">${rel.map(r => `<button class="rel" data-do="releve" data-id="${esc(r.id)}" aria-label="Modifier le relevé du ${fdate(r.date)}"><span>${fdate(r.date)}</span><b>${fkm(r.km)}</b>${ic(I.suite, 18)}</button>`).join('')}</div></section>` : ''}
    ${p?.p ? `<p class="credit">Photo du modèle : ${esc(p.a || 'auteur inconnu')}${p.l ? ', ' + esc(p.l) : ''}, <a href="${esc(p.p)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></p>` : ''}</div></div></div>`;
  },
  entretiens: () => `<div class="wrap page"><div class="recherche">${ic('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', 22)}<input id="f-q" type="search" data-f="q" placeholder="Travaux, pièce, garage…" aria-label="Rechercher" value="${esc(F.q)}"></div>${D.vehicules.length > 1 ? chips('v', D.vehicules) : ''}<div class="filtres"><label>Type<select id="f-type" data-f="type" class="${F.type ? 'on' : ''}"><option value="">Tous</option>${typesAvec(D.entretiens.map(e => e.type)).map(t => `<option ${t === F.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Fait par<select id="f-par" data-f="par" class="${F.par ? 'on' : ''}"><option value="">Tous</option><option value="moi" ${F.par === 'moi' ? 'selected' : ''}>Moi-même</option><option value="garage" ${F.par === 'garage' ? 'selected' : ''}>Un garage</option>${D.garages.map(g => `<option value="${esc(g.id)}" ${F.par === g.id ? 'selected' : ''}>${esc(g.nom)}</option>`).join('')}</select></label></div><div id="liste">${listes.entretiens()}</div></div>`,
  planning: () => {
    const l = rappels(), g = [['En retard', l.filter(x => x.etat === 0)], ['Bientôt', l.filter(x => x.etat === 1)], ['Plus tard', l.filter(x => x.etat === 2)]].filter(x => x[1].length);
    return `<div class="wrap page">${g.map(([t, x]) => `<section>${tt2(t)}${blocRappels(x, true)}</section>`).join('') || vide('Rien de prévu. Planifiez une révision ou un contrôle technique, et Carask vous alerte le jour choisi.', '<button class="btn" data-do="plan">Planifier un entretien</button>')}</div>`;
  },
  pieces: () => `<div class="wrap page"><div class="recherche">${ic('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', 22)}<input id="f-qp" type="search" data-f="qp" placeholder="Nom ou référence" aria-label="Rechercher une pièce" value="${esc(F.qp)}"></div>${D.vehicules.length > 1 ? chips('vp', D.vehicules) : ''}<div id="liste">${listes.pieces()}</div></div>`,
  compte: () => {
    const c = P.compte(), msg = infos.message ? `<p class="avis" role="status">${esc(infos.message)}</p>` : '';
    const sauvegarde = `<section class="carte"><h2>Sauvegarde</h2><p class="dim">Un seul fichier avec vos fiches, vos photos et vos factures.</p><div class="actions"><button class="btn alt" data-do="exporter">Télécharger une sauvegarde</button><label class="btn alt">Importer une sauvegarde<input type="file" id="c-import" accept="application/json,.json"></label></div><p id="c-etat" role="status"></p></section>`;
    if (!P.enLigne) return `<div class="wrap page etroit"><section class="carte"><h2>Sur cet appareil</h2><p>Les comptes ne sont pas encore ouverts. Vos fiches restent sur cet appareil.</p></section>${sauvegarde}</div>`;
    if (P.recuperation()) return `<div class="wrap page etroit"><form class="carte" id="f-mdp"><h2>Nouveau mot de passe</h2><label class="c">Mot de passe, 8 caractères au moins<input id="c-mdp" type="password" autocomplete="new-password" minlength="8"></label><p class="err" id="c-err" role="alert"></p><button class="btn">Changer le mot de passe</button></form></div>`;
    if (!c) return `<div class="wrap page etroit">${msg}<p class="intro">Avec un compte, vos véhicules et vos factures vous suivent sur tous vos appareils.</p><form class="carte" id="f-compte">${infos.google ? `<button type="button" class="btn large google" data-do="google">${GOOGLE}Continuer avec Google</button><p class="ou"><span>ou avec une adresse e-mail</span></p>` : ''}<label class="c">Adresse e-mail<input id="c-mail" type="email" autocomplete="email" autocapitalize="none" spellcheck="false"></label><label class="c">Mot de passe, 8 caractères au moins<input id="c-mdp" type="password" autocomplete="current-password"></label><p class="err" id="c-err" role="alert"></p><div class="actions"><button class="btn${infos.google ? ' alt' : ''}" value="connexion">Se connecter</button><button class="btn alt" value="inscription">Créer un compte</button></div><button type="button" class="lien" data-do="oubli">Mot de passe oublié</button></form>${sauvegarde}</div>`;
    const n = P.aEnvoyer(), sync = {encours: 'Synchronisation en cours…', ok: n ? '' : 'Tout est synchronisé.', 'hors-ligne': 'Hors connexion.', erreur: 'La synchronisation n’a pas abouti. Nouvel essai automatique.'}[infos.sync] || '';
    const notif = {actif: '<p>Les alertes du planning arrivent sur cet appareil.</p><div class="actions"><button class="btn alt" data-do="essai">Envoyer un test</button><button class="btn alt" data-do="notifoff">Désactiver ici</button></div>', refuse: '<p>Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur.</p>', impossible: '<p>Ce navigateur ne reçoit pas de notifications. Sur iPhone, ajoutez d’abord l’appli à l’écran d’accueil et ouvrez-la depuis son icône.</p>'}[infos.notif] || '<p>À activer une fois sur chaque appareil qui doit recevoir les alertes du planning.</p><div class="actions"><button class="btn" data-do="notif">Activer les notifications</button></div>';
    return `<div class="wrap page etroit">${msg}<section class="carte"><h2>${esc(c.mail)}</h2><p class="dim">${sync}${n ? ` ${pl(n, 'modification')} à envoyer.` : ''}</p><div class="actions"><button class="btn alt" data-do="synchro">Synchroniser</button><button class="btn alt" data-do="sortir">Se déconnecter</button></div></section><section class="carte"><h2>Notifications</h2>${notif}</section>${sauvegarde}<section class="carte"><h2>Supprimer le compte</h2><p class="dim">Efface définitivement vos fiches et vos factures, sur tous vos appareils.</p><div class="actions"><button class="btn alt bad" data-do="supprcompte">Supprimer mon compte</button></div></section><p class="err" id="c-err" role="alert"></p></div>`;
  },
  garages: () => `<div class="wrap page">${D.garages.length ? `<div class="liste">${[...D.garages].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(g => { const l = D.entretiens.filter(e => e.par === 'garage' && e.garageId === g.id); return `<div class="row"><span class="tuile rev lettre">${esc(g.nom.trim()[0]?.toUpperCase())}</span><div class="mi"><b>${esc(g.nom)}</b><span class="sous">${l.length ? `${pl(l.length, 'intervention')} · ${feur(depense(l))}` : 'Aucune intervention enregistrée'}</span>${g.adresse ? `<span class="sous">${esc(g.adresse)}</span>` : ''}${g.notes ? `<span class="sous note">${esc(g.notes)}</span>` : ''}<div class="liens">${g.tel ? `<a class="lien" href="tel:${esc(g.tel.replace(/[^\d+]/g, ''))}">${esc(g.tel)}</a>` : ''}${l.length ? `<button class="lien" data-do="voirg" data-id="${esc(g.id)}">Interventions</button>` : ''}<button class="lien" data-do="garage" data-id="${esc(g.id)}">Modifier</button></div></div></div>`; }).join('')}</div>` : vide('Aucun garage. Ajoutez-en un ici, ou directement en notant un entretien.', '<button class="btn" data-do="garage">Ajouter un garage</button>')}</div>`
};
const GOOGLE = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';
const TITRES = {vehicules: 'Carask', entretiens: 'Entretiens', planning: 'Planning', pieces: 'Pièces', garages: 'Garages', compte: 'Mon compte'};
const PLUS = {entretiens: ['entretien', 'Ajouter un entretien'], pieces: ['entretien', 'Ajouter un entretien'], planning: ['plan', 'Planifier un entretien'], garages: ['garage', 'Ajouter un garage']};
const route = () => { const h = location.hash.slice(1); return h.startsWith('v-') ? ['vehicule', h.slice(2)] : pages[h] && h !== 'vehicule' ? [h] : ['vehicules']; };
const RAILS = ['gar', 'prevoir', 'chips'];
const rendre = (haut) => {
  const [p, id] = route(), gauche = haut ? [] : RAILS.map(r => $(r)?.scrollLeft || 0);
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + (p === 'vehicule' ? 'vehicules' : p) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.body.dataset.page = p;
  $('titre').textContent = TITRES[p] || 'Carask';
  $('moi').toggleAttribute('data-ici', p === 'compte');
  $('cherche').hidden = p !== 'vehicules' || !D.vehicules.length;
  $('plus').hidden = !PLUS[p]; if (PLUS[p]) { $('plus').dataset.do = PLUS[p][0]; $('plus').setAttribute('aria-label', PLUS[p][1]); }
  if (!haut && $('liste') && document.activeElement?.dataset.f && $('vue').contains(document.activeElement)) { $('liste').innerHTML = listes[p](); return; }
  $('vue').innerHTML = pages[p](id);
  if (haut) scrollTo(0, 0); else RAILS.forEach((r, i) => { if ($(r)) $(r).scrollLeft = gauche[i]; });
};
let attente; Ph.observer(() => { clearTimeout(attente); attente = setTimeout(() => { if (route()[0] !== 'compte') rendre(); }, 60); });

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
  releve: r => ['Kilométrage', `${r.choix ? '' : `<p>${esc(nomV(parId('vehicules', r.vehiculeId)))}</p>`}<div class="champs">${r.choix ? choix('x-vehiculeId', 'Véhicule', [['', 'Choisir…'], ...D.vehicules.filter(v => !v.archive).map(v => [v.id, nomV(v)])], '') : ''}${champ('x-km', 'Kilométrage au compteur', r.km, KM + ' required')}${champ('x-date', 'Date du relevé', r.date || jour(), 'type="date" required')}</div>`],
  garage: g => [g.id ? 'Modifier le garage' : 'Nouveau garage', `<div class="champs">${champ('x-nom', 'Nom du garage', g.nom, 'required')}${champ('x-tel', 'Téléphone', g.tel, 'type="tel"')}${champ('x-adresse', 'Adresse', g.adresse, '', '', 'large')}${zone('x-notes', 'Notes', g.notes)}</div>`],
  entretien: e => [e.id ? 'Modifier l’entretien' : 'Nouvel entretien', `<div class="champs">${choix('x-vehiculeId', 'Véhicule', [...(e.vehiculeId || D.vehicules.filter(v => !v.archive).length === 1 ? [] : [['', 'Choisir…']]), ...D.vehicules.filter(v => !v.archive || v.id === e.vehiculeId).map(v => [v.id, nomV(v)])], e.vehiculeId)}${choix('x-type', 'Type', [...(e.type ? [] : [['', 'Choisir…']]), ...typesAvec([e.type]).map(t => [t, t])], e.type || '')}${champ('x-titre', 'Travaux effectués', e.titre, 'required placeholder="Vidange et filtre à huile"', '', 'large')}${champ('x-date', 'Date', e.date || jour(), 'type="date" required')}${champ('x-km', 'Kilométrage', e.km, KM)}</div>
    <fieldset><legend>Fait par</legend><div class="choix"><label><input type="radio" name="par" id="x-moi" value="moi" ${e.par !== 'garage' ? 'checked' : ''}>Moi-même</label><label><input type="radio" name="par" id="x-gar" value="garage" ${e.par === 'garage' ? 'checked' : ''}>Un garage</label></div><div class="champs" id="z-garage">${choix('x-garageId', 'Quel garage', [['', 'Choisir…'], ...D.garages.map(g => [g.id, g.nom]), ['+', 'Nouveau garage…']], e.garageId || '')}${champ('x-garageNom', 'Nom du nouveau garage')}</div></fieldset>
    <fieldset><legend>Pièces</legend><div id="z-pieces" style="display:grid;gap:10px"></div><div><button type="button" class="btn alt" data-do="piece">Ajouter une pièce</button></div></fieldset>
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
  $('dlg').innerHTML = `<form id="form" novalidate><h2 id="dlgt">${t}</h2>${corps}<div class="pied">${S.id ? '<button type="button" class="btn alt bad" data-do="supprimer">Supprimer</button>' : ''}<p class="err" id="err" role="alert" style="flex:1 1 100%" hidden></p><button type="button" class="btn alt" data-do="fermer" style="margin-left:auto">Annuler</button><button class="btn" id="ok">Enregistrer</button></div></form>`;
  if (genre === 'entretien') { dessinePieces(); dessineFactures(); }
  if (base.type === REVISION) majRevision();
  majForm();
  if (!$('dlg').open) $('dlg').showModal();
};
/* ---------- Choix de la photo ---------- */
const ouvrirPhoto = v => {
  S = {genre: 'photo', id: v.id, trouvees: []};
  $('dlg').innerHTML = `<form id="f-photo" class="photo"><div class="tt"><h2 id="dlgt">Photo de ${esc(nomV(v))}</h2><button type="button" class="rond" data-do="fermer" aria-label="Fermer">${ic('<path d="M6 6l12 12M18 6 6 18"/>')}</button></div>${actif() ? `<label class="btn large">${ic(I.photo)}Choisir ma propre photo<input type="file" id="ph-fichier" accept="image/*"></label>` : '<p class="carte dim">Connectez-vous dans « Mon compte » pour mettre votre propre photo.</p>'}<div><h3>Ou une photo du même modèle</h3><div class="recherche">${ic('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', 22)}<input id="ph-q" type="search" enterkeyhint="search" aria-label="Marque, modèle, année" placeholder="Marque, modèle, année" value="${esc(Ph.requete(v))}"></div></div><p id="ph-etat" role="status"></p><div class="grille" id="ph-res"></div><button type="button" class="lien" data-do="phdessin">Utiliser le dessin</button><p class="credit">Photos libres de droits d’auteurs cités, sur Wikimedia Commons.</p></form>`;
  if (!$('dlg').open) $('dlg').showModal();
  if (Ph.requete(v)) chercherPhotos();
};
const chercherPhotos = async () => {
  const q = $('ph-q').value.trim(), s = S; if (!q) return;
  $('ph-etat').textContent = 'Recherche…'; $('ph-res').innerHTML = '';
  try {
    const l = await Ph.chercher(q); if (S !== s || $('ph-q').value.trim() !== q) return;
    s.trouvees = l; $('ph-etat').textContent = l.length ? '' : 'Aucune photo trouvée. Essayez avec la marque et le modèle seulement.';
    $('ph-res').innerHTML = l.map((x, i) => `<button type="button" data-do="phchoix" data-i="${i}" aria-label="${esc(x.t)}"><img src="${esc(Ph.petite(x.u))}" referrerpolicy="no-referrer" loading="lazy" alt=""><span>${esc([x.a, x.l].filter(Boolean).join(', '))}</span></button>`).join('');
  } catch { if (S === s) $('ph-etat').textContent = 'La photothèque ne répond pas. Réessayez dans un instant.'; }
};
const mettrePhoto = async photo => {
  if (occupe) return; occupe = true;
  const id = S.id, avant = parId('vehicules', id)?.photo?.id;
  try { await db.update('vehicules/' + id, {photo}); if (avant && avant !== photo.id) assets.delete(avant).catch(() => {}); occupe = false; fermer(); toast('Photo changée.'); }
  catch (e) { occupe = false; $('ph-etat').textContent = messageErreur(e); }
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
    if (!S.id) location.hash = 'v-' + id;
  },
  async releve() {
    const vehiculeId = S.base.vehiculeId || exige('x-vehiculeId', 'Choisissez un véhicule.');
    const km = nombre('x-km', 'Kilométrage', true); if (km == null) throw {champ: 'x-km', message: 'Indiquez le kilométrage.'};
    await ecrire('releves', S.id || (S.nouvelId ||= uid()), {vehiculeId, km, date: exige('x-date', 'Indiquez la date.'), cree: S.base.cree || Date.now()});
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
  async vehicule(id) { for (const e of D.entretiens.filter(e => e.vehiculeId === id)) await effacerEntretien(e); for (const r of D.releves.filter(r => r.vehiculeId === id)) await db.delete('releves/' + r.id); for (const p of D.planifies.filter(p => p.vehiculeId === id)) await db.delete('planifies/' + p.id); const ph = parId('vehicules', id)?.photo?.id; await db.delete('vehicules/' + id); if (ph) try { await assets.delete(ph); } catch {} location.hash = 'vehicules'; },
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
  km: () => { const act = D.vehicules.filter(v => !v.archive); act.length === 1 ? ouvrir('releve', {vehiculeId: act[0].id}) : ouvrir('releve', {choix: true}); },
  filtre: d => { F[d.c] = d.id; rendre(); },
  photo: d => ouvrirPhoto(parId('vehicules', d.id)),
  phchoix: async d => { const x = S.trouvees[d.i]; await mettrePhoto({u: x.u, p: x.p, a: x.a, l: x.l}); },
  phdessin: () => mettrePhoto({dessin: true}),
  voirg: d => { Object.assign(F, {q: '', v: '', type: '', par: d.id}); location.hash = 'entretiens'; },
  csv,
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
  if (ev.target.closest('#cherche')) setTimeout(() => $('f-q')?.focus(), 30);
  const b = ev.target.closest('[data-do]'); if (!b || (occupe && $('dlg').contains(b))) return;
  actions[b.dataset.do](b.dataset, b);
});
document.addEventListener('toggle', ev => { const id = ev.target.dataset?.id; if (id && ev.target.matches('details')) ev.target.open ? ouverts.add(id) : ouverts.delete(id); }, true);
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.f) { F[t.dataset.f] = t.value; if (t.tagName === 'SELECT') t.classList.toggle('on', !!t.value); $('liste').innerHTML = listes[route()[0]](); }
  if (t.dataset.p) S.pieces[t.dataset.i][t.dataset.p] = t.value;
  if (S && S.genre !== 'photo') S.modifie = true;
  if (t.id !== 'x-fichiers') majForm();
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'x-type' || ev.target.id === 'x-date') { majRevision(); }
  if (ev.target.id === 'c-import') { const f = ev.target.files[0]; ev.target.value = ''; if (f) auCompte(null, async () => { const n = await P.importer(f, avancement); if ($('c-etat')) $('c-etat').textContent = ''; toast(n ? `${pl(n, 'fiche')} importée${n > 1 ? 's' : ''}.` : 'Toutes ces fiches étaient déjà là.'); }); return; }
  if (ev.target.id === 'ph-fichier') { const f = ev.target.files[0]; ev.target.value = ''; if (f) (async () => { const s = S; $('ph-etat').textContent = 'Envoi de la photo…'; try { const id = await Ph.envoyer(f); if (S === s) await mettrePhoto({id}); else assets.delete(id).catch(() => {}); } catch (e) { if (S === s) $('ph-etat').textContent = messageErreur(e); } })(); return; }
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
  if (ev.target.id === 'f-photo') { $('ph-q').blur(); return chercherPhotos(); }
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
