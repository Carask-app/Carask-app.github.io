/* Petit générateur de PDF : texte Helvetica, traits, images JPEG. Tout se fait sur l'appareil. */
const L = 595.28, H = 841.89;
const N = '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number);
const G = '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'.split(',').map(Number);
const SPE = {'€': 128, '‚': 130, '„': 132, '…': 133, '‹': 139, 'Œ': 140, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, '›': 155, 'œ': 156, 'Ÿ': 159};
const code = s => Array.from(String(s ?? '').normalize('NFC').replace(/[\u202f\u2009]/g, '\u00a0').replace(/[\r\n\t]+/g, ' '), c => { const n = c.codePointAt(0); return SPE[c] || (n >= 32 && n < 127 || n >= 160 && n < 256 ? n : 63); });
const large = (n, g) => { if (n === 128) return 556; if (n === 133 || n === 151 || n === 140 || n === 153) return 1000; if (n === 156) return 944; if (n >= 130 && n < 160) return g ? 400 : 333; if (n === 160) return 278;
  if (n > 160) n = String.fromCharCode(n).normalize('NFD').charCodeAt(0); return n < 127 ? (g ? G : N)[n - 32] : 556; };
export const largeur = (s, t, g) => code(s).reduce((x, n) => x + large(n, g), 0) * t / 1000;
export const couper = (s, max, t, g) => String(s ?? '').split(/\r?\n/).flatMap(p => { const r = []; let l = '';
  for (let m of p.split(/ +/)) { while (largeur(m, t, g) > max) { let k = m.length; while (k > 1 && largeur(m.slice(0, k), t, g) > max) k--; if (l) { r.push(l); l = ''; } r.push(m.slice(0, k)); m = m.slice(k); } const e = l ? l + ' ' + m : m; if (largeur(e, t, g) > max) { r.push(l); l = m; } else l = e; }
  return [...r, l]; });
