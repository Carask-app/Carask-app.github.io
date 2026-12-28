/* Contrôle anti-robot de Cloudflare (Turnstile), sur la page de connexion seulement. Sans clé dans config.js, rien n'est chargé.
   La réponse est vérifiée par Supabase. Si Cloudflare ne répond pas, la demande part sans elle et Supabase décide. */
import * as Config from './config.js';
const CLE = Config.TURNSTILE_CLE, URL_JS = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let chargement, widget = null, recu = '', panne = false, attente = [];
const charger = () => chargement ||= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = URL_JS; s.onload = () => ok(window.turnstile); s.onerror = () => { chargement = null; s.remove(); ko(Error('robots')); }; document.head.append(s); });
const donner = j => { recu = j; panne = !j; attente.forEach(f => f(j)); attente = []; };
export const poser = async zone => {
  if (!CLE) return;
  recu = ''; panne = false;
  try {
    const T = await charger(); if (!zone.isConnected) return;
    if (widget != null) T.remove(widget);
    widget = T.render(zone, {sitekey: CLE, size: 'flexible', appearance: 'interaction-only', theme: document.documentElement.dataset.ton === 'sombre' ? 'dark' : 'light', callback: donner, 'expired-callback': () => { recu = ''; T.reset(widget); }, 'error-callback': () => { donner(''); return true; }});
  } catch { donner(''); }
};
/* une réponse ne sert qu'une fois : la suivante se prépare aussitôt */
export const jeton = async () => {
  if (!CLE || panne) return '';
  const j = recu || await Promise.race([new Promise(ok => attente.push(ok)), new Promise(ok => setTimeout(ok, 15000, ''))]);
  recu = ''; if (widget != null) window.turnstile?.reset(widget);
  return j;
};
