/* Liens vers des tutoriels existants. Carask n'héberge rien : le lien ouvre une recherche de vidéos pour le modèle, seulement quand la personne le touche. */
import {plat, anneeDe} from './calculs.js';
/* [nom, recherche, pictogramme, pour quels véhicules, à confier plutôt à un professionnel] */
const TOUS = [
  ['Vidange et filtre à huile', 'vidange filtre à huile', 'goutte', v => v.energie !== 'Électrique'],
  ['Filtre à air', 'changer filtre à air', 'air', v => v.energie !== 'Électrique'],
  ['Filtre d’habitacle', 'changer filtre habitacle', 'filtre', v => v.forme !== 'moto'],
  ['Filtre à gazole', 'changer filtre à gazole', 'pompe', v => v.energie === 'Diesel'],
  ['Bougies d’allumage', 'changer bougies allumage', 'eclair', v => !['Diesel', 'Électrique'].includes(v.energie)],
  ['Batterie 12 V', 'changer batterie 12v', 'batterie', () => true],
  ['Balais d’essuie-glace', 'changer balais essuie-glace', 'essuie', v => v.forme !== 'moto'],
  ['Ampoules de phare', 'changer ampoule phare', 'phare', () => true],
  ['Changer une roue', 'changer une roue', 'pneu', v => v.forme !== 'moto'],
  ['Tendre et graisser la chaîne', 'tendre graisser chaîne moto', 'distrib', v => v.forme === 'moto' && v.energie !== 'Électrique'],
  ['Plaquettes de frein', 'changer plaquettes de frein', 'frein', () => true, true],
  ['Liquide de frein', 'purge liquide de frein', 'liquide', () => true, true],
  ['Distribution', 'changer courroie de distribution', 'distrib', v => v.forme !== 'moto' && v.energie !== 'Électrique', true]
];
export const video = (v, sujet) => 'https://www.youtube.com/results?' + new URLSearchParams({search_query: [sujet, v.marque, v.modele, anneeDe(v)].filter(Boolean).join(' ') + ' tutoriel'});
export const tutoriels = v => TOUS.filter(t => t[3](v)).map(([nom, q, picto, , pro]) => ({nom, picto, pro: !!pro, url: video(v, q)}));
/* marques qui ont une page chez Autodoc Club */
const AUTODOC = 'renault peugeot vw citroen mercedes-benz opel bmw audi ford fiat nissan toyota seat alfa-romeo hyundai suzuki honda dacia mitsubishi volvo mazda kia mini skoda jeep chevrolet chrysler land-rover porsche rover'.split(' ');
export const autodoc = v => { const m = plat(v.marque).trim().replace(/\s+/g, '-'), k = {volkswagen: 'vw', mercedes: 'mercedes-benz'}[m] || m; return v.forme !== 'moto' && AUTODOC.includes(k) ? 'https://club.auto-doc.fr/manuals/' + k : ''; };