const f = n => +n.toFixed(2), rvb = c => [1, 3, 5].map(i => f(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');

export class Pdf {
  constructor() { this.pages = []; this.images = []; this.page(); }
  page() { this.o = []; this.pages.push(this.o); }
  /* y se mesure depuis le haut de la page */
  texte(x, y, s, {t = 10, g = false, c = '#17212b', droite = false} = {}) {
    const k = code(s).map(n => n.toString(16).padStart(2, '0')).join('');
    this.o.push(`BT /${g ? 'G' : 'N'} ${t} Tf ${rvb(c)} rg ${f(droite ? x - largeur(s, t, g) : x)} ${f(H - y)} Td <${k}> Tj ET`);
  }
  boite(x, y, l, h, c) { this.o.push(`${rvb(c)} rg ${f(x)} ${f(H - y - h)} ${f(l)} ${f(h)} re f`); }
  trait(p, c = '#d5dde4', e = .7) { this.o.push(`${rvb(c)} RG ${e} w 1 J 1 j ${p.map(([x, y], i) => `${f(x)} ${f(H - y)} ${i ? 'l' : 'm'}`).join(' ')} S`); }
  /* jpeg : {o: octets, l, h} ; l'image remplit le cadre, ce qui dépasse est coupé */
  image(j, x, y, l, h) {
    let n = this.images.indexOf(j); if (n < 0) n = this.images.push(j) - 1;
    const e = Math.max(l / j.l, h / j.h), a = j.l * e, b = j.h * e;
    this.o.push(`q ${f(x)} ${f(H - y - h)} ${f(l)} ${f(h)} re W n ${f(a)} 0 0 ${f(b)} ${f(x + (l - a) / 2)} ${f(H - y - h + (h - b) / 2)} cm /I${n} Do Q`);
  }
  blob(titre) {
    const enc = new TextEncoder(), m = [], pos = []; let t = 0;
    const met = s => { const b = typeof s === 'string' ? enc.encode(s) : s; m.push(b); t += b.length; };
    const objet = (n, ...s) => { pos[n] = t; met(`${n} 0 obj\n`); s.forEach(met); met('\nendobj\n'); };
    const im = i => 6 + i, pg = i => 6 + this.images.length + i * 2, flux = s => [`<</Length ${s.length}>>stream\n`, s, '\nendstream'];
    met('%PDF-1.4\n'); met(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objet(1, '<</Type/Catalog/Pages 2 0 R/Lang(fr)>>');
    objet(2, `<</Type/Pages/Count ${this.pages.length}/Kids[${this.pages.map((_, i) => pg(i) + ' 0 R').join(' ')}]>>`);
    objet(3, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
    objet(4, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
    objet(5, `<</Title<${code(titre).map(n => n.toString(16).padStart(2, '0')).join('')}>/Producer(Carask)>>`);
    this.images.forEach((j, i) => objet(im(i), `<</Type/XObject/Subtype/Image/Width ${j.l}/Height ${j.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.o.length}>>stream\n`, j.o, '\nendstream'));
    this.pages.forEach((o, i) => { objet(pg(i), `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${L} ${H}]/Contents ${pg(i) + 1} 0 R/Resources<</Font<</N 3 0 R/G 4 0 R>>/XObject<<${this.images.map((_, k) => `/I${k} ${im(k)} 0 R`).join('')}>>>>>>`); objet(pg(i) + 1, ...flux(o.join('\n'))); });
    const n = pg(this.pages.length), x = t;
    met(`xref\n0 ${n}\n0000000000 65535 f \n${Array.from({length: n - 1}, (_, i) => String(pos[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(m, {type: 'application/pdf'});
  }
}

/* ---------- Dossier de revente ----------
   d : {titre, sousTitre, image, credit, faits: [[nom, valeur]], etat: [[nom, valeur]], releves: [{date, km}], entretiens: [{date, km, titre, par, prix, lignes: []}], total, le} */
export const dossier = d => {
  const p = new Pdf(), M = 42, D = L - M, gris = '#5d6b78', bleu = '#1d6fb8'; let y;
  const place = h => { if (y + h > H - 54) { p.page(); y = 54; } };
  const titre = s => { place(60); y += 14; p.texte(M, y + 12, s, {t: 15, g: true}); y += 28; };
  p.boite(0, 0, L, 226, '#0f1720');
  if (d.image) p.image(d.image, L - 300, 0, 300, 226);
  p.texte(M, 44, 'CARNET D’ENTRETIEN', {t: 9, g: true, c: '#8cc8ff'});
  y = 84; for (const l of couper(d.titre, d.image ? 235 : 500, 27, true).slice(0, 4)) { p.texte(M, y, l, {t: 27, g: true, c: '#ffffff'}); y += 30; }
  for (const l of couper(d.sousTitre, d.image ? 235 : 500, 11).slice(0, 3)) { p.texte(M, y, l, {t: 11, c: '#c8d3dd'}); y += 16; }
  y = 250;
  const colonnes = l => { for (let i = 0; i < l.length; i += 2) { const c = [l[i], l[i + 1]].map(x => x && couper(x[1], 235, 11, true)), h = 16 + Math.max(...c.map(x => x?.length || 0)) * 14; place(h);
    c.forEach((x, k) => { if (!x) return; const g = M + k * 260; p.texte(g, y + 8, l[i + k][0], {t: 9, c: gris}); x.forEach((s, n) => p.texte(g, y + 22 + n * 14, s, {t: 11, g: true})); }); y += h + 8; } };
  colonnes(d.faits);
  if (d.etat.length) { titre('État estimé'); colonnes(d.etat); place(14); p.texte(M, y + 4, 'Estimations d’après le carnet et les intervalles choisis par le propriétaire, sans contrôle mécanique.', {t: 8.5, c: gris}); y += 12; }
  const r = d.releves.filter(x => x.date);
  if (r.length > 1) {
    titre('Kilométrage'); place(130);
    const j = s => Date.UTC(...s.split('-').map((n, i) => i === 1 ? n - 1 : +n)), a = j(r[0].date), b = j(r.at(-1).date) || a + 1, k0 = Math.min(...r.map(x => x.km)), k1 = Math.max(...r.map(x => x.km)), X = s => M + 4 + (j(s) - a) / Math.max(1, b - a) * (D - M - 8), Y = k => y + 86 - (k - k0) / Math.max(1, k1 - k0) * 76;
    p.trait([[M, y + 92], [D, y + 92]]); p.trait(r.map(x => [X(x.date), Y(x.km)]), bleu, 1.8);
    p.texte(M, y + 106, `${r[0].jour} : ${r[0].km.toLocaleString('fr-FR')} km`, {t: 9, c: gris}); p.texte(D, y + 106, `${r.at(-1).jour} : ${r.at(-1).km.toLocaleString('fr-FR')} km`, {t: 9, c: gris, droite: true}); y += 114;
  }
  titre(`Entretiens et réparations (${d.entretiens.length})`);
  if (!d.entretiens.length) { p.texte(M, y + 8, 'Aucun entretien noté.', {c: gris}); y += 20; }
  for (const e of d.entretiens) {
    const t = couper(e.titre, e.prix ? 330 : 400, 11, true), l = e.lignes.flatMap(x => couper(x, 400, 9)); place(Math.min(300, 26 + t.length * 14 + l.length * 12));
    p.trait([[M, y], [D, y]]); p.texte(M, y + 17, e.date, {t: 10, g: true, c: bleu}); if (e.km) p.texte(M, y + 30, e.km, {t: 9, c: gris}); if (e.prix) p.texte(D, y + 17, e.prix, {t: 11, g: true, droite: true});
    let z = y + 17; for (const s of t) { p.texte(M + 100, z, s, {t: 11, g: true}); z += 14; }
    p.texte(M + 100, z, e.par, {t: 9, c: gris}); z += 12;
    for (const s of l) { if (z > H - 54) { p.page(); z = 60; } p.texte(M + 100, z, s, {t: 9, c: '#36434f'}); z += 12; }
    y = Math.max(z, y + 38);
  }
  if (d.total) { place(34); p.trait([[M, y], [D, y]]); p.texte(M, y + 20, 'Total', {t: 12, g: true}); p.texte(D, y + 20, d.total, {t: 12, g: true, droite: true}); y += 30; }
  p.pages.forEach((o, i) => { p.o = o; p.texte(M, H - 26, `Établi le ${d.le} avec Carask, à partir des informations saisies par le propriétaire.${i ? '' : d.credit ? ' ' + d.credit : ''}`.slice(0, 135), {t: 7.5, c: gris}); p.texte(D, H - 26, `${i + 1} / ${p.pages.length}`, {t: 8, c: gris, droite: true}); });
  return p.blob(d.titre);
};
/* image du véhicule en JPEG ; adresse : photo ou dessin SVG */
export const jpeg = async src => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = src; await i.decode();
  const e = Math.min(1, 1000 / (i.naturalWidth || 400)), c = document.createElement('canvas'); c.width = Math.round((i.naturalWidth || 400) * e); c.height = Math.round((i.naturalHeight || 250) * e);
  const g = c.getContext('2d'); g.fillStyle = '#22303d'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); return {o: new Uint8Array(await b.arrayBuffer()), l: c.width, h: c.height};
};
