/* Carask : écrans et formulaires. Les données et le compte sont dans plateforme.js. */
import * as P from './plateforme.js';
import * as Ph from './photos.js';
import {scene as dessin} from './dessin.js';
import {D, REVISION, CT, ELEMENTS, PRINCIPAUX, jour, versDate, plat, anneeDe, ajoute, ecart, parId, recents, cout, relevesDe, kmDe, controle, rappels, jauges, elementsDe, intervalle, devine, faits, plein, frais, conso, coutKm, dernierPrix, trajet, suivante, renouveler, instant, alertesAFaire, plansFaits} from './calculs.js';
import {dossier, jpeg} from './pdf.js';
import {lireFichier, analyser} from './facture.js';
import * as Camp from './campagnes.js';
import * as Cat from './catalogue.js';
import * as Carb from './carburants.js';
import * as Pcs from './pieces.js';
import * as Iti from './itineraire.js';
import * as Robots from './robots.js';

/* ---------- Outils ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => 'abcdefghijklmnopqrstuvwxyz234567'[n % 32]).join('');
const fdate = s => s ? versDate(s).toLocaleDateString('fr-FR', {day:'numeric', month:'short', year:'numeric'}) : '';
const fnum = n => Number(n).toLocaleString('fr-FR');
const fkm = n => n == null ? '' : fnum(n) + ' km';
const feur = n => Number(n).toLocaleString('fr-FR', {style:'currency', currency:'EUR'});
const lire = s => { const t = String(s ?? '').replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) && n >= 0 ? n : NaN; };
const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let tt; const toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 5000); };

/* ---------- Données ---------- */
const {db, factures: assets, infos} = P;
const actif = () => !!P.compte();
const TYPES = [REVISION, 'Réparation', CT, 'Nettoyage véhicule', 'Autre'];
const ECHEANCES = ['Assurance', 'Crédit ou location', 'Vignette', 'Stationnement', 'Autre échéance'];
const REPETE = [['0', 'Une seule fois'], ['1', 'Tous les mois'], ['3', 'Tous les 3 mois'], ['6', 'Tous les 6 mois'], ['12', 'Tous les ans']];
const PREVENIR = [['', 'Ne pas m’alerter'], ['3', '3 jours avant'], ['7', '7 jours avant'], ['15', '15 jours avant'], ['30', '30 jours avant'], ['60', '2 mois avant']];
/* les anciens types restent valables pour les entretiens déjà enregistrés */
const typesAvec = l => [...new Set([...TYPES, ...l.filter(Boolean)])];
const FORMES = {citadine:'Citadine', berline:'Berline', break:'Break', suv:'SUV ou 4x4', utilitaire:'Utilitaire ou fourgon', moto:'Moto ou scooter'};
const ENERGIES = ['Essence', 'Diesel', 'Hybride', 'Électrique', 'GPL', 'Éthanol E85', 'Autre'];
const nomV = v => v ? v.nom || [v.marque, v.modele].filter(Boolean).join(' ') : 'Véhicule supprimé';
const auteur = e => e.par === 'garage' ? parId('garages', e.garageId)?.nom || 'Garage non précisé' : 'Fait par moi-même';

/* ---------- Images et pictogrammes ---------- */
const ic = (p, t = 24) => `<svg class="ic" viewBox="0 0 24 24" width="${t}" height="${t}" aria-hidden="true">${p}</svg>`;
const I = {
  plus: '<path d="M12 5v14M5 12h14"/>', suite: '<path d="m9 5 7 7-7 7"/>', retour: '<path d="M15 5 8 12l7 7"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', crayon: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>',
  photo: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>', cle: '<path d="M14.500 6.500a4 4 0 0 0-5 5L4 17l3 3 5.500-5.500a4 4 0 0 0 5-5L15 12l-3-3z"/>', goutte: '<path d="M12 3.500c3.500 4.500 6 7 6 10.500a6 6 0 0 1-12 0c0-3.500 2.500-6 6-10.500z"/><path d="M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500"/>',
  bouclier: '<path d="M12 3.500 19 6v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z"/><path d="m9 12 2.200 2.200L15 10"/>', eclat: '<path d="M11 4c.8 4.500 2 5.700 6.500 6.500C13 11.300 11.800 12.500 11 17c-.8-4.500-2-5.700-6.500-6.500C9 9.700 10.200 8.500 11 4zM18 15c.4 2 1 2.600 3 3-2 .4-2.600 1-3 3-.4-2-1-2.600-3-3 2-.4 2.600-1 3-3z"/>',
  points: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>', piece: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', compteur: '<path d="M4.500 18a9 9 0 1 1 15 0"/><path d="m12 14 4-5"/>', alerte: '<path d="M12 4 2.800 19.500h18.400z"/><path d="M12 10v4M12 17h.01"/>', pompe: '<path d="M5 20V6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v14M3.500 20h12M5 11h9M14 9l3.500 2.500V17a1.500 1.500 0 0 0 3 0V9L17 6"/>', eclair: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>', euro: '<path d="M18 6.500A7 7 0 1 0 18 17.500M4 10.500h9M4 13.500h8"/>', pneu: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500"/><path d="M12 3.500v5M12 15.500v5M3.500 12h5M15.500 12h5"/>', frein: '<circle cx="12" cy="12" r="5"/><path d="M5 5.500a9.500 9.500 0 0 0 0 13M19 5.500a9.500 9.500 0 0 1 0 13M12 9.500v3M12 15h.01"/>', dossier: '<path d="M6 3.500h8l4.500 4.500v12.500H6zM14 3.500V8h4.500M9 12.500h6M9 16h6"/>', clef: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.500-8.500M16 7l3 3"/>', reglage: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  air: '<path d="M3.500 9.500h11a2.500 2.500 0 1 0-2.500-2.500M3.500 13.500h14.500a2.500 2.500 0 1 1-2.500 2.500M3.500 17.500h7"/>', filtre: '<rect x="3.500" y="6" width="17" height="12" rx="2"/><path d="M7.700 6v12M12 6v12M16.300 6v12"/>', batterie: '<rect x="3.500" y="8" width="17" height="11" rx="2"/><path d="M7 8V5.500M17 8V5.500M6.500 13.500h4M15.500 11.500v4M13.500 13.500h4"/>', distrib: '<circle cx="7" cy="7.500" r="1"/><circle cx="15.500" cy="15" r="2"/><path d="M9.700 4.600a4 4 0 0 0-5.500 5.500l7 8.500a5.500 5.500 0 0 0 7.700-7.600z"/>', liquide: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7c2 2.600 3.300 4 3.300 5.900a3.300 3.300 0 0 1-6.600 0C8.700 11 10 9.600 12 7z"/>', essuie: '<path d="M3 13c5-6 13-6 18 0M12 19 7.500 10.500"/><circle cx="12" cy="19" r="1.200"/>', phare: '<path d="M10 6c-4 0-6 3-6 6s2 6 6 6c1.500-4 1.500-8 0-12zM14.500 8H20M15 12h5.500M14.500 16H20"/>', route: '<path d="M8 20 10.500 4M16 20 13.500 4M12 6v2M12 11v2M12 16v3"/>', video: '<rect x="3.500" y="5.500" width="17" height="13" rx="3"/><path d="m10.500 9.500 4 2.500-4 2.500z"/>', ici: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.500"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>', lieu: '<path d="M12 21c4.500-5 6.500-8 6.500-11a6.500 6.500 0 0 0-13 0c0 3 2 6 6.500 11z"/><circle cx="12" cy="10" r="2.200"/>',
  etoile: '<path d="m12 4 2.400 5 5.500.700-4 3.800 1 5.500-4.900-2.700L7.100 19l1-5.500-4-3.800 5.500-.700z"/>',
  agenda: '<rect x="3.500" y="5" width="17" height="15" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4"/>'
};
const GENRE = {[REVISION]: ['goutte', 'rev'], Entretien: ['goutte', 'rev'], 'Réparation': ['cle', 'rep'], 'Contrôle technique': ['bouclier', 'ct'], 'Nettoyage véhicule': ['eclat', 'net'], ...Object.fromEntries(ECHEANCES.map(t => [t, ['euro', 'ech']]))};
const tuile = t => { const [p, c] = GENRE[t] || ['points', 'aut']; return `<span class="tuile ${c}">${ic(I[p], 28)}</span>`; };
/* photo du véhicule, posée sur le dessin qui reste visible si elle ne se charge pas */
const image = (v, petit) => { const p = Ph.photo(v); return `<span class="im">${p && !casse.has(p.src) ? '' : dessin(v)}${p && !casse.has(p.src) ? `<img src="${esc(petit ? Ph.petite(p.src) : p.src)}" data-src="${esc(p.src)}" alt="" ${p.p ? `referrerpolicy="no-referrer" ${direct.has(p.src) ? '' : 'crossorigin="anonymous"'}` : ''}>` : ''}</span>`; };
/* une photo qui échoue est redemandée sans CORS (elle n'est alors pas gardée hors connexion), puis abandonnée */
const casse = new Set(), direct = new Set();
document.addEventListener('error', ev => { const t = ev.target, s = t.dataset?.src; if (!s) return; if (t.crossOrigin && !direct.has(s)) direct.add(s); else casse.add(s); rendre(); }, true);
const plaque = v => v.immat ? `<span class="plaque"><span>${esc(v.immat)}</span></span>` : '';
const age = v => { const c = v.dateCirc || v.dateFab; if (!c) return ''; const m = (Date.now() - versDate(c)) / 2629746e3; return m < 0 ? '' : m < 24 ? pl(Math.floor(m), 'mois').replace('moiss', 'mois') : pl(Math.floor(m / 12), 'an'); };
const duree = j => j < 60 ? pl(j, 'jour') : j < 730 ? `${Math.round(j / 30.4)} mois` : `${Math.floor(j / 365)} ans`;
const dans = j => j < 0 ? `En retard de ${duree(-j)}` : j === 0 ? 'Aujourd’hui' : j === 1 ? 'Demain' : `Dans ${duree(j)}`;
/* échéance la plus proche, en mots */
const delai = ({e, jours, reste}) => e.enCours ? 'Dès maintenant' : e.prochainDate && (reste === Infinity || jours < 0 || reste > 0) ? dans(jours) : reste <= 0 ? `Dépassé de ${fkm(-reste)}` : `Dans ${fkm(reste)}`;
const annee = () => jour().slice(0, 4);
const depense = (l, a) => l.filter(e => !a || (e.date || '').startsWith(a)).reduce((s, e) => s + cout(e), 0);
const somme = l => l.reduce((s, x) => s + x.s, 0);
const odometre = n => `<b class="odo">${[...fnum(n)].map(c => /\d/.test(c) ? `<i>${c}</i>` : ' ').join('')} <u>km</u></b>`;
const nums = l => `<div class="nums">${l.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div>`;
const tt2 = (t, lien = '') => `<div class="tt"><h2>${t}</h2>${lien}</div>`;

/* ---------- Morceaux de page ---------- */
const ouverts = new Set();
const repli = (id, titre, corps) => `<details class="repli" data-id="${id}" ${ouverts.has(id) ? 'open' : ''}><summary>${titre}${ic(I.suite, 18)}</summary>${corps}</details>`;
const ligne = (e, avecV) => {
  const v = parId('vehicules', e.vehiculeId), c = cout(e), nf = (e.factures || []).length;
  const sous = [avecV && nomV(v), fkm(e.km), auteur(e), nf && pl(nf, 'facture')].filter(Boolean).map(esc).join('\u00a0· ');
  const pieces = (e.pieces || []).length ? `<table><thead><tr><th>Pièce</th><th>Référence</th><th class="n">Qté</th><th class="n">Prix unit.</th></tr></thead><tbody>${e.pieces.map(p => `<tr><td>${esc(p.nom)}</td><td>${esc(p.ref)}</td><td class="n">${fnum(p.qte ?? 1)}</td><td class="n">${p.prix != null ? feur(p.prix) : ''}</td></tr>`).join('')}</tbody></table>` : '';
  const res = e.type === CT && {ok: 'Résultat favorable', cv: 'Contre-visite demandée'}[e.ctRes];
  const proch = [e.prochainDate && 'le ' + fdate(e.prochainDate), e.prochainKm != null && 'à ' + fkm(e.prochainKm)].filter(Boolean).join(' ou ');
  return `<details class="ligne" data-id="${esc(e.id)}" ${ouverts.has(e.id) ? 'open' : ''}><summary>${tuile(e.type)}<span class="mi"><time>${fdate(e.date)}</time><b>${esc(e.titre)}</b><span class="sous">${sous}</span></span><span class="prix">${c ? feur(c) : ''}</span></summary>
  <div class="plus">${e.notes ? `<p class="note">${esc(e.notes)}</p>` : ''}${pieces}${e.mainOeuvre ? `<p>Main-d’œuvre : ${feur(e.mainOeuvre)}</p>` : ''}${res ? `<p>${res}</p>` : ''}${proch ? `<p>À refaire ${proch}${e.rappelFait ? ' (rappel clos)' : ''}</p>` : ''}
  ${nf ? `<div class="docs">${e.factures.map(lienFacture).join('')}</div>` : ''}<div class="actions"><button class="btn alt" data-do="entretien" data-id="${esc(e.id)}">Modifier</button></div></div></details>`;
};
const lienFacture = f => `<button type="button" class="lien" data-do="facture" data-id="${esc(f.id)}">${esc(f.nom)}</button>`;
const vide = (t, bouton = '') => `<div class="vide"><p>${t}</p>${bouton}</div>`;
const lignes = (l, avecV) => `<div class="liste">${l.map(e => ligne(e, avecV)).join('')}</div>`;
/* véhicule d'un rappel ; celui des pneus hiver vaut pour toutes les voitures */
const nomR = e => (e.vs || [parId('vehicules', e.vehiculeId)]).map(nomV).join(', ');
const quandAlerte = p => versDate(p.alerte).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short', ...(p.alerte.slice(0, 4) === (p.prochainDate || '').slice(0, 4) ? {} : {year: 'numeric'})}) + (p.heure && p.heure !== '09:00' ? ` à ${p.heure.replace(':', '\u00a0h\u00a0')}` : '');
const cocher = e => e.tacite ? '' : `<button class="ck" data-do="${e.ech ? 'echfait' : e.plan ? 'planfait' : e.hiver ? 'hiverfait' : e.ct ? 'ctfait' : 'refait'}" data-id="${esc(e.id)}" aria-label="C’est fait : ${esc(e.titre)}">${ic(I.ok)}</button>`;
const blocRappels = (l, avecV) => `<div class="liste">${l.map(r => {
  const {e, etat} = r, d = e.prochainDate && versDate(e.prochainDate);
  const sous = [avecV && nomR(e), e.prochainKm != null && 'à ' + fkm(e.prochainKm), e.ech && e.montant != null && feur(e.montant), e.tacite && 'renouvelée automatiquement', e.plan && e.alerte && 'alerte le ' + quandAlerte(e), e.ct && 'date limite', e.dit].filter(Boolean).map(esc).join('\u00a0· ');
  return `<div class="row"><span class="date${etat ? '' : ' tard'}">${d ? `<b>${d.getDate()}</b>${d.toLocaleDateString('fr-FR', {month: 'short'})}<small>${d.getFullYear()}</small>` : ic(I.compteur, 30)}</span><div class="mi"><span class="when${etat ? '' : ' bad'}">${delai(r)}</span><b>${esc(e.titre)}</b><span class="sous">${sous}</span>${e.plan && e.notes ? `<span class="sous note">${esc(e.notes)}</span>` : ''}${e.ct ? `<button class="lien" data-do="vehicule" data-id="${esc(e.vehiculeId)}">Corriger la date</button>` : `<button class="lien" data-do="${e.ech ? 'ech' : e.plan ? 'plan' : e.hiver ? 'hiveroff' : 'clore'}" data-id="${esc(e.id)}">${e.plan ? 'Modifier' : 'Ne plus rappeler'}</button>`}</div>${cocher(e)}</div>`;
}).join('')}</div>`;

