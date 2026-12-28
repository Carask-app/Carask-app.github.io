/* Listes pour choisir un véhicule. Les données (catalogue/catalogue.json, d'après VehiclesDB) sont dans l'appli : rien n'est envoyé. */
import {plat} from './calculs.js';
export const TYPES = [['auto', 'Voiture', 'berline'], ['utilitaire', 'Utilitaire', 'utilitaire'], ['moto', 'Moto ou scooter', 'moto'], ['sanspermis', 'Voiture sans permis', 'citadine']];
let donnees, attente;
export const charger = () => attente ||= fetch('catalogue/catalogue.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { donnees = d; }).catch(e => { attente = null; throw e; });
export const pret = () => !!donnees;
const net = s => plat(s).replace(/[^a-z0-9]/g, '');
const ligneDe = (type, marque) => donnees?.[type]?.find(m => net(m[0]) === net(marque));
export const marques = type => (donnees?.[type] || []).map(([nom, rang]) => ({nom, rang}));
export const modeles = (type, marque) => (ligneDe(type, marque)?.[2] || []).map(([nom, de, a, forme]) => ({nom, de, a, forme}));
/* « c3 », « serie 3 » et « clio » trouvent C3, Série 3 et Clio ; le début du nom passe devant */
export const chercher = (l, q) => { const t = net(q); return t ? l.map(x => ({x, i: net(x.nom).indexOf(t)})).filter(o => o.i >= 0).sort((a, b) => !!a.i - !!b.i).map(o => o.x) : l; };
export const exact = (l, q) => l.some(x => net(x.nom) === net(q));
