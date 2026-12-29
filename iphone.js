/* iPhone et iPad : ce que Safari fait autrement. */
const ua = navigator.userAgent;
export const appareil = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 ? 'iPad' : '';
/* ouverte depuis son icône, et non dans un onglet */
export const installee = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
/* sur iPhone, un fichier s'enregistre par la feuille de partage : le téléchargement direct échoue souvent dans une appli de l'écran d'accueil */
export const partageable = f => !!appareil && !!navigator.canShare?.({files: [f]});
/* avant iOS 16 */
AbortSignal.timeout ||= ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
/* les boutons ne s'enfoncent au toucher que si la page écoute les touchers */
if (appareil) { document.addEventListener('touchstart', () => {}, {passive: true}); if (installee) navigator.storage?.persist?.().catch(() => {}); }

/* image dans le bon sens ; Safari refuse parfois l'option ou le format (HEIC) dans createImageBitmap, mais sait l'afficher */
export const bitmap = async f => {
  try { return await createImageBitmap(f, {imageOrientation: 'from-image'}); } catch {}
  const im = new Image(), u = URL.createObjectURL(f);
  try { im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); return Object.assign(c, {close() { c.width = c.height = 0; }}); }
  finally { URL.revokeObjectURL(u); }
};