/* ---------- Jauges et graphiques ---------- */
const MOTS = ['À faire', 'Bientôt', 'Bon'], TEINTE = ['ko', 'moy', 'bon'], PICTO = {huile: 'goutte', pneus: 'pneu', freins: 'frein', liqFrein: 'liquide', filtreAir: 'air', habitacle: 'filtre', filtreGazole: 'pompe', batterie: 'batterie', distrib: 'distrib', ct: 'bouclier'};
const etatJ = j => j.inconnu ? 'À noter' : j.k === 'ct' && !j.etat ? 'Dépassé' : MOTS[j.etat];
const detailJ = j => j.inconnu ? (j.k === 'ct' ? 'Notez le dernier contrôle' : j.sansKm ? 'Kilométrage manquant' : 'Notez le dernier changement') : j.km != null ? (j.km > 0 ? `Encore ${fkm(Math.round(j.km / 100) * 100)}` : `Dépassé de ${fkm(-j.km)}`) : j.jours < 0 ? `Dépassé de ${duree(-j.jours)}` : `Encore ${duree(j.jours)}`;
const jauge = (j, v) => {
  const t = 2 * Math.PI * 26 * .75, plein = j.inconnu ? 0 : Math.max(.04, j.reste);
  return `<button class="jauge ${j.inconnu ? 'nc' : TEINTE[j.etat]}" data-do="jauge" data-k="${j.k}" data-id="${esc(v.id)}"><span class="cadran"><svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(135 32 32)"><circle class="fond" cx="32" cy="32" r="26" stroke-dasharray="${t} 999"/>${j.inconnu ? '' : `<circle class="val" cx="32" cy="32" r="26" stroke-dasharray="${plein * t} 999"/>`}</g></svg>${ic(I[PICTO[j.k]], 26)}</span><b>${j.nom}</b><span class="et">${etatJ(j)}</span><span class="sous">${detailJ(j)}</span></button>`;
};
/* sur la carte d'accueil : au plus quatre jauges, les pièces les plus usées d'abord */
const minis = v => { const t = jauges(v).filter(j => !j.inconnu), g = [...t].sort((a, b) => a.etat - b.etat || PRINCIPAUX.includes(b.k) - PRINCIPAUX.includes(a.k) || a.reste - b.reste).slice(0, 4), l = t.filter(j => g.includes(j)); return l.length ? `<span class="minis" role="img" aria-label="${esc(l.map(j => `${j.nom} : ${etatJ(j)}`).join(', '))}">${l.map(j => `<span class="${TEINTE[j.etat]}">${ic(I[PICTO[j.k]], 18)}<i><u style="width:${Math.max(6, j.reste * 100)}%"></u></i></span>`).join('')}</span>` : ''; };
const blocJauges = v => {
  const l = jauges(v), vues = l.filter(j => !j.inconnu || PRINCIPAUX.includes(j.k)), reste = l.filter(j => !vues.includes(j));
  return `<div class="jauges">${vues.map(j => jauge(j, v)).join('')}</div>${reste.length ? repli('anoter', 'Suivre d’autres pièces', `<div class="anoter"><p class="dim">Notez leur dernier changement pour avoir leur jauge.</p><div>${reste.map(j => `<button class="chip" data-do="jauge" data-k="${j.k}" data-id="${esc(v.id)}">${ic(I[PICTO[j.k]], 20)}${j.nom}</button>`).join('')}</div></div>`) : ''}`;
};
const fond = p => `--photo:url(images/${p}.webp)`;
/* sur la fiche, les vidéos du modèle */
const videos = v => 'https://www.youtube.com/results?' + new URLSearchParams({search_query: ['entretien', v.marque, v.modele, anneeDe(v), 'tutoriel'].filter(Boolean).join(' ')});
const blocVideos = v => v.marque && v.modele ? `<div class="liste"><a class="row" href="${esc(videos(v))}" target="_blank" rel="noopener noreferrer"><span class="tuile rev">${ic(I.video, 28)}</span><div class="mi"><b>Tutoriels vidéo</b><span class="sous">Recherche YouTube pour ${esc([v.marque, v.modele, anneeDe(v)].filter(Boolean).join(' '))}</span></div>${ic(I.suite)}</a></div>` : '';
/* courbe du kilométrage : un point par relevé, valeur affichée en touchant */
const courbe = id => {
  const l = relevesDe(id).filter(r => r.date).reverse().filter((r, i, t) => !i || r.date !== t[i - 1].date || r.km !== t[i - 1].km); if (l.length < 2 || l[0].date === l.at(-1).date) return '';
  const W = 360, H = 200, g = 4, d = 6, h = 18, b = 26, total = ecart(l[0].date, l.at(-1).date), kms = l.map(r => r.km), haut = Math.max(...kms), bas = Math.min(...kms);
  const brut = (haut - bas || 1000) / 3, p10 = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 5, 10].map(x => x * p10).find(x => x >= brut), y0 = Math.floor(bas / pas) * pas, y1 = Math.max(y0 + pas, Math.ceil(haut / pas) * pas);
  const X = r => g + ecart(l[0].date, r.date) / total * (W - g - d), Y = k => H - b - (k - y0) / (y1 - y0) * (H - b - h), pts = l.map(r => [X(r), Y(r.km)].map(n => +n.toFixed(1)));
  const lignes = []; for (let k = y0; k <= y1; k += pas) lignes.push(`<path class="gr" d="M${g} ${Y(k)}H${W - d}"/><text x="${g}" y="${Y(k) - 6}">${fnum(k)}</text>`);
  const court = s => versDate(s).toLocaleDateString('fr-FR', {month: 'short', year: 'numeric'});
  return `<figure class="carte graphe" data-points="${esc(JSON.stringify(l.map((r, i) => [...pts[i], fdate(r.date), fkm(r.km)])))}"><figcaption>Kilométrage</figcaption><div class="zone"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="De ${fkm(l[0].km)} le ${fdate(l[0].date)} à ${fkm(l.at(-1).km)} le ${fdate(l.at(-1).date)}">${lignes.join('')}<path class="aire" d="M${pts.map(p => p.join(' ')).join('L')}L${pts.at(-1)[0]} ${H - b}L${pts[0][0]} ${H - b}Z"/><path class="trace" d="M${pts.map(p => p.join(' ')).join('L')}"/>${pts.length < 25 ? pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4"/>`).join('') : ''}<path class="rep" d="" hidden/><circle class="vise" r="7" hidden/><text x="${g}" y="${H - 7}">${court(l[0].date)}</text><text x="${W - d}" y="${H - 7}" text-anchor="end">${court(l.at(-1).date)}</text></svg><span class="bulle" hidden></span></div></figure>`;
};
const CATS = [['entretien', 'Entretien'], ['energie', 'Carburant et recharges'], ['ech', 'Assurance et échéances']];
const blocDepenses = ids => {
  const l = frais(ids); if (!l.length) return '';
  const an = [...new Set(l.map(f => (f.date || '').slice(0, 4)))].sort().reverse(), par = an.map(a => { const x = l.filter(f => (f.date || '').startsWith(a)); return {a, t: somme(x), c: CATS.map(([k]) => somme(x.filter(f => f.cat === k)))}; }), max = Math.max(...par.map(x => x.t));
  const vus = CATS.map(([k]) => l.some(f => f.cat === k)), types = [...new Set(l.map(f => f.type || 'Autre'))].map(t => [t, somme(l.filter(f => (f.type || 'Autre') === t))]).sort((a, b) => b[1] - a[1]), mt = types[0][1];
  return `${chiffres(ids)}
  <div class="carte graphe"><h3>Par année</h3>${vus.filter(Boolean).length > 1 ? `<div class="leg">${CATS.map(([k, n], i) => vus[i] ? `<span><i class="s${i}"></i>${n}</span>` : '').join('')}</div>` : ''}${par.map(x => `<details class="an"><summary class="h"><span>${esc(x.a)}</span><span class="pile">${x.c.map((s, i) => s ? `<i class="s${i}" style="width:${s / max * 100}%"></i>` : '').join('')}</span><span>${feur(x.t)}</span></summary><dl>${x.c.map((s, i) => s ? `<div><dt>${CATS[i][1]}</dt><dd>${feur(s)}</dd></div>` : '').join('')}</dl></details>`).join('')}</div>
  ${types.length > 1 ? `<div class="carte graphe"><h3>Par type</h3>${types.map(([t, s]) => `<div class="type"><span>${esc(t)}</span><b>${feur(s)}</b><span class="pile"><i class="s0" style="width:${Math.max(1, s / mt * 100)}%"></i></span></div>`).join('')}</div>` : ''}`;
};
const chiffres = ids => { const l = frais(ids), ck = ids?.length === 1 && coutKm(ids[0]); return nums([['en ' + annee(), feur(somme(l.filter(f => (f.date || '').startsWith(annee()))))], ['depuis le début', feur(somme(l))], ...(ck ? [['par kilomètre, d’après vos saisies', feur(ck)]] : [])]); };
const blocConso = v => {
  const c = conso(v.id), l = recents(D.releves.filter(r => r.vehiculeId === v.id && plein(r))); if (!l.length) return '';
  const f = n => n.toLocaleString('fr-FR', {maximumFractionDigits: 1});
  return `<section class="pile-s">${tt2('Pleins et recharges', `<button class="lien" data-do="plein" data-v="${esc(v.id)}">Ajouter</button>`)}${c.map(x => x.moyenne ? nums([[`${x.u} aux 100 km en moyenne`, f(x.moyenne)], [`${x.u} aux 100 km au dernier plein`, f(x.derniere)]]) : `<p class="dim">La consommation (${x.u}) s’affichera après deux pleins complets.</p>`).join('')}<div class="carte liens-l">${l.slice(0, F.pleins ? undefined : 3).map(r => `<button class="rel" data-do="plein" data-id="${esc(r.id)}" aria-label="Modifier le plein du ${fdate(r.date)}"><span>${fdate(r.date)}<small>${[fkm(r.km), `${fnum(r.qte)} ${r.unite || 'L'}`, r.prix && r.qte ? `${(r.prix / r.qte).toLocaleString('fr-FR', {minimumFractionDigits: 3, maximumFractionDigits: 3})} €/${r.unite || 'L'}` : ''].filter(Boolean).join('\u00a0· ')}</small></span><b>${r.prix != null ? feur(r.prix) : ''}</b>${ic(I.suite, 18)}</button>`).join('')}</div>${l.length > 3 && !F.pleins ? '<button class="lien" data-do="toutpleins">Voir tous les pleins</button>' : ''}</section>`;
};
/* prélèvements sans alerte : les autres échéances sont déjà dans « À prévoir » */
const blocEch = v => {
  const l = D.planifies.filter(p => p.ech && !p.fait && p.vehiculeId === v.id && (v.archive || p.tacite && !p.quand)).sort((a, b) => a.date.localeCompare(b.date)); if (!l.length) return '';
  return `<section>${tt2(v.archive ? 'Assurance et échéances' : 'Prélèvements automatiques', `<button class="lien" data-do="ech" data-v="${esc(v.id)}">Ajouter</button>`)}<div class="carte liens-l">${l.map(p => `<button class="rel" data-do="ech" data-id="${esc(p.id)}"><span>${esc(p.titre)}<small>${[fdate(p.date), (REPETE.find(r => r[0] === String(p.mois || 0)) || REPETE[0])[1].toLowerCase()].join('\u00a0· ')}</small></span><b>${p.montant != null ? feur(p.montant) : ''}</b>${ic(I.suite, 18)}</button>`).join('')}</div></section>`;
};
/* ---------- Papiers : photos ou PDF, rangés avec les factures dans l'espace privé du compte ---------- */
/* le permis est à la personne : rangé dans un seul véhicule, montré dans tous. « Autre papier » n'est plus proposé, mais ce qui y est rangé reste visible. */
const PERMIS = 'Permis de conduire', PAPIERS = ['Carte grise', 'Assurance', PERMIS], ANCIEN = 'Autre papier';
let envoiPapier = '';
const blocPapiers = v => {
  const l = [...(v.papiers || []).filter(p => p.genre !== PERMIS).map(p => ({...p, v: v.id})), ...D.vehicules.flatMap(x => (x.papiers || []).filter(p => p.genre === PERMIS).map(p => ({...p, v: x.id})))]; if (!actif() && !l.length) return P.enLigne ? `<section>${tt2('Papiers')}<div class="carte"><p class="dim">Avec un compte, gardez ici une photo de la carte grise, de l’assurance et du permis.</p><a class="lien" href="#compte">Se connecter</a></div></section>` : '';
  return `<section>${tt2('Papiers')}<div class="carte papiers">${[...PAPIERS, ...(l.some(p => p.genre === ANCIEN) ? [ANCIEN] : [])].map(g => { const x = l.filter(p => p.genre === g), cle = v.id + g; return `<div class="pap"><b>${g}</b>${g === ANCIEN ? '' : `<label class="lien">${envoiPapier === cle ? 'Envoi…' : 'Ajouter'}<input type="file" data-papier="${g}" data-id="${esc(v.id)}" multiple accept="application/pdf,image/*" aria-label="Ajouter : ${g}" ${envoiPapier ? 'disabled' : ''}></label>`}${x.length ? `<div class="docs">${x.map((p, i) => `<span><button type="button" class="lien" data-do="facture" data-id="${esc(p.id)}" aria-label="Ouvrir : ${g}${x.length > 1 ? `, ${i + 1}` : ''}">${x.length > 1 ? `Ouvrir ${i + 1}` : 'Ouvrir'}</button><button type="button" data-do="otepapier" data-v="${esc(p.v)}" data-id="${esc(p.id)}">Retirer</button></span>`).join('')}</div>` : ''}</div>`; }).join('')}</div></section>`;
};
const ajouterPapiers = async (id, genre, l) => {
  if (envoiPapier || !l.length) return; envoiPapier = id + genre; rendre();
  try { for (const f of l) { const g = await Ph.alleger(f), r = await assets.upload(g), v = parId('vehicules', id); if (!v) { await assets.delete(r.id); break; } await db.update('vehicules/' + id, {papiers: [...(v.papiers || []), {id: r.id, nom: g.name, genre}]}); } toast('Papier enregistré.'); }
  catch (e) { toast(messageErreur(e)); }
  envoiPapier = ''; rendre();
};
/* ---------- Rappels constructeur ---------- */
const blocCampagnes = v => {
  if (v.archive) return '';
  const c = Camp.campagnes(v), n = c.liste.length, tete = tt2('Rappels constructeur', n && c.fiable ? `<span class="dim">${n} à vérifier</span>` : '');
  if (c.attente || c.echec) return `<section>${tete}<p class="dim">${c.echec ? 'La base officielle ne répond pas pour l’instant.' : 'Recherche dans la base officielle…'}</p></section>`;
  if (c.manque || !c.fiable) return `<section>${tete}${vide(c.manque ? 'Remplissez la marque et le modèle pour chercher les rappels de sécurité.' : 'Ajoutez l’année ou la date de 1re immatriculation pour savoir quels rappels de sécurité peuvent concerner ce véhicule.', `<button class="btn alt" data-do="vehicule" data-id="${esc(v.id)}">Compléter la fiche</button>`)}</section>`;
  if (!n) return `<section>${tete}<div class="carte"><p>Aucun rappel ${c.traitees ? 'restant ' : ''}trouvé pour ce modèle et cette date dans la base européenne.</p></div></section>`;
  const l = F.campagnes ? c.liste : c.liste.slice(0, 3);
  return `<section>${tete}<p class="dim intro-s">Ils peuvent concerner votre véhicule, sans certitude. Un concessionnaire ${esc(v.marque)} vérifie avec le numéro de série, et la réparation d’un rappel est en principe gratuite.</p><div class="liste">${l.map(x => `<details class="ligne" data-id="c-${esc(x.n)}" ${ouverts.has('c-' + x.n) ? 'open' : ''}><summary><span class="tuile alerte">${ic(I.alerte, 28)}</span><span class="mi"><time>${fdate(x.d)}</time><b>${esc(x.nom)}</b><span class="sous court">${esc(x.t)}</span></span></summary><div class="plus"><p>${esc(x.t)}</p><p class="dim">${[x.p ? `Fabriqués ${x.p[0] ? `du ${new Date(x.p[0]).toLocaleDateString('fr-FR')} au` : 'avant le'} ${new Date(x.p[1]).toLocaleDateString('fr-FR')}` : 'Dates de fabrication non précisées', x.code && `code du rappel : ${esc(x.code)}`].filter(Boolean).join('\u00a0· ')}</p>${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">Voir l’alerte officielle ${esc(x.n)}</a>` : ''}<div class="actions"><button class="btn alt" data-do="campagne" data-id="${esc(v.id)}" data-n="${esc(x.n)}" data-r="fait">Déjà réparé</button><button class="btn alt" data-do="campagne" data-id="${esc(v.id)}" data-n="${esc(x.n)}" data-r="non">Pas concerné</button></div></div></details>`).join('')}</div>${n > 3 && !F.campagnes ? `<button class="lien" data-do="toutescampagnes">Voir les ${n} rappels</button>` : ''}<p class="credit">Source : Safety Gate, Commission européenne. Textes traduits automatiquement.</p></section>`;
};
/* ---------- Bande d'alerte ---------- */
/* en haut de chaque page : les rappels dont l'alerte est passée, puis les rappels constructeur. « Plus tard » la cache jusqu'au lendemain. Un rappel constructeur déjà vu (`rcVus` du véhicule) reste sur la fiche mais ne revient pas ici. */
const Bande = {ouverte: false};
const reportes = () => { try { const x = JSON.parse(localStorage.getItem('al-tard')) || {}; return x.le === jour() ? x.ids : []; } catch { return []; } };
const alertesVues = () => {
  const ici = new Date().toISOString(), non = reportes(), act = D.vehicules.filter(v => !v.archive);
  /* mêmes dates que les notifications : voir alertesAFaire dans calculs.js */
  const km = r => { const a = parId('alertes', `auto-${r.e.id}-km`); return a ? a.quand <= ici : r.reste <= 1500; };
  const l = rappels().filter(r => r.e.hiver || !r.etat || (r.e.plan ? r.e.quand && r.e.quand <= ici : r.jours <= (r.e.titre === 'Contre-visite' ? 14 : 30) || km(r))).map(r => ({id: r.e.id, tard: !r.etat, picto: r.e.hiver ? 'pneu' : (GENRE[r.e.type] || ['agenda'])[0], t: r.e.titre, d: r.e.enCours ? '' : r.e.prochainDate && r.jours >= 0 ? `avant le ${versDate(r.e.prochainDate).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'}).replace(/^1 /, '1er ')}` : delai(r), sous: [nomR(r.e), r.e.dit].filter(Boolean).join('\u00a0· '), fait: r.e.ech ? 'echfait' : r.e.plan ? 'planfait' : r.e.hiver ? 'hiverfait' : r.e.ct ? 'ctfait' : 'refait'}));
  const k = act.map(v => ({v, c: Camp.campagnes(v)})).map(({v, c}) => ({v, n: c.fiable ? c.liste.filter(x => !v.rcVus?.includes(x.n)).length : 0})).filter(x => x.n).map(({v, n}) => ({id: 'c-' + v.id, picto: 'alerte', t: 'Rappel constructeur', d: 'à vérifier', sous: `${nomV(v)}\u00a0· ${pl(n, 'rappel')}`, v: v.id}));
  return [...l, ...k].filter(x => !non.includes(x.id));
};
const dessineBande = () => {
  const l = alertesVues(), x = l[0], b = $('bande'); b.hidden = !x; if (!x) { Bande.ouverte = false; return; }
  if (Bande.id !== x.id) { Bande.id = x.id; Bande.ouverte = false; }
  b.classList.toggle('tard', !!x.tard);
  b.innerHTML = `<div class="wrap"><button type="button" class="ba" data-do="bande" aria-expanded="${Bande.ouverte}">${ic(I[x.picto], 20)}<span><b>${esc(x.t)}</b> ${esc(x.d)}</span>${l.length > 1 ? `<i>+${l.length - 1}</i>` : ''}${ic(I.suite, 18)}</button>${Bande.ouverte ? `<div class="bo"><p>${esc(x.sous)}</p><div>${x.v ? `<a class="btn" href="#v-${esc(x.v)}" data-vers="campagnes">Voir</a>` : `<button type="button" class="btn" data-do="${x.fait}" data-id="${esc(x.id)}" data-tous="1">${ic(I.ok, 20)}C’est fait !</button>`}${x.v ? `<button type="button" class="btn alt" data-do="rappelsvus" data-id="${esc(x.v)}">C’est vu !</button>` : `<button type="button" class="btn alt" data-do="plustard" data-id="${esc(x.id)}">Plus tard</button>`}</div></div>` : ''}</div>`;
};

