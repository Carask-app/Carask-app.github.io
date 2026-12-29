/* Mise à jour automatique : une appli gardée ouverte se recharge toute seule quand le site a changé, jamais pendant une saisie.
   La version est le numéro de sw.js : le monter à chaque publication. */
const lire = async () => { try { const r = await fetch('sw.js', {cache: 'no-store'}); return r.ok ? /'carask-(\d+)'/.exec(await r.text())?.[1] || '' : ''; } catch { return ''; } };
const memoire = () => { try { return JSON.parse(sessionStorage.getItem('al-maj')) || {}; } catch { return {}; } };
let ouverte = '', neuve = '', touche = Date.now(), vu = 0, libre, minuteur;

/* libre() : 0 surtout pas (saisie, envoi), 1 après dix minutes sans y toucher, 2 quand on veut */
const appliquer = () => {
  if (!neuve || document.visibilityState !== 'visible') return;
  const l = libre(), m = memoire(); if (!l || Date.now() - touche < (l === 2 ? 60000 : 600000)) return;
  /* un réseau faible peut rendre l'ancienne copie : pas plus d'un essai toutes les dix minutes */
  if (m.v === neuve && Date.now() - m.le < 600000) return;
  try { sessionStorage.setItem('al-maj', JSON.stringify({v: neuve, le: Date.now(), y: scrollY, fait: true})); } catch { return; }
  clearInterval(minuteur); location.reload();
};
const verifier = async () => {
  if (Date.now() - vu < 20000) return appliquer(); vu = Date.now();
  const v = await lire(); if (!v) return;
  if (!ouverte) { ouverte = v; return; }
  if (v === ouverte) return;
  neuve = v; navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
  minuteur ||= setInterval(appliquer, 1000); appliquer();
};
/* f : l'appli est-elle libre ; apres : appelée une fois après une mise à jour */
export const suivre = (f, apres) => {
  libre = f;
  const m = memoire(); if (m.fait) { try { sessionStorage.setItem('al-maj', JSON.stringify({v: m.v, le: m.le})); } catch {} scrollTo(0, m.y || 0); apres(); }
  for (const e of ['pointerdown', 'keydown', 'input', 'scroll']) addEventListener(e, () => { touche = Date.now(); }, {passive: true, capture: true});
  /* au retour dans l'appli, rien n'est en cours : la nouvelle version peut venir tout de suite */
  const retour = () => { if (document.visibilityState === 'visible') { touche = 0; verifier(); } };
  document.addEventListener('visibilitychange', retour); addEventListener('pageshow', e => { if (e.persisted) retour(); }); addEventListener('online', verifier);
  setInterval(() => { if (document.visibilityState === 'visible') verifier(); }, 300000);
  verifier();
};