/* ---------- Pages ---------- */
/* deux vues d'un même onglet */
const vues = (ici, l) => `<div class="choix bascule vues" role="group" aria-label="Affichage">${l.map(([p, t]) => `<a href="#${p}" ${p === ici ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
const vuesE = ici => vues(ici, [['entretiens', 'Interventions'], ['pieces', 'Pièces']]), vuesT = ici => vues(ici, [['trajet', 'Coût d’un trajet'], ['stations', 'Carburants']]);
const ONGLET = {vehicule: 'vehicules', depenses: 'vehicules', pieces: 'entretiens', stations: 'trajet'};
const F = {q: '', v: '', type: '', par: '', qp: '', vp: '', vd: '', pleins: false, campagnes: false, ov: '', carb: '', rayon: '10', tri: 'prix', ville: '', tde: '', ta: '', tsans: '', tcl: '', tkm: '', tar: '', tc: '', tp: '', tpeage: '', tn: '1', fav: ''};
const chips = (cle, l, tous = true) => `<div class="rail chips" id="chips">${tous ? `<button class="chip${F[cle] ? '' : ' on'}" data-do="filtre" data-c="${cle}" data-id="">Tous</button>` : ''}${l.map(v => `<button class="chip${F[cle] === v.id ? ' on' : ''}" data-do="filtre" data-c="${cle}" data-id="${esc(v.id)}">${image(v, true)}${esc(nomV(v))}</button>`).join('')}</div>`;
const trouve = (q, ...champs) => { const t = plat(champs.join(' ')); return plat(q).split(/\s+/).every(m => t.includes(m)); };
const filtres = () => recents(D.entretiens).filter(e => (!F.v || e.vehiculeId === F.v) && (!F.type || e.type === F.type) && (!F.par || (F.par === 'moi' ? e.par !== 'garage' : F.par === 'garage' ? e.par === 'garage' : e.garageId === F.par)) && trouve(F.q, e.titre, e.notes, e.type, auteur(e), nomV(parId('vehicules', e.vehiculeId)), ...(e.pieces || []).flatMap(p => [p.nom, p.ref])));
/* véhicule des pages stations et trajet */
const outilV = () => { const l = D.vehicules.filter(v => !v.archive); return l.find(v => v.id === F.ov) || l[0]; };
const choixOutil = () => { const l = D.vehicules.filter(v => !v.archive); F.ov = outilV()?.id || ''; return l.length > 1 ? chips('ov', l, false) : ''; };
const carburant = () => F.carb || Carb.pour(outilV());
const fprix = n => n.toLocaleString('fr-FR', {minimumFractionDigits: 3, maximumFractionDigits: 3});
const quandPrix = d => { const j = ecart(d, jour()); return j <= 0 ? 'prix du jour' : j === 1 ? 'prix d’hier' : `prix d’il y a ${j} jours`; };
const listes = {
  stations: () => {
    const {R} = Carb; if (!R.etat) return '<p class="dim">Touchez « Autour de moi » ou écrivez une ville pour voir les stations.</p>';
    if (R.etat === 'attente') return '<p class="dim" role="status">Recherche des stations…</p>';
    if (R.etat === 'erreur') return `<p class="err" role="alert">${esc(R.message)}</p>`;
    if (R.etat === 'choix') return `<section>${tt2('Quelle commune ?')}<div class="opts">${R.choix.map((c, i) => `<button class="opt" data-do="commune" data-i="${i}">${esc(c.nom)} (${esc(c.dep)})</button>`).join('')}</div></section>`;
    const nom = Carb.CARBURANTS.find(c => c[0] === R.carburant)[1], ou = R.lieu.nom ? `autour de ${esc(R.lieu.nom)}` : 'autour de vous';
    if (!R.liste.length) return vide(`Aucun prix récent de ${nom} à moins de ${R.rayon} km ${ou}.${R.rayon < 20 ? ' Essayez une distance plus grande.' : ' Seules les stations de France métropolitaine sont connues.'}`);
    const l = [...R.liste].sort(F.tri === 'km' ? (a, b) => a.km - b.km : (a, b) => a.prix - b.prix || a.km - b.km), bas = Math.min(...l.map(x => x.prix));
    return `${nums([[`€ le litre, au moins cher`, fprix(bas)], ['€ le litre, en moyenne', fprix(Carb.moyenne())]])}<section>${tt2(`${nom} ${ou}`, `<span class="dim">${pl(l.length, 'station')}</span>`)}<div class="liste">${l.map(x => `<a class="row" href="https://www.google.com/maps/dir/?api=1&amp;destination=${x.lat},${x.lon}" target="_blank" rel="noopener noreferrer"><span class="prix-l${x.prix === bas ? ' mieux' : ''}">${fprix(x.prix)}<small>€/L</small></span><div class="mi"><b>${esc(x.enseigne || x.adresse || 'Adresse non précisée')}</b><span class="sous">${[x.enseigne && x.adresse, x.ville, x.km.toLocaleString('fr-FR', {maximumFractionDigits: 1}) + ' km', quandPrix(x.le), x.auto && 'automate 24h/24'].filter(Boolean).map(esc).join('\u00a0· ')}</span></div>${ic(I.suite)}</a>`).join('')}</div>${R.total > 100 ? '<p class="credit">Seules les 100 stations les moins chères sont montrées.</p>' : ''}</section><p class="credit">Touchez une station pour ouvrir l’itinéraire. Distances à vol d’oiseau. Quand l’enseigne n’est pas connue avec certitude, l’adresse la remplace. Prix : <a href="https://data.economie.gouv.fr/explore/dataset/prix-des-carburants-en-france-flux-instantane-v2/" target="_blank" rel="noopener noreferrer">data.economie.gouv.fr</a>, Licence Ouverte 2.0. Enseignes : © les contributeurs d’<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>, ODbL. <a href="enseignes/LICENCE.md" target="_blank" rel="noopener">Sources</a></p>`;
  },
  trajet: () => {
    const v = outilV(), d = trajetDe(v), n = (k, defaut = null) => { const x = lire(F[k]); return x == null ? defaut : x; }, {T} = Iti, r = T.etat === 'ok' ? T.r : null;
    if (T.etat === 'attente') return '<p class="dim" role="status">Calcul de la route, des péages et du prix du carburant…</p>';
    const pe = r && Iti.peages(+classeDe(v)), km = n('tkm', r?.km), c = n('tc', d.c), prix = n('tp', d.prix), peage = n('tpeage', pe ? pe.total : 0), nb = n('tn', 1), err = T.etat === 'erreur' ? `<p class="err" role="alert">${esc(T.message)}</p>` : '';
    const garde = r ? `<button type="button" class="btn alt" data-do="${F.fav ? 'oterfavori' : 'garder'}">${ic(I.etoile, 20)}${F.fav ? 'Retirer des favoris' : 'Garder ce trajet'}</button>` : '';
    if ([km, c, prix, peage, nb].some(Number.isNaN)) return '<p class="err" role="alert">Entrez des nombres valides.</p>';
    if (!km) return err || (T.de && !T.a && F.ta || T.a && !T.de && F.tde ? '<p class="dim">Touchez une adresse dans la liste pour la choisir.</p>' : '');
    if (!c || !prix) return `${err}<p class="dim">Indiquez ${[!c && 'la consommation', !prix && 'le prix'].filter(Boolean).join(' et ')} pour voir le coût.</p>${garde}`;
    const t = trajet(v, {km, retour: F.tar === 'oui', c, prix, peage, n: nb}), q = (x, m = 1) => x.toLocaleString('fr-FR', {maximumFractionDigits: m}), x2 = F.tar === 'oui' ? 2 : 1, est = '<em class="est">estimé</em>';
    const lg = (dt, dd, sous = '') => `<div class="lg"><dt>${dt}${sous ? `<small>${sous}</small>` : ''}</dt><dd>${dd}</dd></div>`, duree = m => { const h = Math.floor(m / 60), x = Math.round(m % 60); return h ? `${h} h${x ? ' ' + String(x).padStart(2, '0') : ''}` : `${x} min`; };
    const main = k => F[k].trim() ? 'corrigé par vous' : '', etr = pe?.etranger.filter(x => x.km > 1 && Iti.PAYS[x.c]).map(x => Iti.PAYS[x.c]) || [], vig = pe?.vignettes.map(x => Iti.PAYS[x]) || [];
    const notes = r ? [r.secours && 'Le service qui connaît les péages ne répond pas : la distance vient de l’IGN et les péages ne sont pas comptés. Réessayez plus tard, ou écrivez leur montant plus bas.', !r.secours && !pe && 'Les péages n’ont pas pu être calculés. Réessayez, ou écrivez leur montant plus bas.', pe?.inconnus && `${pl(pe.inconnus, 'péage')} au prix inconnu sur la route : non compté${pe.inconnus > 1 ? 's' : ''}.`, etr.length && `Péages non comptés hors de France : ${etr.join(', ')}. Ajoutez-les plus bas si vous connaissez leur montant.`, vig.length && `Vignette d’autoroute à prévoir, non comptée : ${vig.join(', ')}.`, r.bac && 'La route prend un ferry ou un train : son billet n’est pas compté.'].filter(Boolean) : [];
    const detail = pe && !F.tpeage.trim() && pe.lignes.length ? `<details class="dpeages"><summary>Détail des péages de l’aller</summary><dl>${pe.lignes.map(l => lg(esc(l.nom) + (l.estime ? ` ${est}` : ''), feur(l.p), [l.estime && `${q(l.km, 0)} km comptés au prix moyen du kilomètre`, l.note && esc(l.note[0].toUpperCase() + l.note.slice(1))].filter(Boolean).join('. '))).join('')}</dl></details>` : '';
    const lp = r || t.peage ? lg('Péages' + (pe?.estime && !F.tpeage.trim() ? ` ${est}` : ''), r && !pe && !F.tpeage.trim() ? 'Non comptés' : pe && !t.peage && !pe.inconnus ? 'Aucun' : feur(t.peage), main('tpeage') || (pe ? [`Tarifs officiels 2026, ${CLASSES[+classeDe(v)][1].toLowerCase()}`, pe.estime && `dont ${feur(pe.estime * x2)} estimés`].filter(Boolean).join(', ') : '')) : '';
    return `${err}${nums([['pour le trajet', feur(t.total)], ...(t.chacun ? [['par personne', feur(t.chacun)]] : [])])}<div class="carte"><dl>${lg('Distance', `${q(t.km, t.km < 100 ? 1 : 0)} km`, main('tkm') || (r ? `${duree(r.min * x2)} de route sans bouchon${x2 > 1 ? ', aller et retour' : ''}` : ''))}${t.energies.map((x, i) => lg((x.u === 'kWh' ? 'Électricité' : 'Carburant') + (!i && (!F.tc.trim() && d.cEst || !F.tp.trim() && d.pEst) ? ` ${est}` : ''), feur(x.s), i ? `${q(x.q)} ${x.u}` : `${q(x.q)} ${x.u} à ${q(prix, 3)} €. ${F.tc.trim() ? `${q(c)} ${d.u} aux 100 km, corrigé par vous` : d.cEst ? `${q(c)} ${d.u} aux 100 km : moyenne courante, à corriger plus bas` : `${q(c)} ${d.u} aux 100 km : votre moyenne`}. Prix : ${F.tp.trim() ? 'corrigé par vous' : d.source}.`)).join('')}${lp}</dl>${detail}</div>${notes.map(x => `<p class="avis">${esc(x)}</p>`).join('')}${garde}`;
  },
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
/* classe de péage : la hauteur compte, elle se corrige dans la page */
const CLASSES = [['0', 'Moins de 2 m de haut (classe 1)'], ['1', 'De 2 à 3 m de haut, ou caravane (classe 2)'], ['2', 'Moto ou side-car (classe 5)']];
const classeDe = v => F.tcl || (v.forme === 'moto' ? '2' : '0');
/* consommations courantes, seulement en attendant deux pleins complets : toujours affichées comme estimées */
const consoType = v => { const m = v.forme === 'moto', u = v.forme === 'utilitaire'; return v.energie === 'Électrique' ? (m ? 6 : u ? 25 : 18) : m ? (/(^|\D)(50|125)(\D|$)/.test(`${v.modele} ${v.version || ''}`) ? 3 : 5) : ({Diesel: u ? 8.5 : 6, Hybride: 5.5, GPL: 9, 'Éthanol E85': 9}[v.energie] || (u ? 9 : 7)); };
/* valeurs proposées : consommation mesurée, sinon courante ; prix du jour autour du départ, sinon dernier prix payé, sinon stations déjà cherchées */
const trajetDe = v => {
  const u = v.energie === 'Électrique' ? 'kWh' : 'L', {R} = Carb, k = Carb.pour(v), jourP = u === 'L' && Iti.T.r?.prix?.carburant === k ? Iti.T.r.prix : null, st = u === 'L' && R.carburant === k ? Carb.moyenne() : null, p = dernierPrix(v.id, u), mes = conso(v.id).find(x => x.u === u)?.moyenne ?? null;
  const [prix, source, pEst] = jourP ? [jourP.prix, `moyenne du jour, ${Carb.CARBURANTS.find(c => c[0] === k)[1]}, ${pl(jourP.n, 'station')} à moins de ${jourP.rayon} km du départ`] : p ? [p, 'votre dernier plein'] : st ? [st, 'moyenne des stations trouvées'] : u === 'kWh' ? [.2, 'environ celui d’une recharge à domicile ; une borne rapide coûte deux à trois fois plus', true] : [null, ''];
  return {u, c: mes ?? consoType(v), cEst: mes == null, prix, source, pEst};
};
/* trajets gardés : rangés dans la fiche d'un véhicule, proposés pour tous. « Ma position » est relue à chaque fois. */
const favoris = () => D.vehicules.flatMap(v => (v.trajets || []).map(t => ({...t, v})));
const railFavoris = () => { const l = favoris(); return l.length ? `<div class="rail chips" id="favs" role="group" aria-label="Trajets favoris">${l.map(t => `<button class="chip${F.fav === t.id ? ' on' : ''}" data-do="favori" data-id="${esc(t.id)}">${ic(I.etoile, 18)}${esc(t.nom)}</button>`).join('')}</div>` : ''; };
/* une adresse choisie de chaque côté : le calcul part tout seul */
const lancerTrajet = () => { const v = outilV(); if (v && Iti.T.de && Iti.T.a) Iti.calculerTrajet({carburant: v.energie === 'Électrique' ? null : Carb.pour(v), moto: v.forme === 'moto', sans: F.tsans === 'oui'}); };
const propsTrajet = c => { const {T} = Iti; return T.champ !== c ? '' : T.props.length ? `<div class="liste">${T.props.map((x, i) => `<button type="button" class="row" data-do="adresse" data-i="${i}">${ic(I.lieu, 22)}<span class="mi">${esc(x.nom)}${x.sous ? `<span class="sous">${esc(x.sous)}</span>` : ''}</span></button>`).join('')}</div>${T.cherche ? '<p class="dim" role="status">Recherche des lieux…</p>' : ''}` : T.vide || T.cherche ? `<p class="dim" role="status">${esc(T.vide || 'Recherche des lieux…')}</p>` : ''; };
const majProps = () => { for (const c of ['de', 'a']) if ($('props-' + c)) $('props-' + c).innerHTML = propsTrajet(c); };
const pastille = r => r && r.etat < 2 ? `<span class="pastille${r.etat ? '' : ' tard'}">${r.etat ? 'Bientôt' : 'En retard'}</span>` : '';
const carteV = v => {
  const k = kmDe(v.id), r = rappels(v.id)[0];
  return `<a class="vcard" href="#v-${esc(v.id)}"><span class="haut">${image(v)}${pastille(r)}<span class="sur"><strong>${esc(nomV(v))}</strong><span class="ident">${plaque(v)}${anneeDe(v) ? `<span>${esc(anneeDe(v))}</span>` : ''}${v.energie ? `<span>${esc(v.energie)}</span>` : ''}</span></span></span><span class="tx"><span class="bas"><span><b>${k ? fkm(k.km) : 'À relever'}</b>Kilométrage</span><span><b>${r ? delai(r) : 'Rien'}</b>${r ? esc(r.e.titre) : 'À prévoir'}</span></span>${minis(v)}</span></a>`;
};
/* sur la fiche d'un véhicule : passer aux autres, ou en ajouter un */
const autresV = v => { const l = D.vehicules.filter(x => !x.archive || x.id === v.id); return `<div role="group" class="rail chips" id="chips" aria-label="Mes véhicules">${l.map(x => `<a class="chip${x.id === v.id ? ' on' : ''}" href="#v-${esc(x.id)}" ${x.id === v.id ? 'aria-current="true"' : ''}>${image(x, true)}${esc(nomV(x))}</a>`).join('')}<button class="chip" data-do="vehicule">${ic(I.plus, 18)}Ajouter</button></div>`; };
const pages = {
  vehicules: () => {
    const act = D.vehicules.filter(v => !v.archive), arch = D.vehicules.filter(v => v.archive), der = recents(D.entretiens).slice(0, 3), r = rappels().slice(0, 8);
    if (!D.vehicules.length) return `<section class="accueil"><div class="wrap"><img class="ecusson" src="images/ecusson.svg" width="220" height="220" alt="Carask, carnet d’entretien"><h2>Tout l’entretien de vos voitures, au même endroit</h2><p>Kilométrage, révisions, pièces et factures : ajoutez un premier véhicule pour ouvrir son carnet.</p><button class="btn large" data-do="vehicule">Ajouter un véhicule</button>${P.enLigne && !P.compte() ? '<a class="btn alt large" href="#compte">J’ai déjà un compte</a>' : ''}</div></section>`;
    return `<div class="wrap page"><section>${tt2(act.length > 1 ? `Mes ${act.length} véhicules` : act.length ? 'Mon véhicule' : 'Mes véhicules', `<button class="btn ajout" data-do="vehicule" aria-label="Ajouter un véhicule">${ic(I.plus, 20)}Ajouter</button>`)}<div class="rail gar" id="gar">${act.map(carteV).join('')}</div></section>
    <div class="cols garage"><div>${act.length ? `<div class="gestes z1"><button class="btn" data-do="entretien">${ic(I.cle)}Ajouter un entretien</button><button class="btn alt" data-do="km">${ic(I.compteur)}Kilométrage</button><button class="btn alt" data-do="plein">${ic(I.pompe)}Plein</button><button class="btn alt" data-do="prevoir">${ic(I.agenda)}Planifier</button></div>` : ''}
    ${r.length ? `<section class="z1">${tt2('À prévoir', '<a class="lien" href="#planning">Tout voir</a>')}<div class="rail" id="prevoir">${r.map(x => { const v = parId('vehicules', x.e.vehiculeId); return `<div class="gde"><div class="t"><span class="quand${x.etat ? x.etat === 1 ? ' tot' : '' : ' tard'}">${delai(x)}</span>${cocher(x.e)}</div><div><b>${esc(x.e.titre)}</b><a href="#v-${esc(v.id)}">${image(v, true)}<span class="sous">${esc([nomR(x.e), fdate(x.e.prochainDate) || fkm(x.e.prochainKm)].join('\u00a0· '))}</span></a></div></div>`; }).join('')}</div></section>` : ''}
    <section class="z3">${tt2('Derniers entretiens', D.entretiens.length > 3 ? '<a class="lien" href="#entretiens">Tout voir</a>' : '')}${der.length ? lignes(der, true) : vide('Le carnet est encore vide. Notez une vidange, des pneus ou un contrôle technique pour commencer l’historique.')}</section></div><div>
    ${frais().length ? `<section class="z3">${tt2('Dépenses', '<a class="lien" href="#depenses">Détail</a>')}${chiffres()}</section>` : ''}
    ${arch.length ? `<section class="z3">${tt2('Anciens véhicules')}<div class="liste">${arch.map(v => `<a class="row" href="#v-${esc(v.id)}"><span class="vig">${image(v, true)}</span><div class="mi"><b>${esc(nomV(v))}</b><span class="sous">${esc(v.immat)}</span></div>${ic(I.suite)}</a>`).join('')}</div></section>` : ''}</div></div></div>`;
  },
  vehicule: id => {
    const v = parId('vehicules', id);
    if (!v) return `<div class="wrap page">${vide('Ce véhicule n’existe plus.', '<a class="btn" href="#vehicules">Revenir à l’accueil</a>')}</div>`;
    const l = recents(D.entretiens.filter(e => e.vehiculeId === id)), k = kmDe(id), r = rappels(id), p = Ph.photo(v), dep = frais([id]).length;
    const fiche = [['Marque et modèle', v.nom && [v.marque, v.modele].filter(Boolean).join(' ')], ['Version', v.version], ['Année', v.annee], ['Date de fabrication', fdate(v.dateFab)], ['1re immatriculation', fdate(v.dateCirc)], ['Date d’achat', fdate(v.dateAchat)], ['N° de série (VIN)', v.vin]].filter(x => x[1]);
    const rel = recents(D.releves.filter(r => r.vehiculeId === id && !plein(r)));
    return `<section class="fh">${image(v)}<div class="bt"><a href="#vehicules" aria-label="Retour à l’accueil">${ic(I.retour)}</a><span></span><button data-do="photo" data-id="${esc(id)}" aria-label="Changer la photo">${ic(I.photo)}</button><button data-do="vehicule" data-id="${esc(id)}" aria-label="Modifier la fiche">${ic(I.crayon)}</button></div><div class="ti wrap"><h1>${esc(nomV(v))}</h1><p class="ident">${plaque(v)}${[age(v), v.energie, v.conducteur].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</p></div></section>
    <div class="wrap page">${autresV(v)}<div class="cols"><div><div class="compteur"><div>${k ? odometre(k.km) : '<b>Kilométrage à relever</b>'}${k ? `<span class="dim">relevé le ${fdate(k.date)}</span>` : ''}</div><button class="btn alt" data-do="releve" data-v="${esc(id)}">${ic(I.compteur)}Relever</button></div>
    <div class="gestes"><button class="btn" data-do="entretien" data-v="${esc(id)}">${ic(I.cle)}Ajouter un entretien</button><button class="btn alt" data-do="prevoir" data-v="${esc(id)}">${ic(I.agenda)}Planifier</button><button class="btn alt" data-do="plein" data-v="${esc(id)}">${ic(I[v.energie === 'Électrique' ? 'eclair' : 'pompe'])}${v.energie === 'Électrique' ? 'Recharge' : 'Plein'}</button><button class="btn alt" data-do="dossier" data-id="${esc(id)}">${ic(I.dossier)}Dossier PDF</button></div>
    ${v.archive ? '' : `<section>${tt2('État', `<button class="lien" data-do="reglages" data-id="${esc(id)}">Régler</button>`)}${blocJauges(v)}</section>`}
    ${r.length ? `<section>${tt2('À prévoir')}${blocRappels(r)}</section>` : ''}
    <section>${tt2('Carnet d’entretien', l.length ? `<span class="dim">${pl(l.length, 'intervention')}</span>` : '')}${l.length ? `${lignes(l)}` : vide('Rien dans le carnet pour l’instant.')}</section></div>
    <div><div id="campagnes">${blocCampagnes(v)}</div>${blocPapiers(v)}${blocEch(v)}${blocConso(v)}${v.archive ? '' : blocVideos(v)}${dep ? `<section>${tt2('Dépenses', `<button class="lien" data-do="depensesv" data-id="${esc(id)}">Détail</button>`)}${chiffres([id])}</section>` : ''}${courbe(id) || rel.length ? `<section>${tt2('Kilométrage')}${courbe(id)}${rel.length ? repli('releves', `Corriger un relevé (${rel.length})`, `<div class="carte">${rel.map(r => `<button class="rel" data-do="releve" data-id="${esc(r.id)}" aria-label="Modifier le relevé du ${fdate(r.date)}"><span>${fdate(r.date)}</span><b>${fkm(r.km)}</b>${ic(I.suite, 18)}</button>`).join('')}</div>`) : ''}</section>` : ''}
    ${fiche.length || v.notes ? `<section>${tt2('Fiche')}<div class="carte">${fiche.length ? `<dl>${fiche.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}${v.notes ? `<p class="note">${esc(v.notes)}</p>` : ''}</div></section>` : ''}
    ${p?.p ? `<p class="credit">Photo du modèle : ${esc(p.a || 'auteur inconnu')}${p.l ? ', ' + esc(p.l) : ''}, <a href="${esc(p.p)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></p>` : ''}</div></div></div>`;
  },
  entretiens: () => `<div class="wrap page">${vuesE('entretiens')}<div class="recherche">${ic('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', 22)}<input id="f-q" type="search" data-f="q" placeholder="Travaux, pièce, garage…" aria-label="Rechercher" value="${esc(F.q)}"></div>${D.vehicules.length > 1 ? chips('v', D.vehicules) : ''}${D.entretiens.length < 6 && !F.type && !F.par ? '' : `<div class="filtres"><label>Type<select id="f-type" data-f="type" class="${F.type ? 'on' : ''}"><option value="">Tous</option>${typesAvec(D.entretiens.map(e => e.type)).map(t => `<option ${t === F.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Fait par<select id="f-par" data-f="par" class="${F.par ? 'on' : ''}"><option value="">Tous</option><option value="moi" ${F.par === 'moi' ? 'selected' : ''}>Moi-même</option><option value="garage" ${F.par === 'garage' ? 'selected' : ''}>Un garage</option>${D.garages.map(g => `<option value="${esc(g.id)}" ${F.par === g.id ? 'selected' : ''}>${esc(g.nom)}</option>`).join('')}</select></label></div>`}<div id="liste">${listes.entretiens()}</div></div>`,
  planning: () => {
    const l = rappels(), g = [['En retard', l.filter(x => x.etat === 0)], ['Bientôt', l.filter(x => x.etat === 1)], ['Plus tard', l.filter(x => x.etat === 2)]].filter(x => x[1].length);
    return `<div class="wrap page">${g.map(([t, x]) => `<section>${tt2(t)}${blocRappels(x, true)}</section>`).join('') || vide('Rien de prévu. Planifiez une révision ou un contrôle technique, et Carask vous alerte le jour choisi.', '<button class="btn" data-do="prevoir">Planifier</button>')}</div>`;
  },
  pieces: () => `<div class="wrap page">${vuesE('pieces')}<div class="recherche">${ic('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', 22)}<input id="f-qp" type="search" data-f="qp" placeholder="Nom ou référence" aria-label="Rechercher une pièce" value="${esc(F.qp)}"></div>${D.vehicules.length > 1 ? chips('vp', D.vehicules) : ''}<div id="liste">${listes.pieces()}</div></div>`,
  compte: () => {
    const c = P.compte(), msg = infos.message ? `<p class="avis" role="status">${esc(infos.message)}</p>` : '';
    const sauvegarde = `<section class="carte"><h2>Sauvegarde</h2><p class="dim">Un seul fichier avec vos fiches, vos photos, vos papiers et vos factures.</p><div class="actions"><button class="btn alt" data-do="exporter">Télécharger une sauvegarde</button><label class="btn alt">Importer une sauvegarde<input type="file" id="c-import" accept="application/json,.json"></label></div><p id="c-etat" role="status"></p></section>`;
    const t = window.ton(), affichage = `<section class="carte"><h2>Affichage</h2><div class="choix bascule" role="group" aria-label="Affichage">${[['', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, n]) => `<button type="button" data-do="ton" data-id="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div></section>`, credits = '<img class="ecusson" src="images/ecusson.svg" width="220" height="220" alt="Carask, carnet d’entretien"><p class="credit">Logo : voiture dessinée d’après <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noopener">Car Concept</a> d’Eric Chadwick, Darmstadt Graphics Group (CC BY 4.0), modifiée. Photos d’ambiance libres de droits, trouvées sur Wikimedia Commons. Police Archivo, d’Omnibus-Type. <a href="images/LICENCES.md" target="_blank" rel="noopener">Sources</a></p><p class="credit">© 2026 Lob. Tous droits réservés. <a href="LICENSE.md" target="_blank" rel="noopener">Conditions</a></p>';
    if (!P.enLigne) return `<div class="wrap page etroit"><section class="carte"><h2>Sur cet appareil</h2><p>Les comptes ne sont pas encore ouverts. Vos fiches restent sur cet appareil.</p></section>${affichage}${sauvegarde}${credits}</div>`;
    if (P.recuperation()) return `<div class="wrap page etroit"><form class="carte" id="f-mdp"><h2>Nouveau mot de passe</h2><label class="c">Mot de passe, 8 caractères au moins<input id="c-mdp" type="password" autocomplete="new-password" minlength="8"></label><p class="err" id="c-err" role="alert"></p><button class="btn">Changer le mot de passe</button></form></div>`;
    if (!c) return `<div class="wrap page etroit">${msg}<p class="intro">Avec un compte, vos véhicules et vos factures vous suivent sur tous vos appareils.</p><form class="carte" id="f-compte">${infos.google ? `<button type="button" class="btn large google" data-do="google">${GOOGLE}Continuer avec Google</button><p class="ou"><span>ou avec une adresse e-mail</span></p>` : ''}<label class="c">Adresse e-mail<input id="c-mail" type="email" autocomplete="email" autocapitalize="none" spellcheck="false"></label><label class="c">Mot de passe, 8 caractères au moins<input id="c-mdp" type="password" autocomplete="current-password"><small>Notez-le bien : Carask ne peut pas le renvoyer par e-mail.</small></label><div id="c-robot"></div><p class="err" id="c-err" role="alert"></p><div class="actions"><button class="btn${infos.google ? ' alt' : ''}" value="connexion">Se connecter</button><button class="btn alt" value="inscription">Créer un compte</button></div><button type="button" class="lien" data-do="oubli">Mot de passe oublié</button></form>${affichage}${sauvegarde}${credits}</div>`;
    const n = P.aEnvoyer(), sync = {encours: 'Synchronisation en cours…', ok: n ? '' : 'Tout est synchronisé.', 'hors-ligne': 'Hors connexion.', erreur: 'La synchronisation n’a pas abouti. Nouvel essai automatique.'}[infos.sync] || '';
    const notif = {actif: '<p>Les alertes arrivent sur cet appareil : entretiens planifiés, choses à refaire, contrôle technique et échéances.</p><div class="actions"><button class="btn alt" data-do="essai">Envoyer un test</button><button class="btn alt" data-do="notifoff">Désactiver ici</button></div>', refuse: '<p>Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur.</p>', impossible: '<p>Ce navigateur ne reçoit pas de notifications. Sur iPhone, ajoutez d’abord l’appli à l’écran d’accueil et ouvrez-la depuis son icône.</p>'}[infos.notif] || '<p>À activer une fois sur chaque appareil qui doit recevoir les alertes : entretiens planifiés, choses à refaire, contrôle technique et échéances.</p><div class="actions"><button class="btn" data-do="notif">Activer les notifications</button></div>';
    return `<div class="wrap page etroit">${msg}<section class="carte"><h2>${esc(c.mail)}</h2><p class="dim">${sync}${n ? ` ${pl(n, 'modification')} à envoyer.` : ''}</p><div class="actions"><button class="btn alt" data-do="synchro">Synchroniser</button><button class="btn alt" data-do="sortir">Se déconnecter</button></div></section><section class="carte"><h2>Notifications</h2>${notif}</section>${affichage}${sauvegarde}<section class="carte"><h2>Supprimer le compte</h2><p class="dim">Efface définitivement vos fiches et vos factures, sur tous vos appareils.</p><div class="actions"><button class="btn alt bad" data-do="supprcompte">Supprimer mon compte</button></div></section><p class="err" id="c-err" role="alert"></p>${credits}</div>`;
  },
  depenses: () => { const ids = F.vd && parId('vehicules', F.vd) ? [F.vd] : null; return `<div class="wrap page etroit">${D.vehicules.length > 1 ? chips('vd', D.vehicules) : ''}<div class="pile-s">${blocDepenses(ids) || vide('Aucune dépense notée pour l’instant.')}</div></div>`; },
  stations: () => `<div class="wrap page etroit">${vuesT('stations')}<form id="f-stations" class="pile-s"><button type="button" class="btn large" data-do="ici">${ic(I.ici)}Autour de moi</button><div class="recherche">${ic(I.lieu, 22)}<input id="f-ville" data-f="ville" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="Ville ou code postal" aria-label="Ville ou code postal" value="${esc(F.ville)}"><button class="rond" aria-label="Chercher">${ic(LOUPE, 22)}</button></div></form>
    <div class="filtres trois">${[['carb', 'Carburant', Carb.CARBURANTS, carburant()], ['rayon', 'Distance', Carb.RAYONS.map(r => [String(r), `${r} km`]), F.rayon], ['tri', 'Trier par', [['prix', 'Prix'], ['km', 'Distance']], F.tri]].map(([k, t, o, x]) => `<label>${t}<select id="f-${k}" data-f="${k}">${o.map(([a, b]) => `<option value="${a}" ${a === x ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`).join('')}</div><div id="liste">${listes.stations()}</div><p class="credit">Votre position, arrondie à un kilomètre environ, ou la ville écrite, est envoyée au service de l’État seulement quand vous cherchez. Carask ne la garde pas.</p></div>`,
  trajet: () => {
    const v = outilV(); if (!v) return `<div class="wrap page">${vide('Ajoutez un véhicule pour calculer le coût d’un trajet.', '<button class="btn" data-do="vehicule">Ajouter un véhicule</button>')}</div>`;
    const puces = choixOutil(), d = trajetDe(v), sel = (k, lab, o, x) => `<label class="c">${lab}<select id="f-${k}" data-f="${k}">${o.map(([a, b]) => `<option value="${a}" ${a === x ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`, c = (k, lab, at, aide) => `<label class="c">${lab}<input id="f-${k}" data-f="${k}" value="${esc(F[k])}" ${at}>${aide ? `<small>${aide}</small>` : ''}</label>`;
    const adr = (k, x, lab, ex) => `<div class="adr"><label class="c" for="f-${k}">${lab}</label><div class="recherche">${ic(I.lieu, 22)}<input id="f-${k}" data-adr="${x}" type="search" enterkeyhint="search" autocomplete="off" maxlength="120" placeholder="${ex}" value="${esc(F[k])}">${x === 'de' ? `<button type="button" class="rond" data-do="partir" aria-label="Partir de ma position">${ic(I.ici, 22)}</button>` : `<button type="button" class="rond" data-do="inverser" aria-label="Inverser le départ et l’arrivée">${ic(ECHANGE, 22)}</button>`}</div><div id="props-${x}" class="props">${propsTrajet(x)}</div></div>`;
    return `<div class="wrap page etroit">${vuesT('trajet')}${puces}${railFavoris()}<form id="f-trajet" class="pile-s">${adr('tde', 'de', 'Départ', 'Adresse, ville ou lieu')}${adr('ta', 'a', 'Arrivée', 'Adresse, ville ou lieu')}<div class="champs deux">${sel('tar', 'Trajet', [['', 'Aller simple'], ['oui', 'Aller-retour']], F.tar)}${sel('tsans', 'Itinéraire', [['', 'Le plus rapide'], ['oui', 'Sans péage']], F.tsans)}</div><button hidden></button></form><div id="liste" class="pile-s" aria-live="polite">${listes.trajet()}</div>
    ${repli('corriger', 'Corriger ou partager le coût', `<p class="dim intro-s">Laissez vide pour garder les valeurs trouvées. Sans adresse, écrivez la distance.</p><div class="champs">${c('tkm', 'Distance de l’aller (km)', EU)}${c('tc', `Consommation (${d.u} aux 100 km)`, EU, d.cEst ? 'Elle deviendra la vôtre après deux pleins complets notés.' : '')}${c('tp', `Prix (€ par ${d.u})`, EU, d.u === 'L' ? '<a href="#stations">Voir les prix des stations</a>' : 'Celui de votre contrat ou de la borne')}${c('tpeage', 'Péages de l’aller (€)', EU)}${sel('tcl', 'Véhicule au péage', CLASSES, classeDe(v))}${c('tn', 'Personnes qui partagent', KM)}</div>`)}
    <p class="credit">Route : <a href="https://valhalla.openstreetmap.de/" target="_blank" rel="noopener noreferrer">Valhalla, FOSSGIS</a>, © les contributeurs d’<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>. Adresses : <a href="https://geoservices.ign.fr/" target="_blank" rel="noopener noreferrer">IGN, Géoplateforme</a>.</p>${repli('donnees', 'Vos données et les sources', `<p class="credit">Ce que vous écrivez au départ et à l’arrivée est envoyé à l’IGN et à Opendatasoft, qui trouve les magasins et les autres lieux, et les deux points choisis au serveur d’itinéraire de FOSSGIS ; le départ, arrondi à un kilomètre environ, sert à chercher le prix du carburant. Carask garde seulement les trajets que vous mettez en favoris. <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer">Signaler une erreur de carte</a>. Péages : grilles officielles 2026 des sociétés d’autoroute, sans les abonnements ni les réductions. <a href="peages/LICENCES.md" target="_blank" rel="noopener">Sources</a></p>`)}</div>`;
  },
  garages: () => `<div class="wrap page">${D.garages.length ? `<div class="liste">${[...D.garages].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(g => { const l = D.entretiens.filter(e => e.par === 'garage' && e.garageId === g.id); return `<div class="row"><span class="tuile rev lettre">${esc(g.nom.trim()[0]?.toUpperCase())}</span><div class="mi"><b>${esc(g.nom)}</b><span class="sous">${l.length ? `${pl(l.length, 'intervention')} · ${feur(depense(l))}` : 'Aucune intervention enregistrée'}</span>${g.adresse ? `<span class="sous">${esc(g.adresse)}</span>` : ''}${g.notes ? `<span class="sous note">${esc(g.notes)}</span>` : ''}<div class="liens">${g.tel ? `<a class="lien" href="tel:${esc(g.tel.replace(/[^\d+]/g, ''))}">${esc(g.tel)}</a>` : ''}${l.length ? `<button class="lien" data-do="voirg" data-id="${esc(g.id)}">Interventions</button>` : ''}<button class="lien" data-do="garage" data-id="${esc(g.id)}">Modifier</button></div></div></div>`; }).join('')}</div>` : vide('Aucun garage. Ajoutez-en un ici, ou directement en notant un entretien.', '<button class="btn" data-do="garage">Ajouter un garage</button>')}</div>`
};
const ECHANGE = '<path d="M8 4v15M4.500 15.500 8 19l3.500-3.500M16 20V5M12.500 8.500 16 5l3.500 3.500"/>';
const GOOGLE = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';
const TITRES = {vehicules: 'Carask', entretiens: 'Entretiens', planning: 'Planning', pieces: 'Pièces', garages: 'Garages', depenses: 'Dépenses', stations: 'Carburants', trajet: 'Trajet', compte: 'Mon compte'};
/* sous le titre, sur la photo */
const SOUS = {
  entretiens: () => D.entretiens.length ? pl(D.entretiens.length, 'intervention') : '',
  planning: () => { const l = rappels(), n = l.filter(x => !x.etat).length; return n ? `${n} en retard` : l.length ? `${l.length} à venir` : ''; },
  pieces: () => { const n = D.entretiens.reduce((s, e) => s + (e.pieces || []).length, 0); return n ? pl(n, 'pièce') : ''; },
  garages: () => D.garages.length ? pl(D.garages.length, 'garage') : '',
  depenses: () => { const s = somme(frais().filter(f => (f.date || '').startsWith(annee()))); return s ? `${feur(s)} en ${annee()}` : ''; }
};
const PLUS = {entretiens: ['entretien', 'Ajouter un entretien'], pieces: ['entretien', 'Ajouter un entretien'], planning: ['prevoir', 'Planifier'], garages: ['garage', 'Ajouter un garage']};
const route = () => { const h = location.hash.slice(1); return h.startsWith('v-') ? ['vehicule', h.slice(2)] : pages[h] && h !== 'vehicule' ? [h] : ['vehicules']; };
const RAILS = ['gar', 'prevoir', 'chips', 'favs'];
const rendre = (haut) => {
  const [p, id] = route(), gauche = haut ? [] : RAILS.map(r => $(r)?.scrollLeft || 0);
  document.querySelectorAll('body > nav a').forEach(a => a.hash === '#' + (ONGLET[p] || p) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.body.dataset.page = p; if (haut) Bande.ouverte = false; dessineBande();
  $('titre').textContent = TITRES[p] || 'Carask';
  $('sous').textContent = SOUS[p]?.() || '';
  document.querySelector('header').style = p === 'vehicules' || p === 'vehicule' ? '' : fond(p);
  document.body.toggleAttribute('data-vierge', p === 'vehicules' && !D.vehicules.length);
  $('dos').hidden = !['depenses', 'compte'].includes(p); $('moi').hidden = p === 'compte';
  $('loupe').hidden = p !== 'vehicules' || !D.vehicules.length;
  $('plus').hidden = !PLUS[p]; if (PLUS[p]) { $('plus').dataset.do = PLUS[p][0]; $('plus').setAttribute('aria-label', PLUS[p][1]); }
  if (!haut && $('liste') && document.activeElement?.matches('input, select, textarea') && $('vue').contains(document.activeElement)) { $('liste').innerHTML = listes[p](); return; }
  $('vue').innerHTML = pages[p](id);
  if ($('c-robot')) Robots.poser($('c-robot'));
  if (haut) F.campagnes = F.pleins = false;
  if (p === 'vehicule') F.ov = id;
  if (haut) { $('chips')?.querySelector('.on')?.scrollIntoView({inline: 'center', block: 'nearest'}); scrollTo(0, 0); } else RAILS.forEach((r, i) => { if ($(r)) $(r).scrollLeft = gauche[i]; });
};
let attente; const plusTard = () => { clearTimeout(attente); attente = setTimeout(() => { if (route()[0] !== 'compte') rendre(); }, 60); }; Ph.observer(plusTard); Camp.observer(plusTard); Iti.observer(q => { if (route()[0] !== 'trajet') return; majProps(); if ($('liste')) $('liste').innerHTML = listes.trajet(); /* une valeur manque : les champs à remplir s'ouvrent */ if (q !== 'props' && (Iti.T.etat === 'erreur' || Iti.T.r && !(lire(F.tp) || trajetDe(outilV()).prix))) document.querySelector('[data-id=corriger]').open = true; if (q !== 'props' && Iti.T.etat === 'ok' && innerWidth < 700) $('liste')?.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }); Carb.observer(() => { if (route()[0] === 'stations' && $('liste')) $('liste').innerHTML = listes.stations(); });

/* ---------- Formulaires ---------- */
let S = null; /* formulaire ouvert : {genre, id, pieces, factures, retirees, rappelDe} ; fichiers à part */
let fichiers = [], occupe = false;
const champ = (id, lab, val = '', at = '', aide = '', cl = '') => `<label class="c ${cl}">${lab}<input id="${id}" value="${esc(val)}" ${at}>${aide ? `<small>${aide}</small>` : ''}</label>`;
const choix = (id, lab, opts, val, cl = '') => `<label class="c ${cl}">${lab}<select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const zone = (id, lab, val = '') => `<label class="c large">${lab}<textarea id="${id}" maxlength="20000">${esc(val)}</textarea></label>`;
const nb = n => n == null ? '' : String(n).replace('.', ',');
const KM = 'inputmode="numeric" autocomplete="off"', EU = 'inputmode="decimal" autocomplete="off"';
const noteAlerte = () => infos.notif === 'actif' ? 'La notification arrivera sur les appareils où vous l’avez activée.' : 'Pour recevoir l’alerte, activez les notifications dans « Mon compte ».';
const formes = {
  favori: t => ['Garder ce trajet', `${champ('x-nom', 'Nom', [t.de, t.a].map(x => x.ici ? 'Ma position' : x.nom.split(',')[0]).join(' → '), 'maxlength="60" required')}<p class="dim">${[['Départ', t.de], ['Arrivée', t.a]].map(([l, x]) => `${l} : ${x.ici ? 'votre position au moment du calcul' : esc(x.nom)}`).join('<br>')}</p>`],
  plan: p => [p.id ? 'Modifier la planification' : 'Planifier un entretien', `<div class="champs">${choix('x-vehiculeId', 'Véhicule', [...(p.vehiculeId ? [] : [['', 'Choisir…']]), ...D.vehicules.filter(v => !v.archive || v.id === p.vehiculeId).map(v => [v.id, nomV(v)])], p.vehiculeId || '')}${choix('x-type', 'Type', [...(p.type ? [] : [['', 'Choisir…']]), ...typesAvec([p.type]).map(t => [t, t])], p.type || '')}${champ('x-titre', 'Travaux à faire', p.titre, 'placeholder="Changer les pneus avant"', 'Facultatif, le type sert de titre sinon', 'large')}${champ('x-date', 'Date prévue', p.date, 'type="date" required')}</div>
    <fieldset><legend>Alerte</legend><div class="champs">${champ('x-alerte', 'M’alerter le', p.alerte, 'type="date" required')}${champ('x-heure', 'À', p.heure || '09:00', 'type="time" required')}</div><p class="dim">${noteAlerte()}</p></fieldset>${zone('x-notes', 'Notes', p.notes)}`],
  vehicule: v => [v.id ? 'Modifier le véhicule' : 'Nouveau véhicule', `<button type="button" class="btn alt large" data-do="choisir">${v.marque ? 'Changer de modèle dans la liste' : 'Choisir dans la liste'}</button><div class="champs">${champ('x-marque', 'Marque', v.marque)}${champ('x-modele', 'Modèle', v.modele)}${champ('x-version', 'Version', v.version, 'maxlength="80" placeholder="1.6 Sport 136 ch"', 'Facultatif : finition, moteur, puissance')}${champ('x-annee', 'Année', v.annee, 'inputmode="numeric" maxlength="4" autocomplete="off"')}${choix('x-energie', 'Énergie', [['', 'Non précisée'], ...ENERGIES.map(e => [e, e])], v.energie || '')}${champ('x-nom', 'Nom dans l’appli', v.nom, 'placeholder="La Clio de maman"', 'Facultatif si marque et modèle sont remplis')}${champ('x-immat', 'Immatriculation', v.immat, 'autocapitalize="characters" autocomplete="off"')}${champ('x-dateCirc', '1re immatriculation', v.dateCirc, 'type="date"', 'Case B de la carte grise. Sert à calculer le contrôle technique.')}${champ('x-dateFab', 'Date de fabrication', v.dateFab, 'type="date"', 'Facultatif')}${champ('x-dateAchat', 'Date d’achat', v.dateAchat, 'type="date"')}${v.id ? '' : champ('x-km', 'Kilométrage actuel', v.kmSaisi, KM)}${choix('x-forme', 'Carrosserie', Object.entries(FORMES), v.forme || 'citadine')}${champ('x-couleur', 'Couleur', v.couleur || '#d8dade', 'type="color"')}${champ('x-conducteur', 'Conducteur habituel', v.conducteur)}${champ('x-vin', 'N° de série (VIN)', v.vin, 'autocomplete="off"')}${zone('x-notes', 'Notes', v.notes)}</div><fieldset><legend>Contrôle technique</legend>${champ('x-ctDate', 'Prochain contrôle, si vous connaissez la date', v.ctDate, 'type="date"', 'Facultatif : la date limite du tampon ou de la vignette. Sinon, Carask la calcule avec la 1re immatriculation et votre dernier contrôle noté.')}<label class="k"><input type="checkbox" id="x-ctSans" ${v.ctSans ? 'checked' : ''}> Pas de contrôle technique pour ce véhicule</label></fieldset>${v.forme === 'moto' ? '' : `<label class="k"><input type="checkbox" id="x-hiver" ${v.hiver?.non ? 'checked' : ''}> Pas de rappel pour les pneus hiver</label>`}${v.id ? `<label class="k"><input type="checkbox" id="x-archive" ${v.archive ? 'checked' : ''}> Véhicule vendu ou plus utilisé</label>` : ''}`],
  releve: r => ['Kilométrage', `${r.choix ? '' : `<p>${esc(nomV(parId('vehicules', r.vehiculeId)))}</p>`}<div class="champs">${r.choix ? choix('x-vehiculeId', 'Véhicule', [['', 'Choisir…'], ...D.vehicules.filter(v => !v.archive).map(v => [v.id, nomV(v)])], '') : ''}${champ('x-km', 'Kilométrage au compteur', r.km, KM + ' required')}${champ('x-date', 'Date du relevé', r.date || jour(), 'type="date" required')}</div>`],
  garage: g => [g.id ? 'Modifier le garage' : 'Nouveau garage', `<div class="champs">${champ('x-nom', 'Nom du garage', g.nom, 'required')}${champ('x-tel', 'Téléphone', g.tel, 'type="tel"')}${champ('x-adresse', 'Adresse', g.adresse, '', '', 'large')}${zone('x-notes', 'Notes', g.notes)}</div>`],
  entretien: e => [e.id ? 'Modifier l’entretien' : 'Nouvel entretien', `<div class="lecture"><label class="btn alt large">${ic(I.dossier)}Remplir avec une facture<input type="file" id="x-lire" accept="application/pdf,image/*"></label><p class="dim" id="x-lire-etat" role="status">Photo ou PDF, lu sur votre appareil. Au premier usage, il télécharge environ 6 Mo.</p></div><div class="champs">${choix('x-vehiculeId', 'Véhicule', [...(e.vehiculeId || D.vehicules.filter(v => !v.archive).length === 1 ? [] : [['', 'Choisir…']]), ...D.vehicules.filter(v => !v.archive || v.id === e.vehiculeId).map(v => [v.id, nomV(v)])], e.vehiculeId)}${choix('x-type', 'Type', [...(e.type ? [] : [['', 'Choisir…']]), ...typesAvec([e.type]).map(t => [t, t])], e.type || '')}${champ('x-titre', 'Travaux effectués', e.titre, 'required placeholder="Vidange et filtre à huile"', '', 'large')}${champ('x-date', 'Date', e.date || jour(), 'type="date" required')}${champ('x-km', 'Kilométrage', e.km, KM)}${choix('x-ctRes', 'Résultat du contrôle', [['', 'Non précisé'], ['ok', 'Favorable'], ['cv', 'Contre-visite à passer']], e.ctRes || '')}</div>
    <fieldset id="z-fait"><legend>Ce qui a été changé</legend><p class="dim">La jauge de chaque pièce cochée repart du maximum.</p><div class="coches">${Object.entries(ELEMENTS).map(([k, n]) => `<label><input type="checkbox" id="x-fait-${k}" ${e.id && faits(e).includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Fait par</legend><div class="choix"><label><input type="radio" name="par" id="x-moi" value="moi" ${e.par !== 'garage' ? 'checked' : ''}>Moi-même</label><label><input type="radio" name="par" id="x-gar" value="garage" ${e.par === 'garage' ? 'checked' : ''}>Un garage</label></div><div class="champs" id="z-garage">${choix('x-garageId', 'Quel garage', [['', 'Choisir…'], ...D.garages.map(g => [g.id, g.nom]), ['+', 'Nouveau garage…']], e.garageId || '')}${champ('x-garageNom', 'Nom du nouveau garage')}</div></fieldset>
    <fieldset><legend>Pièces</legend><div id="z-pieces" style="display:grid;gap:10px"></div><div class="actions"><button type="button" class="btn alt" data-do="pieces" id="b-pieces" aria-expanded="false" aria-controls="z-liste">${ic(I.piece)}Choisir dans la liste</button><button type="button" class="btn alt" data-do="piece">Écrire une pièce</button></div><div id="z-liste" class="lpieces" hidden></div></fieldset>
    <fieldset><legend>Coût</legend><div class="champs">${champ('x-mainOeuvre', 'Main-d’œuvre (€)', nb(e.mainOeuvre), EU)}${champ('x-total', 'Total payé (€)', nb(e.total), EU, '<span id="z-total"></span>')}</div></fieldset>
    <fieldset><legend>Factures</legend><div class="docs" id="z-factures"></div>${actif() ? '<label class="c">Joindre des PDF ou des photos<input type="file" id="x-fichiers" multiple accept="application/pdf,image/jpeg,image/png,image/webp"><small>32 Mo maximum par fichier. Les photos sont allégées avant l’envoi.</small></label>' : '<p class="dim">Connectez-vous dans « Mon compte » pour joindre des factures.</p>'}</fieldset>
    <fieldset><legend>À refaire</legend><div class="champs">${champ('x-prochainDate', 'Avant le', e.prochainDate, 'type="date"')}${champ('x-prochainKm', 'Ou au kilométrage', e.prochainKm, KM)}</div></fieldset>${zone('x-notes', 'Notes', e.notes)}`],
  plein: r => { const el = parId('vehicules', r.vehiculeId)?.energie === 'Électrique'; return [r.id ? 'Modifier le plein' : 'Plein ou recharge', `<div class="champs">${choixV(r)}${champ('x-date', 'Date', r.date || jour(), 'type="date" required')}${champ('x-km', 'Kilométrage au compteur', r.km, KM + ' required')}${champ('x-qte', 'Quantité', nb(r.qte), EU + ' required')}${choix('x-unite', 'Unité', [['L', 'Litres'], ['kWh', 'kWh']], r.unite || (el ? 'kWh' : 'L'))}${champ('x-prix', 'Prix payé (€)', nb(r.prix), EU)}</div><label class="k"><input type="checkbox" id="x-complet" ${r.complet === false ? '' : 'checked'}> Plein complet</label><p class="dim">La consommation se calcule d’un plein complet au suivant.</p>`]; },
  ech: p => [p.id ? 'Modifier l’échéance' : 'Nouvelle échéance', `<div class="champs">${choixV(p)}${choix('x-type', 'Type', ECHEANCES.map(t => [t, t]), p.type || ECHEANCES[0])}${champ('x-titre', 'Nom', p.titre === p.type ? '' : p.titre, 'placeholder="Assurance MAIF"', 'Facultatif, le type sert de nom sinon')}${champ('x-montant', 'Montant (€)', nb(p.montant), EU)}${champ('x-date', 'Prochaine échéance', p.date, 'type="date" required')}${choix('x-mois', 'Revient', REPETE, String(p.mois ?? 12))}${champ('x-fin', 'Dernière échéance', p.fin, 'type="date"', 'Facultatif, pour la fin d’un crédit')}${choix('x-avant', 'M’alerter', PREVENIR, p.id ? String(p.avant ?? '') : '30')}</div><label class="k"><input type="checkbox" id="x-tacite" ${p.id && !p.tacite ? '' : 'checked'}> Se renouvelle ou se prélève sans rien faire</label><p class="dim">À chaque date passée, Carask compte la dépense et prépare l’échéance suivante. ${noteAlerte()}</p>${zone('x-notes', 'Notes', p.notes)}`],
  reglages: v => ['Régler les jauges', `<p>Mettez les intervalles du carnet de votre véhicule. Ceux affichés au départ sont des valeurs courantes, pas celles du constructeur. Videz les deux cases d’une pièce pour ne pas la suivre, par exemple la distribution si votre moteur a une chaîne.</p>${elementsDe(v).map(k => { const i = intervalle(v, k); return `<fieldset><legend>${ELEMENTS[k]}</legend><div class="champs">${champ(`x-${k}-km`, 'Tous les (km)', i.km || '', KM)}${champ(`x-${k}-mois`, 'Ou tous les (mois)', i.mois || '', KM)}</div></fieldset>`; }).join('')}`],
  dossier: v => ['Dossier de revente', `<p>Un PDF avec la photo, les kilométrages et tout l’historique de ${esc(nomV(v))}, à donner à l’acheteur. Il se crée sur votre appareil, rien n’est envoyé.</p><div><label class="k"><input type="checkbox" id="x-d-prix" checked> Montrer les prix</label><label class="k"><input type="checkbox" id="x-d-immat"> Montrer l’immatriculation et le numéro de série</label><label class="k"><input type="checkbox" id="x-d-etat" checked> Montrer l’état estimé (jauges)</label></div><p class="dim">Les noms des factures sont listés. Les factures elles-mêmes sont à remettre à part.</p>`, 'Créer le PDF']
};
const choixV = r => choix('x-vehiculeId', 'Véhicule', [...(r.vehiculeId ? [] : [['', 'Choisir…']]), ...D.vehicules.filter(v => !v.archive || v.id === r.vehiculeId).map(v => [v.id, nomV(v)])], r.vehiculeId || '');
const aideRef = p => {
  const v = parId('vehicules', $('x-vehiculeId').value); if (!v) return '<p class="aide dim">Choisissez d’abord le véhicule, en haut de la fiche.</p>';
  const c = Pcs.catalogue(v), lien = (u, t) => `<a class="btn alt" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  return `<div class="aide">${v.vin ? `<p>N° de série : <b>${esc(v.vin)}</b></p>` : '<p>Le n° de série (case E de la carte grise) donne la bonne référence. Ajoutez-le dans la fiche du véhicule pour l’avoir ici.</p>'}<div class="actions">${v.vin ? `<button type="button" class="btn alt" data-do="copiervin" data-vin="${esc(v.vin)}">Copier le n° de série</button>` : ''}${c ? lien(c, 'Catalogue d’origine') : ''}${lien(Pcs.recherche(v, p.nom.trim()), 'Chercher sur le web')}</div><p class="dim">${c ? 'Le catalogue 7zap est en anglais, avec une partie payante. ' : ''}Comparez toujours avec le numéro inscrit sur l’ancienne pièce, surtout pour les freins. Carask vous reproposera la référence notée au prochain entretien.</p></div>`;
};
const dessinePieces = () => {
  $('z-pieces').innerHTML = S.pieces.map((p, i) => [['nom', 'Pièce', ''], ['ref', 'Référence', 'autocomplete="off"'], ['qte', 'Qté', EU], ['prix', 'Prix unit. €', EU]].map(([k, l, a]) => `<label>${l}<input id="p-${k}-${i}" data-p="${k}" data-i="${i}" value="${esc(p[k])}" ${a}></label>`).join('') + `<button type="button" data-do="otepiece" data-i="${i}" aria-label="Retirer cette pièce">×</button>${p.ref ? '' : `<button type="button" class="lien" data-do="aideref" data-i="${i}" aria-expanded="${S.aideRef === i}">Trouver la référence</button>`}${S.aideRef === i && !p.ref ? aideRef(p) : ''}`).map(h => `<div class="piece">${h}</div>`).join('');
};
/* liste des pièces du véhicule choisi, par famille ; toucher ajoute la pièce, retoucher la retire */
const cleP = p => plat(p.nom).trim() + '|' + plat(p.ref || '').trim();
const pucePiece = (nom, ref = '') => { const on = S.pieces.some(p => ref ? cleP(p) === cleP({nom, ref}) : plat(p.nom).trim() === plat(nom)); return `<button type="button" class="chip${on ? ' on' : ''}" data-do="prendre" data-nom="${esc(nom)}" data-ref="${esc(ref)}" aria-pressed="${on}">${on ? ic(I.ok, 18) : ''}<span>${esc(nom)}${ref ? `<small>Réf. ${esc(ref)}</small>` : ''}</span></button>`; };
const corpsPieces = () => {
  const v = parId('vehicules', $('x-vehiculeId').value); if (!v) return '<p class="dim">Choisissez d’abord le véhicule, en haut de la fiche.</p>';
  const q = S.qPiece || '', m = plat(q).trim(), vues = new Set(), deja = recents(D.entretiens.filter(e => e.vehiculeId === v.id && e.id !== S.id)).flatMap(e => e.pieces || []).filter(p => p.nom && !vues.has(cleP(p)) && vues.add(cleP(p)) && (!m || plat(`${p.nom} ${p.ref}`).includes(m))).slice(0, 12);
  const l = Pcs.chercher(v, q), exact = l.some(f => f.pieces.some(p => plat(p) === m));
  return `${deja.length ? `<section><h3>Déjà notées sur ce véhicule</h3><div class="puces">${deja.map(p => pucePiece(p.nom, p.ref)).join('')}</div></section>` : ''}${l.map(f => `<details ${m || S.familles?.has(f.nom) ? 'open' : ''} data-famille="${esc(f.nom)}"><summary>${ic(I[f.picto], 22)}<span>${f.nom}</span><small>${f.pieces.length}</small></summary><div class="puces">${f.pieces.map(p => pucePiece(p)).join('')}</div></details>`).join('')}${m && !exact ? `<button type="button" class="btn alt large" data-do="prendre" data-nom="${esc(q.trim())}" data-ref="">Ajouter « ${esc(q.trim())} »</button>` : ''}${v.energie ? '' : '<p class="dim">Précisez l’énergie dans la fiche du véhicule pour une liste plus juste.</p>'}`;
};
const dessineListe = () => { if ($('lp-corps') && !$('z-liste').hidden) $('lp-corps').innerHTML = corpsPieces(); };
/* sans titre écrit par la personne, les pièces choisies le remplissent */
const titrePieces = () => { const t = $('x-titre'); if (t.value.trim() && t.value !== S.titreAuto) return; const n = S.pieces.map(p => p.nom.trim()).filter(Boolean); t.value = S.titreAuto = n.length > 3 ? `${n.slice(0, 3).join(', ')} et ${n.length - 3} de plus` : n.join(', '); };
const dessineFactures = () => { $('z-factures').innerHTML = S.factures.map((f, i) => `<span>${lienFacture(f)}<button type="button" data-do="otefacture" data-i="${i}">Retirer</button></span>`).join('') + fichiers.map((f, i) => `<span>${esc(f.name)}<button type="button" data-do="otefichier" data-i="${i}">Retirer</button></span>`).join(''); };
const majForm = () => {
  if (S?.genre !== 'entretien') return;
  $('x-ctRes').closest('label').hidden = $('x-type').value !== CT;
  $('z-fait').hidden = $('x-type').value === CT;
  /* cases cochées d'après la saisie, tant que la personne n'y a pas touché */
  const ev = parId('vehicules', $('x-vehiculeId').value), possibles = ev ? elementsDe(ev) : Object.keys(ELEMENTS); Object.keys(ELEMENTS).forEach(k => { $('x-fait-' + k).closest('label').hidden = !possibles.includes(k); });
  if (!S.id && !S.faitMain) { const f = devine($('x-type').value, [$('x-titre').value, ...S.pieces.map(p => p.nom)].join(' ')); Object.keys(ELEMENTS).forEach(k => { $('x-fait-' + k).checked = f.includes(k) && possibles.includes(k); }); }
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
  const [t, corps, bouton = 'Enregistrer'] = formes[genre](S.base); S.bouton = bouton;
  $('dlg').innerHTML = `<form id="form" novalidate><h2 id="dlgt">${t}</h2>${corps}<div class="pied">${S.id && suppr[genre] ? '<button type="button" class="btn alt bad" data-do="supprimer">Supprimer</button>' : ''}<p class="err" id="err" role="alert" style="flex:1 1 100%" hidden></p><button type="button" class="btn alt" data-do="fermer" style="margin-left:auto">Annuler</button><button class="btn" id="ok">${bouton}</button></div></form>`;
  if (genre === 'entretien') { dessinePieces(); dessineFactures(); }
  if (base.type === REVISION) majRevision();
  majForm();
  if (!$('dlg').open) $('dlg').showModal();
};
/* ---------- Choix du véhicule dans des listes ---------- */
const ETAPES = ['type', 'marque', 'modele', 'annee', 'version', 'energie'], QUESTIONS = ['Quel véhicule ?', 'Quelle marque ?', 'Quel modèle ?', 'Quelle année ?', 'Quelle version ?', 'Quelle énergie ?'];
const SAISIES = {type: ['Swift Sport, Shadow 125, Kangoo…', 'Chercher un véhicule'], marque: ['Chercher une marque ou un modèle', 'Marque'], modele: ['Chercher ou écrire un modèle', 'Modèle'], version: ['Chercher ou écrire une version', 'Version']};
const LOUPE = '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', CROIX = '<path d="M6 6l12 12M18 6 6 18"/>';
const ouvrirChoix = (base = {}, retour = false) => {
  S = {genre: 'choix', id: base.id || '', base, retour, et: 0, c: {}, q: ''};
  Cat.charger().catch(() => {}).finally(() => { if (S?.genre === 'choix') { if (!Cat.pret()) S.panne = true; majListe(); } });
  dessineChoix(); if (!$('dlg').open) $('dlg').showModal();
};
const optChoix = (v, t, extra = '') => `<button type="button" class="opt" data-do="choix" data-v="${esc(v)}">${t}${extra}</button>`;
const groupe = (t, corps) => corps ? `<section>${t ? `<h3>${t}</h3>` : ''}${corps}</section>` : '';
const majListe = () => { if ($('cx-l')) $('cx-l').innerHTML = listeChoix(); };
/* Les versions d'une marque arrivent à part : la liste se redessine quand elles sont là. */
const versionsDe = (type, marque) => Cat.chargerVersions(type, marque).catch(() => { if (S?.genre === 'choix') S.panneV = true; }).then(() => { if (S?.genre === 'choix' && !sauterVersion() && (S.q.trim() || ETAPES[S.et] === 'version')) majListe(); });
const etiquette = v => `<b>${esc(v.nom)}</b><small>${[ENERGIES[v.energie], v.de && (v.de === v.a ? v.de : `${v.de} à ${v.a}`), v.gb && 'nom relevé au Royaume-Uni'].filter(Boolean).join(' · ')}</small>`;
const optVersion = (v, i, saut = '', avant = '') => `<button type="button" class="opt double" data-do="choix" data-v="${esc(v.nom)}" data-w="${i}"${saut}>${avant}${etiquette(v)}</button>`;
/* Résultats qui sautent des étapes : un modèle trouvé dans toutes les marques, ou une version précise. */
const raccourcis = (q, type, marque) => {
  const l = marque ? [] : Cat.partout(q, type), saut = (t, b, m) => ` data-t="${t}" data-b="${esc(b)}" data-m="${esc(m)}"`, vus = new Set(), vs = [];
  for (const x of marque ? [{type, marque}] : l.slice(0, 3)) {
    const k = x.type + x.marque; if (vus.has(k)) continue; vus.add(k);
    if (!Cat.versionsPretes(x.type, x.marque) && !(S.demandees ||= new Set()).has(k)) { S.demandees.add(k); versionsDe(x.type, x.marque); }
    vs.push(...Cat.chercherVersions(x.type, x.marque, q, 12).map(o => optVersion(o.v, o.i, saut(x.type, x.marque, o.modele), `<span>${esc(x.marque + ' ' + o.modele)}</span>`)));
  }
  return groupe('Versions trouvées', vs.length ? `<div class="opts larges">${vs.slice(0, 12).join('')}</div>` : '')
    + groupe('Modèles trouvés', l.length ? `<div class="opts larges">${l.map(x => `<button type="button" class="opt double" data-do="choix" data-v="${esc(x.nom)}"${saut(x.type, x.marque, x.nom)}><b>${esc(x.marque + ' ' + x.nom)}</b><small>${Cat.TYPES.find(t => t[0] === x.type)[1]}</small></button>`).join('')}</div>` : '');
};
const listeChoix = () => {
  const {c, q} = S, e = ETAPES[S.et], an = new Date().getFullYear();
  if (e === 'type' && q.trim()) return !Cat.pret() && !S.panne ? '<p class="dim">Chargement de la liste…</p>' : raccourcis(q, '', '') || '<p class="dim">Rien trouvé. Effacez, choisissez le type de véhicule, puis écrivez la marque et le modèle.</p>';
  if (e === 'type') return `<div class="grille types">${Cat.TYPES.map(([k, t, forme]) => `<button type="button" data-do="choix" data-v="${k}"><span class="im">${dessin({forme, couleur: '#8cc8ff'})}</span><b>${t}</b></button>`).join('')}</div>`;
  if (e === 'annee') {
    const m = Cat.modeles(c.type, c.marque).find(x => x.nom === c.modele), l = (de, a) => { const r = []; for (let i = de; i >= a; i--) r.push(optChoix(i, i)); return r.length ? `<div class="annees">${r.join('')}</div>` : ''; };
    const debut = m?.de ? Math.max(1920, m.de - 1) : 0, fin = m?.a ? Math.min(an, m.a + 1) : an;
    return debut ? groupe('Les plus probables', l(fin, debut)) + groupe('Autres années', l(an, fin + 1) + l(debut - 1, 1920)) : l(an, 1920);
  }
  if (e === 'energie') return `<div class="opts">${(c.type === 'moto' || c.type === 'quad' ? ['Essence', 'Électrique', 'Autre'] : c.type === 'sanspermis' ? ['Diesel', 'Électrique', 'Essence'] : ENERGIES).map(x => optChoix(x, x)).join('')}</div>`;
  if (!Cat.pret() && !S.panne) return '<p class="dim">Chargement de la liste…</p>';
  const ecrire = l => q.trim() && !Cat.exact(l, q) ? `<button type="button" class="btn alt large" data-do="choix" data-v="${esc(q.trim())}">Utiliser « ${esc(q.trim())} »</button>` : '';
  if (e === 'version') {
    const t = Cat.versions(c.type, c.marque, c.modele).map((v, i) => ({...v, i})); if (!t.length) return '<p class="dim">Chargement des versions…</p>';
    const vues = Cat.chercher(t, q), bonne = v => !c.annee || !v.de || v.de - 1 <= +c.annee && v.a + 1 >= +c.annee, l = x => x.length ? `<div class="opts larges">${x.map(v => optVersion(v, v.i)).join('')}</div>` : '';
    return groupe(c.annee ? `Vendues vers ${esc(c.annee)}, ou sans date connue` : '', l(vues.filter(bonne))) + groupe('Autres années', l(vues.filter(v => !bonne(v)))) + ecrire(t);
  }
  const tout = e === 'marque' ? Cat.marques(c.type) : Cat.modeles(c.type, c.marque), l = Cat.chercher(tout, q), opts = x => x.length ? `<div class="opts">${x.map(o => optChoix(o.nom, esc(o.nom))).join('')}</div>` : '';
  /* un début de marque suffit ; sinon la recherche va aussi voir dans les modèles et les versions */
  if (q.trim()) return opts(l) + (e === 'marque' && Cat.debute(tout, q) ? '' : raccourcis(q, c.type, e === 'marque' ? '' : c.marque)) + ecrire(tout);
  if (!tout.length) return `<p class="dim">${S.panne ? 'La liste n’a pas pu être chargée.' : 'Aucun modèle connu pour cette marque.'} Écrivez le nom ci-dessus.</p>`;
  const tri = (a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true});
  if (e === 'marque') return groupe('Les plus courantes', opts(tout.filter(m => m.rang).sort((a, b) => a.rang - b.rang))) + groupe('Toutes les marques', opts([...tout].sort(tri)));
  return tout.length > 16 ? groupe('Les plus courants', opts(tout.slice(0, 12))) + groupe('Tous les modèles', opts([...tout].sort(tri))) : opts(tout);
};
const dessineChoix = () => {
  const e = ETAPES[S.et], saisie = SAISIES[e], deja = [S.c.marque, S.c.modele, S.c.annee].filter(Boolean).join(' ');
  $('dlg').innerHTML = `<form id="f-choix" class="photo choisir"><div class="tete"><div class="tt">${S.et || S.retour ? `<button type="button" class="rond" data-do="choixretour" aria-label="Revenir">${ic(I.retour)}</button>` : ''}<h2 id="dlgt" tabindex="-1">${QUESTIONS[S.et]}</h2><button type="button" class="rond" data-do="fermer" aria-label="Fermer">${ic(CROIX)}</button></div>${deja ? `<p class="dim">${esc(deja)}</p>` : ''}${saisie ? `<div class="recherche">${ic(LOUPE, 22)}<input id="cx-q" type="search" enterkeyhint="done" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="80" placeholder="${saisie[0]}" aria-label="${saisie[1]}" value="${esc(S.q)}"></div>` : ''}</div><div id="cx-l" class="pile-c">${listeChoix()}</div><div class="fin">${S.et > 2 ? '<button type="button" class="lien" data-do="choix" data-v="">Je ne sais pas</button>' : '<button type="button" class="lien" data-do="choixmain">Remplir la fiche moi-même</button>'}${saisie ? '<p class="credit">D’après <a href="https://vehiclesdb.com" target="_blank" rel="noopener">VehiclesDB</a> et <a href="https://github.com/mirkobechini/openvehicle-data" target="_blank" rel="noopener">openvehicle-data</a> (CC BY 4.0), l’ADEME, les registres néerlandais et britannique et open-ev-data, complétés pour la France. <a href="catalogue/LICENCES.md" target="_blank" rel="noopener">Sources</a></p>' : ''}</div></form>`;
  $('dlg').scrollTop = 0; $('dlgt').focus();
};
const finirChoix = () => {
  const {type, marque, modele, annee, version, energie, forme} = S.c, b = S.base, ancien = {auto: 'citadine', utilitaire: 'utilitaire', moto: 'moto', quad: 'moto', sanspermis: 'citadine', campingcar: 'utilitaire'}[type];
  /* une carrosserie déjà choisie reste si elle va avec le type */
  const garde = b.forme && (type === 'auto' ? !['moto', 'utilitaire'].includes(b.forme) : b.forme === ancien);
  const d = {...b, ...(type ? {marque: marque ?? b.marque ?? '', modele: marque ? modele || '' : b.modele || '', version: marque ? version || '' : b.version || '', forme: forme || (garde ? b.forme : ancien)} : {}), ...(annee ? {annee} : {}), ...(energie ? {energie} : {})};
  ouvrir('vehicule', d); S.modifie = !!type || !!d.marque; $('dlg').scrollTop = 0;
};
/* v : valeur choisie ; w : rang de la version ; t, b, m : type, marque et modèle quand la recherche saute des étapes */
const choisir = ({v, w, t, b, m}) => {
  const c = S.c, e = m ? 'modele' : ETAPES[S.et];
  if (m) { c.type = t; c.marque = b; c.modele = m; S.et = 2; } else c[e] = v;
  if (e === 'modele') c.forme = Cat.modeles(c.type, c.marque).find(x => x.nom === c.modele)?.forme || '';
  if (w) { const x = Cat.versions(c.type, c.marque, c.modele)[w]; c.version = x.nom; c.energie = ENERGIES[x.energie]; }
  /* la version et l'énergie déjà connues ne sont pas redemandées */
  do S.et++; while (c[ETAPES[S.et]]);
  if (S.et >= ETAPES.length) return finirChoix();
  S.q = ''; if (c.marque) versionsDe(c.type, c.marque);
  if (!sauterVersion()) dessineChoix();
};
/* Aucune version connue pour ce modèle : l'étape est passée, le champ reste dans la fiche. */
const sauterVersion = () => {
  if (ETAPES[S.et] !== 'version' || Cat.versions(S.c.type, S.c.marque, S.c.modele).length || !S.panneV && !Cat.versionsPretes(S.c.type, S.c.marque)) return false;
  S.et++; S.q = ''; dessineChoix(); return true;
};
const reculer = () => {
  if (!S.et) return S.retour ? (S.c = {}, finirChoix()) : fermer();
  do delete S.c[ETAPES[S.et--]]; while (ETAPES[S.et] === 'version' && !Cat.versions(S.c.type, S.c.marque, S.c.modele).length);
  for (const e of [ETAPES[S.et], 'version', 'energie']) delete S.c[e];
  S.q = ''; dessineChoix();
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
/* Remplit les champs vides (et la date du jour proposée) ; la personne vérifie avant d'enregistrer. */
const lireFacture = async f => {
  const s = S, dit = t => { if (S === s && $('x-lire-etat')) $('x-lire-etat').textContent = t; }; s.modifie = true; dit('Préparation de la lecture…');
  if (s.lecture) return; s.lecture = true;
  let r; try { r = analyser(await lireFichier(f, p => dit(`Lecture… ${Math.round(p * 100)} %`)), D); }
  catch { s.lecture = false; return dit('Cette facture n’a pas pu être lue. Vérifiez la connexion pour le premier usage, ou remplissez à la main.'); }
  s.lecture = false; if (S !== s) return;
  const vu = [], met = (id, v, nom) => { if (v == null || v === '' || $(id).value.trim()) return; $(id).value = v; $(id).classList.add('lu'); vu.push(nom); };
  if (r.vehiculeId) met('x-vehiculeId', r.vehiculeId, 'véhicule');
  met('x-type', r.type, 'type'); met('x-titre', r.titre, 'travaux');
  if (r.date && !s.id && $('x-date').value === jour()) { $('x-date').value = r.date; $('x-date').classList.add('lu'); vu.push('date'); }
  met('x-km', r.km, 'kilométrage'); met('x-total', nb(r.total), 'total'); met('x-mainOeuvre', nb(r.mainOeuvre), 'main-d’œuvre');
  if ((r.garageId || r.garageNom) && !s.id && !$('x-garageId').value) { $('x-gar').checked = true; $('x-garageId').value = r.garageId || '+'; if (r.garageNom) $('x-garageNom').value = r.garageNom; vu.push('garage'); }
  if (r.pieces.length && !s.pieces.some(p => p.nom)) { s.pieces = r.pieces.map(p => ({nom: p.nom, ref: p.ref, qte: nb(p.qte), prix: nb(p.prix)})); dessinePieces(); vu.push(pl(r.pieces.length, 'pièce')); }
  if (actif() && f.size <= 32 * 1048576 && ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(f.type) && !fichiers.some(x => x.name === f.name && x.size === f.size)) { fichiers.push(f); dessineFactures(); }
  majRevision(); majForm();
  dit(vu.length ? `Trouvé : ${vu.join(', ')}. Vérifiez chaque champ encadré avant d’enregistrer${r.pieces.length ? ', les prix des pièces sont souvent hors taxes' : ''}.` : 'Rien de lisible sur cette facture. Essayez une photo bien droite et nette, ou le PDF d’origine.');
};
const fermer = () => { if (occupe) return; S = null; fichiers = []; $('dlg').close(); };
const erreur = (m, id) => { $('err').textContent = m; $('err').hidden = false; if (id) $(id)?.focus(); };
const messageErreur = e => e?.texte || 'L’enregistrement n’a pas abouti. Réessayez.';
const val = id => $(id)?.value.trim() || '';
const nombre = (id, lab, entier) => { const n = lire(val(id)); if (Number.isNaN(n) || (entier && n != null && !Number.isInteger(n))) throw {champ: id, message: `${lab} : entrez un nombre valide.`}; return n; };
const exige = (id, m) => { const v = val(id); if (!v) throw {champ: id, message: m}; return v; };
const ecrire = (col, id, data) => db.set(col + '/' + id, data);
/* ce que contient le formulaire du véhicule */
const vehiculeSaisi = () => { const b = S.base; return {...b, nom: val('x-nom'), marque: val('x-marque'), modele: val('x-modele'), version: val('x-version'), annee: val('x-annee'), immat: val('x-immat').toUpperCase(), dateFab: val('x-dateFab'), dateCirc: val('x-dateCirc'), ctDate: val('x-ctDate'), ctSans: $('x-ctSans').checked, hiver: $('x-hiver') ? {fait: b.hiver?.fait || '', non: $('x-hiver').checked} : b.hiver || null, dateAchat: val('x-dateAchat'), forme: val('x-forme'), couleur: val('x-couleur'), energie: val('x-energie'), conducteur: val('x-conducteur'), vin: val('x-vin').toUpperCase(), notes: val('x-notes'), archive: !!$('x-archive')?.checked, cree: b.cree || Date.now()}; };
const enreg = {
  async favori() { const v = outilV(), id = S.nouvelId ||= uid(), {de, a, tar, tsans} = S.base, nom = exige('x-nom', 'Donnez un nom à ce trajet.'); F.fav = id; await db.update('vehicules/' + v.id, {trajets: [...(v.trajets || []), {id, nom, de, a, tar, tsans}]}); },
  async plan() {
    const b = S.base, type = exige('x-type', 'Choisissez le type.');
    const d = {vehiculeId: exige('x-vehiculeId', 'Choisissez un véhicule.'), type, titre: val('x-titre') || type, date: exige('x-date', 'Indiquez la date prévue.'), alerte: exige('x-alerte', 'Indiquez la date de l’alerte.'), heure: exige('x-heure', 'Indiquez l’heure de l’alerte.'), notes: val('x-notes'), fait: false, cree: b.cree || Date.now()};
    const [h, m] = d.heure.split(':').map(Number), quand = versDate(d.alerte); quand.setHours(h, m);
    if (quand <= new Date() && (d.alerte !== b.alerte || d.heure !== b.heure)) throw {champ: 'x-alerte', message: 'L’alerte doit être dans le futur.'};
    d.quand = quand.toISOString();
    await ecrire('planifies', S.id || (S.nouvelId ||= uid()), d);
  },
  async vehicule() {
    const d = vehiculeSaisi();
    delete d.kmSaisi;
    if (!nomV(d)) throw {champ: 'x-marque', message: 'Donnez un nom, une marque ou un modèle.'};
    if (d.annee && !(/^\d{4}$/.test(d.annee) && +d.annee >= 1885 && +d.annee <= new Date().getFullYear() + 1)) throw {champ: 'x-annee', message: 'Écrivez l’année avec quatre chiffres.'};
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
  async plein() {
    const vehiculeId = exige('x-vehiculeId', 'Choisissez un véhicule.'), date = exige('x-date', 'Indiquez la date.'), km = nombre('x-km', 'Kilométrage', true), qte = nombre('x-qte', 'Quantité');
    if (km == null) throw {champ: 'x-km', message: 'Indiquez le kilométrage.'};
    if (!qte) throw {champ: 'x-qte', message: 'Indiquez la quantité.'};
    await ecrire('releves', S.id || (S.nouvelId ||= uid()), {vehiculeId, km, date, qte, unite: val('x-unite'), prix: nombre('x-prix', 'Prix'), complet: $('x-complet').checked, cree: S.base.cree || Date.now()});
  },
  async ech() {
    const b = S.base, type = val('x-type'), date = exige('x-date', 'Indiquez la date de la prochaine échéance.'), mois = +val('x-mois'), avant = val('x-avant'), fin = val('x-fin');
    if (fin && fin < date) throw {champ: 'x-fin', message: 'La dernière échéance doit venir après la prochaine.'};
    const demain = ajoute(jour(), {jours: 1}), suite = b.date === date && b.mois === mois;
    /* échéance déjà proche : l'alerte part demain plutôt que jamais */
    let alerte = avant === '' ? '' : ajoute(date, {jours: -avant}); if (alerte && alerte < demain && date >= demain && !(suite && alerte === b.alerte)) alerte = demain;
    await ecrire('planifies', S.id || (S.nouvelId ||= uid()), {ech: true, vehiculeId: exige('x-vehiculeId', 'Choisissez un véhicule.'), type, titre: val('x-titre') || type, montant: nombre('x-montant', 'Montant'), date, mois, fin, avant: avant === '' ? '' : +avant, debut: suite ? b.debut || date : date, rang: suite ? b.rang || 0 : 0, tacite: $('x-tacite').checked, alerte, heure: '09:00', quand: alerte ? instant(alerte) : '', notes: val('x-notes'), fait: false, cree: b.cree || Date.now()});
  },
  async reglages() {
    const v = S.base, reglages = {};
    for (const k of elementsDe(v)) reglages[k] = {km: nombre(`x-${k}-km`, ELEMENTS[k], true) || 0, mois: nombre(`x-${k}-mois`, ELEMENTS[k], true) || 0};
    await db.update('vehicules/' + v.id, {reglages});
  },
  async dossier() { S.pdf = await creerDossier(parId('vehicules', S.id), {prix: $('x-d-prix').checked, immat: $('x-d-immat').checked, etat: $('x-d-etat').checked}); },
  async garage() { await ecrire('garages', S.id || (S.nouvelId ||= uid()), {nom: exige('x-nom', 'Indiquez le nom du garage.'), tel: val('x-tel'), adresse: val('x-adresse'), notes: val('x-notes')}); },
  async entretien() {
    const b = S.base, par = $('x-gar').checked ? 'garage' : 'moi';
    const d = {vehiculeId: exige('x-vehiculeId', 'Choisissez un véhicule.'), type: exige('x-type', 'Choisissez le type.'), titre: exige('x-titre', 'Décrivez les travaux effectués.'), date: exige('x-date', 'Indiquez la date.'), km: nombre('x-km', 'Kilométrage', true), par, garageId: '', mainOeuvre: nombre('x-mainOeuvre', 'Main-d’œuvre'), total: nombre('x-total', 'Total payé'), prochainDate: val('x-prochainDate'), prochainKm: nombre('x-prochainKm', 'Kilométrage à refaire', true), notes: val('x-notes'), cree: b.cree || Date.now()};
    if (d.type === CT) { d.ctRes = val('x-ctRes'); d.fait = []; } else { d.fait = Object.keys(ELEMENTS).filter(k => $('x-fait-' + k).checked && !$('x-fait-' + k).closest('label').hidden); d.suivi = 2; }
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
      const g = await Ph.alleger(f), r = await assets.upload(g);
      S.factures.push({id: r.id, nom: g.name}); fichiers.shift(); dessineFactures();
    }
    d.factures = S.factures;
    await ecrire('entretiens', S.id || (S.nouvelId ||= uid()), d);
    if (!S.id) for (const p of plansFaits(d)) await db.update('planifies/' + p.id, {fait: true});
    if (S.planDe) await db.update('planifies/' + S.planDe, {fait: true});
    if (S.rappelDe) await db.update('entretiens/' + S.rappelDe, {rappelFait: true});
    for (const f of S.retirees) try { await assets.delete(f.id); } catch {}
  }
};
const sansId = ({id, rappelDe, planDe, ...d}) => d;
/* ---------- Dossier de revente ---------- */
const creerDossier = async (v, o) => {
  const l = recents(D.entretiens.filter(e => e.vehiculeId === v.id)), k = kmDe(v.id), c = controle(v), p = Ph.photo(v), eu = n => feur(n);
  const svg = () => { const d = new DOMParser().parseFromString(dessin(v), 'text/html').querySelector('svg'); d.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); d.setAttribute('width', 960); d.setAttribute('height', 640); d.removeAttribute('style'); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(d)); };
  let image = null, credit = '';
  if (p) try { image = await jpeg(p.src); if (p.p) credit = `Photo du modèle : ${p.a || 'auteur inconnu'}${p.l ? ', ' + p.l : ''}, Wikimedia Commons.`; } catch {}
  if (!image) image = await jpeg(svg()).catch(() => null);
  return dossier({titre: nomV(v), sousTitre: [v.nom && [v.marque, v.modele].filter(Boolean).join(' '), v.version, v.energie, age(v)].filter(Boolean).join(' · '), image, credit, le: fdate(jour()),
    faits: [['Année', v.annee], ['Kilométrage', k ? `${fkm(k.km)} (${fdate(k.date)})` : ''], ['Prochain contrôle technique', c.date ? `au plus tard le ${fdate(c.date)}` : ''], ['1re immatriculation', fdate(v.dateCirc)], ['Date de fabrication', fdate(v.dateFab)], ['Acheté le', fdate(v.dateAchat)], ['Énergie', v.energie], ...(o.immat ? [['Immatriculation', v.immat], ['N° de série (VIN)', v.vin]] : [])].filter(x => x[1]),
    etat: o.etat ? jauges(v).filter(j => !j.inconnu && j.k !== 'ct').map(j => [j.nom, `${etatJ(j)}, ${detailJ(j).toLowerCase()}`]) : [],
    releves: relevesDe(v.id).filter(r => r.date).reverse().map(r => ({date: r.date, km: r.km, jour: fdate(r.date)})),
    entretiens: l.map(e => ({date: fdate(e.date), km: fkm(e.km), titre: e.titre, prix: o.prix && cout(e) ? eu(cout(e)) : '', par: [e.type, auteur(e)].join(' · '), lignes: [e.type === CT && {ok: 'Résultat favorable', cv: 'Contre-visite demandée'}[e.ctRes], ...(e.pieces || []).map(p => `${(p.qte ?? 1) !== 1 ? fnum(p.qte) + ' x ' : ''}${p.nom}${p.ref ? ` (réf. ${p.ref})` : ''}${o.prix && p.prix != null ? ', ' + eu(p.prix * (p.qte ?? 1)) : ''}`), (e.factures || []).length && `Facture : ${e.factures.map(f => f.nom).join(', ')}`].filter(Boolean)})),
    total: o.prix && depense(l) ? eu(depense(l)) : ''});
};
const montrerDossier = () => {
  const nom = `carnet-${plat(nomV(S.base)).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${jour()}.pdf`, f = new File([S.pdf], nom, {type: 'application/pdf'}); S.fichier = f; S.modifie = false;
  $('dlg').innerHTML = `<form id="form"><h2 id="dlgt">Votre dossier est prêt</h2><p>${esc(nom)}</p><div class="actions"><button type="button" class="btn" data-do="pdfgarder">Télécharger</button>${navigator.canShare?.({files: [f]}) ? '<button type="button" class="btn alt" data-do="pdfpartager">Partager</button>' : ''}</div><div class="pied"><button type="button" class="btn alt" data-do="fermer" style="margin-left:auto">Fermer</button></div></form>`;
};
const effacerEntretien = async e => { await db.delete('entretiens/' + e.id); for (const f of e.factures || []) try { await assets.delete(f.id); } catch {} };
const suppr = {
  async vehicule(id) { for (const e of D.entretiens.filter(e => e.vehiculeId === id)) await effacerEntretien(e); for (const r of D.releves.filter(r => r.vehiculeId === id)) await db.delete('releves/' + r.id); for (const p of D.planifies.filter(p => p.vehiculeId === id)) await db.delete('planifies/' + p.id); const v = parId('vehicules', id), autre = D.vehicules.find(x => x.id !== id), permis = autre ? (v.papiers || []).filter(p => p.genre === PERMIS) : []; /* les trajets favoris et le permis servent à tous les véhicules : ils passent à un autre */ if (autre && (v.trajets?.length || permis.length)) await db.update('vehicules/' + autre.id, {trajets: [...(autre.trajets || []), ...(v.trajets || [])], papiers: [...(autre.papiers || []), ...permis]}); await db.delete('vehicules/' + id); for (const f of [v.photo, ...(v.papiers || []).filter(p => !permis.includes(p))]) if (f?.id) try { await assets.delete(f.id); } catch {} location.hash = 'vehicules'; },
  plan: id => db.delete('planifies/' + id),
  ech: id => db.delete('planifies/' + id),
  plein: id => db.delete('releves/' + id),
  releve: id => db.delete('releves/' + id),
  garage: id => db.delete('garages/' + id),
  entretien: id => effacerEntretien(parId('entretiens', id))
};
const travailler = async (fn, fini) => {
  if (occupe) return; 
  occupe = true; $('ok').disabled = true; $('ok').textContent = 'Enregistrement…'; $('err').hidden = true;
  try { await fn(); occupe = false; if (S?.pdf) return montrerDossier(); fermer(); toast(fini); }
  catch (e) { occupe = false; $('ok').disabled = false; $('ok').textContent = S.bouton; e?.champ ? erreur(e.message, e.champ) : erreur(messageErreur(e)); }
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
const avecV = (d, genre) => {
  const act = D.vehicules.filter(v => !v.archive);
  if (!act.length) { ouvrir('vehicule'); return toast('Ajoutez d’abord un véhicule.'); }
  ouvrir(genre, {vehiculeId: d.v || (act.length === 1 ? act[0].id : '')});
};
/* sur la fiche d'un véhicule, seulement lui ; ailleurs et dans la bande, toutes les voitures du rappel */
const reglerHiver = async (d, f, dit) => { const [p, id] = route(), h = rappels(p === 'vehicule' && !d.tous ? id : undefined).find(r => r.e.hiver)?.e; if (!h) return; try { for (const v of h.vs) await db.update('vehicules/' + v.id, {hiver: {...v.hiver, ...f(h)}}); toast(dit); } catch (e) { toast(messageErreur(e)); } };
const actions = {
  facture: async d => {
    /* l'onglet s'ouvre pendant le toucher, sinon le navigateur le bloque */
    const w = window.open('', '_blank');
    try { const u = await assets.adresse(d.id); w ? w.location.replace(u) : location.assign(u); } catch (e) { w?.close(); toast(messageErreur(e)); }
  },
  google: (d, b) => auCompte(b, P.google),
  /* aucun e-mail ne part de Carask : la connexion Google avec la même adresse est le seul autre chemin vers le compte */
  oubli: () => { $('c-err').textContent = infos.google ? 'Carask n’envoie pas d’e-mail. Si votre adresse est aussi celle d’un compte Google, touchez « Continuer avec Google » : vous retrouverez vos fiches.' : 'Carask n’envoie pas d’e-mail et ne peut pas donner un nouveau mot de passe.'; },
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
  vehicule: d => d.id ? ouvrir('vehicule', parId('vehicules', d.id)) : ouvrirChoix(),
  choisir: () => ouvrirChoix({...vehiculeSaisi(), id: S.id || undefined, kmSaisi: val('x-km')}, true),
  choix: d => choisir(d), choixretour: reculer, choixmain: finirChoix,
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
  plein: d => { if (d.id) return ouvrir('plein', parId('releves', d.id)); avecV(d, 'plein'); },
  ech: d => { if (d.id) return ouvrir('ech', parId('planifies', d.id)); avecV(d, 'ech'); },
  echfait: async d => { const p = parId('planifies', d.id), s = suivante(p); try { await db.update('planifies/' + p.id, {fait: true}); if (s) await ecrire('planifies', s.id, s.d); toast(s ? `C’est noté. Prochaine échéance le ${fdate(s.d.date)}.` : 'C’est noté.'); } catch (e) { toast(messageErreur(e)); } },
  ctfait: d => ouvrir('entretien', {vehiculeId: d.id.slice(3), titre: CT, type: CT, par: 'garage'}),
  jauge: d => d.k === 'ct' ? ouvrir('entretien', {vehiculeId: d.id, titre: CT, type: CT, par: 'garage'}) : ouvrir('entretien', {vehiculeId: d.id, titre: {huile: 'Vidange', pneus: 'Changement des pneus', freins: 'Plaquettes de frein', liqFrein: 'Changement du liquide de frein', filtreAir: 'Changement du filtre à air', habitacle: 'Changement du filtre d’habitacle', filtreGazole: 'Changement du filtre à gazole', batterie: 'Changement de la batterie', distrib: 'Changement de la distribution'}[d.k], type: d.k === 'huile' ? REVISION : 'Réparation'}),
  reglages: d => ouvrir('reglages', parId('vehicules', d.id)),
  dossier: d => ouvrir('dossier', parId('vehicules', d.id)),
  pdfgarder: () => telecharger(S.fichier.name, S.fichier),
  pdfpartager: () => navigator.share({files: [S.fichier], title: S.fichier.name}).catch(e => { if (e.name !== 'AbortError') toast('Le partage n’a pas abouti. Téléchargez plutôt le PDF.'); }),
  campagne: async d => { try { await db.update('vehicules/' + d.id, {campagnes: {...parId('vehicules', d.id).campagnes, [d.n]: d.r}}); toast(d.r === 'fait' ? 'Noté comme réparé.' : 'Rappel écarté.'); } catch (e) { toast(messageErreur(e)); } },
  rappelsvus: async d => { const v = parId('vehicules', d.id); try { await db.update('vehicules/' + d.id, {rcVus: [...new Set([...(v.rcVus || []), ...Camp.campagnes(v).liste.map(x => x.n)])]}); toast('Ces rappels restent sur la fiche du véhicule.'); } catch (e) { toast(messageErreur(e)); } },
  toutescampagnes: () => { F.campagnes = true; rendre(); },
  ton: (d, b) => { window.ton(d.id); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  toutpleins: () => { F.pleins = true; rendre(); },
  planfait: d => { const p = parId('planifies', d.id); ouvrir('entretien', {vehiculeId: p.vehiculeId, titre: p.titre, type: p.type, notes: p.notes, planDe: p.id}); },
  refait: d => { const e = parId('entretiens', d.id); ouvrir('entretien', {vehiculeId: e.vehiculeId, titre: e.titre, type: e.type, par: e.par, garageId: e.garageId, rappelDe: e.id}); },
  hiverfait: d => reglerHiver(d, h => ({fait: h.prochainDate}), 'C’est noté.'),
  hiveroff: d => reglerHiver(d, () => ({non: true}), 'Vous n’aurez plus ce rappel. Il se remet dans la fiche du véhicule.'),
  bande: () => { Bande.ouverte = !Bande.ouverte; dessineBande(); $('bande').querySelector('.ba')?.focus(); },
  plustard: d => { localStorage.setItem('al-tard', JSON.stringify({le: jour(), ids: [...reportes(), d.id]})); Bande.ouverte = false; dessineBande(); toast('Carask vous le redira demain.'); },
  clore: async d => { try { await db.update('entretiens/' + d.id, {rappelFait: true}); toast('Rappel clos.'); } catch (e) { toast(messageErreur(e)); } },
  /* un seul bouton pour prévoir : un entretien à faire, ou une échéance à payer */
  prevoir: d => {
    S = {genre: 'prevoir'};
    $('dlg').innerHTML = `<form id="form"><h2 id="dlgt">Que voulez-vous planifier ?</h2><div class="opts larges">${[['plan', 'Un entretien', 'Révision, pneus, contrôle technique, réparation'], ['ech', 'Une échéance', 'Assurance, crédit, vignette, stationnement']].map(([k, t, s]) => `<button type="button" class="opt double" data-do="${k}" data-v="${esc(d.v || '')}"><b>${t}</b><small>${s}</small></button>`).join('')}</div><div class="pied"><button type="button" class="btn alt" data-do="fermer" style="margin-left:auto">Annuler</button></div></form>`;
    if (!$('dlg').open) $('dlg').showModal();
  },
  km: () => { const act = D.vehicules.filter(v => !v.archive); act.length === 1 ? ouvrir('releve', {vehiculeId: act[0].id}) : ouvrir('releve', {choix: true}); },
  depensesv: d => { F.vd = d.id; location.hash = 'depenses'; },
  ici: () => { F.ville = ''; $('f-ville').value = ''; Carb.chercherIci(carburant(), +F.rayon); },
  adresse: d => { const c = Iti.T.champ, x = Iti.choisir(d.i); if (!x) return; const k = c === 'de' ? 'tde' : 'ta', autre = c === 'de' ? 'a' : 'de'; F.fav = ''; F[k] = x.nom; F.tkm = F.tpeage = ''; $('f-' + k).value = x.nom; $('f-tkm').value = $('f-tpeage').value = ''; majProps(); if (Iti.T[autre]) { $('f-' + k).blur(); lancerTrajet(); } else $(autre === 'a' ? 'f-ta' : 'f-tde').focus(); },
  partir: async (d, b) => { b.disabled = true; Iti.fermer(); majProps(); try { const x = await Iti.ici(); Iti.T.de = x; F.fav = ''; F.tde = x.nom; F.tkm = F.tpeage = ''; if (route()[0] === 'trajet') { rendre(); lancerTrajet(); } } catch (e) { toast(String(e)); } b.disabled = false; },
  inverser: () => { Iti.fermer(); Iti.inverser(); [F.tde, F.ta] = [F.ta, F.tde]; F.fav = ''; F.tkm = F.tpeage = ''; rendre(); lancerTrajet(); },
  garder: () => { const p = x => x.nom === 'Ma position' ? {ici: true} : {nom: x.nom, lat: x.lat, lon: x.lon}; ouvrir('favori', {de: p(Iti.T.de), a: p(Iti.T.a), tar: F.tar, tsans: F.tsans}); },
  oterfavori: async () => { const t = favoris().find(x => x.id === F.fav); F.fav = ''; if (!t) return rendre(); try { await db.update('vehicules/' + t.v.id, {trajets: t.v.trajets.filter(x => x.id !== t.id)}); toast('Trajet retiré des favoris.'); } catch (e) { toast(messageErreur(e)); } },
  favori: async (d, b) => {
    const t = favoris().find(x => x.id === d.id); if (!t) return; Iti.fermer(); b.disabled = true;
    try {
      const lieu = x => x.ici ? Iti.ici() : {...x}, de = await lieu(t.de), a = await lieu(t.a);
      Object.assign(Iti.T, {de, a}); Object.assign(F, {fav: t.id, tde: de.nom, ta: a.nom, tkm: '', tpeage: '', tar: t.tar || '', tsans: t.tsans || ''});
      if (route()[0] === 'trajet') { rendre(); lancerTrajet(); }
    } catch (e) { toast(String(e)); }
    b.disabled = false;
  },
  commune: d => Carb.chercherLieu(Carb.R.choix[d.i], carburant(), +F.rayon),
  filtre: d => { F[d.c] = d.id; if (d.c === 'ov') F.tcl = F.tc = F.tp = ''; rendre(); if (route()[0] === 'trajet') lancerTrajet(); },
  otepapier: async (d, b) => {
    if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Confirmer'; return; }
    try { await db.update('vehicules/' + d.v, {papiers: (parId('vehicules', d.v).papiers || []).filter(p => p.id !== d.id)}); assets.delete(d.id).catch(() => {}); toast('Papier retiré.'); } catch (e) { toast(messageErreur(e)); }
  },
  photo: d => ouvrirPhoto(parId('vehicules', d.id)),
  phchoix: async d => { const x = S.trouvees[d.i]; await mettrePhoto({u: x.u, p: x.p, a: x.a, l: x.l}); },
  phdessin: () => mettrePhoto({dessin: true}),
  voirg: d => { Object.assign(F, {q: '', v: '', type: '', par: d.id}); location.hash = 'entretiens'; },
  csv,
  fermer,
  pieces: (d, b) => { const z = $('z-liste'), ouvre = z.hidden; z.hidden = !ouvre; b.setAttribute('aria-expanded', ouvre); if (ouvre) { S.familles ||= new Set(); z.innerHTML = `<div class="recherche">${ic(LOUPE, 22)}<input id="lp-q" type="search" enterkeyhint="done" autocomplete="off" maxlength="60" placeholder="Chercher une pièce" aria-label="Chercher une pièce" value="${esc(S.qPiece || '')}"></div><div id="lp-corps">${corpsPieces()}</div>`; } },
  aideref: d => { S.aideRef = S.aideRef === +d.i ? null : +d.i; dessinePieces(); },
  copiervin: async d => { try { await navigator.clipboard.writeText(d.vin); toast('N° de série copié.'); } catch { toast('La copie n’a pas marché. Appuyez longuement sur le numéro.'); } },
  prendre: d => {
    const meme = p => d.ref ? cleP(p) === cleP(d) : plat(p.nom).trim() === plat(d.nom).trim(), i = S.pieces.findIndex(meme), p = S.pieces[i];
    if (p && ((p.ref && !d.ref) || p.prix)) return toast('Cette pièce a déjà une référence ou un prix. Retirez-la avec la croix, au-dessus de la liste.');
    if (p) S.pieces.splice(i, 1); else { const vide = S.pieces.findIndex(p => !p.nom && !p.ref && !p.prix), n = {nom: d.nom, ref: d.ref, qte: '1', prix: ''}; vide < 0 ? S.pieces.push(n) : S.pieces[vide] = n; }
    S.modifie = true; titrePieces(); dessinePieces(); dessineListe(); majForm();
  },
  piece: () => { S.pieces.push({nom: '', ref: '', qte: '1', prix: ''}); dessinePieces(); $('p-nom-' + (S.pieces.length - 1)).focus(); },
  otepiece: d => { S.aideRef = null; S.pieces.splice(d.i, 1); titrePieces(); dessinePieces(); dessineListe(); majForm(); },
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
  const vers = ev.target.closest('[data-vers]'); if (vers) setTimeout(() => $(vers.dataset.vers)?.scrollIntoView({block: 'center'}), 80);
  const o = ev.target.closest('[data-ouvre]'); if (o) ouverts.add(o.dataset.ouvre);
  if (ev.target.closest('#loupe')) setTimeout(() => $('f-q')?.focus(), 30);
  const b = ev.target.closest('[data-do]'); if (!b || (occupe && $('dlg').contains(b))) return;
  actions[b.dataset.do](b.dataset, b);
});
document.addEventListener('toggle', ev => { const fa = ev.target.dataset?.famille; if (fa && S?.familles && !S.qPiece) ev.target.open ? S.familles.add(fa) : S.familles.delete(fa); const id = ev.target.dataset?.id; if (id && ev.target.matches('details')) ev.target.open ? ouverts.add(id) : ouverts.delete(id); }, true);
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.f) { F[t.dataset.f] = t.value; if (t.tagName === 'SELECT' && ['type', 'par'].includes(t.dataset.f)) t.classList.toggle('on', !!t.value); $('liste').innerHTML = listes[route()[0]](); }
  if (t.dataset.adr) { F.fav = ''; $('favs')?.querySelector('.on')?.classList.remove('on'); F[t.id.slice(2)] = t.value; Iti.saisir(t.dataset.adr, t.value); $('liste').innerHTML = listes.trajet(); return; }
  if (t.dataset.p) S.pieces[t.dataset.i][t.dataset.p] = t.value;
  if (t.id.startsWith('x-fait-')) S.faitMain = true;
  if (t.id === 'lp-q') { S.qPiece = t.value; dessineListe(); return; }
  if (t.id === 'cx-q') { S.q = t.value; $('cx-l').innerHTML = listeChoix(); return; }
  if (S && S.genre !== 'photo') S.modifie = true;
  t.classList.remove('lu');
  if (t.id !== 'x-fichiers') majForm();
});
document.addEventListener('change', ev => {
  if (ev.target.dataset.papier) { const l = [...ev.target.files]; ev.target.value = ''; const bons = l.filter(f => f.size <= 32 * 1048576); if (bons.length < l.length) toast('32 Mo maximum par fichier.'); return ajouterPapiers(ev.target.dataset.id, ev.target.dataset.papier, bons); }
  if (ev.target.id === 'x-type' || ev.target.id === 'x-date') { majRevision(); majForm(); }
  if (ev.target.id === 'f-tsans') lancerTrajet();
  if (['f-carb', 'f-rayon'].includes(ev.target.id) && Carb.R.lieu && Carb.R.etat !== 'choix') Carb.chercherLieu(Carb.R.lieu, carburant(), +F.rayon);
  if (S?.genre === 'entretien' && ev.target.id === 'x-vehiculeId') { dessineListe(); dessinePieces(); }
  if (S?.genre === 'plein' && ev.target.id === 'x-vehiculeId') $('x-unite').value = parId('vehicules', ev.target.value)?.energie === 'Électrique' ? 'kWh' : 'L';
  if (S?.genre === 'ech' && ev.target.id === 'x-mois' && !S.id) $('x-avant').value = +ev.target.value && +ev.target.value < 6 ? '' : '30';
  if (ev.target.id === 'c-import') { const f = ev.target.files[0]; ev.target.value = ''; if (f) auCompte(null, async () => { const n = await P.importer(f, avancement); if ($('c-etat')) $('c-etat').textContent = ''; toast(n ? `${pl(n, 'fiche')} importée${n > 1 ? 's' : ''}.` : 'Toutes ces fiches étaient déjà là.'); }); return; }
  if (ev.target.id === 'ph-fichier') { const f = ev.target.files[0]; ev.target.value = ''; if (f) (async () => { const s = S; $('ph-etat').textContent = 'Envoi de la photo…'; try { const id = await Ph.envoyer(f); if (S === s) await mettrePhoto({id}); else assets.delete(id).catch(() => {}); } catch (e) { if (S === s) $('ph-etat').textContent = messageErreur(e); } })(); return; }
  if (ev.target.id === 'x-lire') { const f = ev.target.files[0]; ev.target.value = ''; if (f) lireFacture(f); return; }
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
    await P[ev.submitter?.value === 'inscription' ? 'inscription' : 'connexion']($('c-mail').value, mdp, await Robots.jeton());
  });
  if (ev.target.id === 'f-stations') { $('f-ville').blur(); if (F.ville.trim()) Carb.chercherTexte(F.ville, carburant(), +F.rayon); return; }
  if (ev.target.id === 'f-trajet') { const p = document.querySelector('.props [data-do=adresse]'); if (p) actions.adresse(p.dataset); else lancerTrajet(); return; }
  if (ev.target.id === 'f-choix') { const p = $('cx-l').querySelector('[data-do=choix]'); if (S.q.trim() && p) choisir(p.dataset); return; }
  if (ev.target.id === 'f-photo') { $('ph-q').blur(); return chercherPhotos(); }
  const g = S.genre; travailler(enreg[g], 'Enregistré.'); });
$('dlg').addEventListener('cancel', ev => { ev.preventDefault(); S?.genre === 'choix' ? reculer() : S?.modifie ? erreur('Des saisies ne sont pas enregistrées. Touchez « Annuler » pour les abandonner.') : fermer(); });
$('dlg').addEventListener('close', () => { if (!occupe && !$('dlg').open) { S = null; fichiers = []; } });
addEventListener('hashchange', () => rendre(true));

/* courbe : la valeur la plus proche du doigt ou de la souris */
const viser = ev => {
  const f = ev.target.closest?.('.graphe[data-points]'); if (!f) return;
  const svg = f.querySelector('svg'), b = svg.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * 360, l = JSON.parse(f.dataset.points), p = l.reduce((a, c) => Math.abs(c[0] - x) < Math.abs(a[0] - x) ? c : a), c = f.querySelector('.vise'), t = f.querySelector('.bulle'), r = f.querySelector('.rep');
  c.removeAttribute('hidden'); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); r.removeAttribute('hidden'); r.setAttribute('d', `M${p[0]} 18V174`);
  t.hidden = false; t.innerHTML = `<b>${esc(p[3])}</b> ${esc(p[2])}`; t.style.left = `clamp(0px, calc(${p[0] / 3.6}% - ${t.offsetWidth / 2}px), calc(100% - ${t.offsetWidth}px))`;
};
document.addEventListener('pointermove', viser); document.addEventListener('pointerdown', viser);

/* Entretien des fiches en arrière-plan : échéances renouvelées, alertes des rappels. Avec un compte, seulement une fois les fiches à jour. */
let menage;
const entretenir = () => { clearTimeout(menage); menage = setTimeout(async () => {
  if (actif() && (infos.sync !== 'ok' || P.aEnvoyer())) return;
  try {
    for (const x of renouveler()) await ecrire('planifies', x.id, x.d);
    if (!actif()) return;
    const a = alertesAFaire(); for (const [id, d] of a.poser) await ecrire('planifies', id, d); for (const id of a.oter) await db.delete('planifies/' + id);
  } catch {}
}, 1500); };

/* ---------- Démarrage ---------- */
let pret = false;
for (const c of P.COLS) db.suivre(c, l => {
  if (c === 'planifies') { D.alertes = l.filter(p => p.auto); l = l.filter(p => !p.auto); }
  D[c] = l; entretenir();
  if (c === 'vehicules') D[c].sort((a, b) => (a.cree || 0) - (b.cree || 0));
  if (pret && route()[0] !== 'compte') rendre();
});
/* la page du compte n'est pas redessinée pendant une saisie */
P.observer(() => { if (infos.sync === 'ok') entretenir(); $('moi').toggleAttribute('data-alerte', infos.sync === 'erreur'); if (route()[0] === 'compte' && !['c-mail', 'c-mdp'].includes(document.activeElement?.id)) rendre(); else if ($('c-mail') && (P.compte() || infos.message)) rendre(); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.ouvre === 'planning') location.hash = 'planning'; });
pret = true; rendre(); P.demarrer();
