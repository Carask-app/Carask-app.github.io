/* Données sur l'appareil, compte, synchronisation, factures et notifications. */
import {SUPABASE_URL as SB, SUPABASE_CLE as CLE, VAPID_PUBLIQUE as VAPID} from './config.js';

export const COLS = ['vehicules', 'entretiens', 'garages', 'releves', 'planifies'];
export const enLigne = !!(SB && CLE);
const PRE = 'al-d:';
const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const ecrire = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); }
  catch { throw Object.assign(Error('plein'), {texte: 'La mémoire de cet appareil est pleine.'}); }
};
const oter = k => localStorage.removeItem(k);
const echec = texte => Object.assign(Error(texte), {texte});
const attendre = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Fiches : une clé par fiche, {d: contenu ou null, l: heure, s: à envoyer} ---------- */
const abonnes = [];
const prevenir = c => abonnes.forEach(a => (!c || a.c === c) && a.f(liste(a.c)));
const cles = () => Object.keys(localStorage).filter(k => k.startsWith(PRE));
const liste = c => cles().filter(k => k.startsWith(PRE + c + '/')).map(k => ({id: k.slice(PRE.length + c.length + 1), d: lire(k)?.d})).filter(x => x.d).map(x => ({...x.d, id: x.id}));
const poser = (chemin, d) => {
  const k = PRE + chemin, avant = lire(k);
  ecrire(k, {d, l: Math.max(Date.now(), (avant?.l || 0) + 1), s: true});
  prevenir(chemin.split('/')[0]); bientot();
};
export const db = {
  suivre: (c, f) => { abonnes.push({c, f}); f(liste(c)); },
  set: async (chemin, d) => poser(chemin, d),
  update: async (chemin, d) => { const a = lire(PRE + chemin)?.d; if (a) poser(chemin, {...a, ...d}); },
  delete: async chemin => poser(chemin, null)
};
addEventListener('storage', e => {
  if (e.key === null || e.key === 'al-ses') { ses = lire('al-ses'); prevenir(); etat(); }
  else if (e.key.startsWith(PRE)) prevenir(e.key.slice(PRE.length).split('/')[0]);
});

/* ---------- Réseau ---------- */
const appel = async (chemin, corps, {jeton, methode, brut, type} = {}) => {
  let r;
  try {
    r = await fetch(SB + chemin, {method: methode || (corps === undefined ? 'GET' : 'POST'), signal: AbortSignal.timeout(brut ? 180000 : 20000),
      headers: {apikey: CLE, ...(jeton ? {Authorization: 'Bearer ' + jeton} : {}), ...(corps === undefined ? {} : {'Content-Type': type || 'application/json'})},
      body: corps === undefined ? undefined : brut ? corps : JSON.stringify(corps)});
  } catch { throw Object.assign(echec('Pas de connexion. Réessayez une fois en ligne.'), {code: 'reseau'}); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
  if (r.ok) return j;
  const code = j?.error_code || j?.code || j?.error || '';
  const dit = {invalid_credentials: 'Adresse ou mot de passe incorrect.', user_already_exists: 'Un compte existe déjà avec cette adresse.', email_not_confirmed: 'Ouvrez d’abord le lien reçu par e-mail.', weak_password: 'Choisissez un mot de passe plus long ou moins courant.', same_password: 'C’est déjà votre mot de passe.', email_address_invalid: 'Cette adresse e-mail n’est pas acceptée.', email_address_not_authorized: 'L’envoi d’e-mails vers cette adresse n’est pas encore possible.', signup_disabled: 'La création de compte est fermée.'}[code];
  throw Object.assign(echec(dit || (r.status === 429 ? 'Trop d’essais. Attendez quelques minutes.' : r.status === 413 ? 'Ce fichier est trop volumineux.' : 'Le service ne répond pas correctement. Réessayez plus tard.')), {status: r.status, code});
};

/* ---------- Session ---------- */
let ses = lire('al-ses');           /* {at, rt, exp, uid, mail} */
let recup = null;                   /* jeton d'un lien « mot de passe oublié » */
export const infos = {google: false, sync: '', message: '', notif: 'inconnu', le: 0, foyer: null};
let surEtat = () => {};
export const observer = f => { surEtat = f; };
const etat = () => surEtat();
/* compte dont on voit les fiches : le sien, ou celui de la personne qui partage son parc */
const espace = () => lire('al-esp') || ses.uid;
export const compte = () => ses && {mail: ses.mail};
export const recuperation = () => !!recup;
const garder = r => { ses = {at: r.access_token, rt: r.refresh_token, exp: Date.now() + r.expires_in * 1000, uid: r.user.id, mail: r.user.email}; ecrire('al-ses', ses); };
/* un seul onglet à la fois renouvelle la session ou synchronise */
const seul = (nom, f) => navigator.locks ? navigator.locks.request('al-' + nom, f) : f();
const jeton = async force => {
  if (!ses) throw echec('Connectez-vous d’abord.');
  const vieux = ses.at;
  if (!force && ses.exp - Date.now() > 60000) return ses.at;
  return seul('jeton', async () => {
    ses = lire('al-ses'); if (!ses) throw echec('Connectez-vous d’abord.');
    if (ses.at !== vieux && ses.exp - Date.now() > 60000) return ses.at;
    try { garder(await appel('/auth/v1/token?grant_type=refresh_token', {refresh_token: ses.rt})); }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { finSession(); throw echec('Votre session a expiré. Reconnectez-vous : rien n’est perdu sur cet appareil.'); } throw e; }
    return ses.at;
  });
};
const avec = async f => { try { return await f(await jeton()); } catch (e) { if (e.status !== 401) throw e; return f(await jeton(true)); } };
/* La session s'arrête mais les fiches restent, liées à leur compte (al-uid). */
const finSession = () => { ses = null; oter('al-ses'); etat(); };
const viderFiches = () => { cles().forEach(oter); Object.keys(localStorage).filter(k => /^al-(ph|rc):/.test(k)).forEach(oter); globalThis.caches?.delete('photos-carask').catch(() => {}); oter('al-rev'); };
const vider = () => { viderFiches(); ['al-uid', 'al-ses', 'al-notif', 'al-esp'].forEach(oter); ses = null; infos.foyer = null; prevenir(); };
const entrer = async r => {
  const uid = lire('al-uid');
  if (uid && uid !== r.user.id) {
    if (cles().some(k => lire(k)?.s)) throw echec('Cet appareil contient des modifications non envoyées d’un autre compte. Reconnectez-vous d’abord avec celui-ci.');
    vider();
  }
  /* fiches saisies sans compte : elles rejoignent le compte */
  if (!uid) cles().forEach(k => { const x = lire(k); if (x && !x.s) ecrire(k, {...x, s: true}); });
  garder(r); ecrire('al-uid', r.user.id); infos.message = ''; etat(); synchro(); verifierNotif();
};
const ici = () => location.origin + location.pathname;
const memeMail = m => m.trim();
export const connexion = async (mail, mdp) => entrer(await appel('/auth/v1/token?grant_type=password', {email: memeMail(mail), password: mdp}));
export const inscription = async (mail, mdp) => {
  const r = await appel('/auth/v1/signup?redirect_to=' + encodeURIComponent(ici()), {email: memeMail(mail), password: mdp});
  if (!r?.access_token) { infos.message = 'Si cette adresse n’a pas encore de compte, un e-mail vient de partir. Ouvrez son lien, puis connectez-vous ici.'; return etat(); }
  await entrer(r);
};
export const oubli = async mail => { await appel('/auth/v1/recover?redirect_to=' + encodeURIComponent(ici()), {email: memeMail(mail)}); infos.message = 'Si un compte existe pour cette adresse, un e-mail vient de partir avec un lien pour changer le mot de passe.'; etat(); };
export const nouveauMdp = async mdp => {
  await appel('/auth/v1/user', {password: mdp}, {jeton: recup, methode: 'PUT'});
  await appel('/auth/v1/logout?scope=global', {}, {jeton: recup}).catch(() => {});
  recup = null; finSession(); infos.message = 'Mot de passe changé. Connectez-vous avec le nouveau.'; etat();
};
export const aEnvoyer = () => cles().filter(k => lire(k)?.s).length;
export const deconnexion = async forcer => {
  if (aEnvoyer() && !forcer) { await synchro(); if (aEnvoyer()) return false; }
  await desactiverNotif().catch(() => {});
  const at = ses?.at; vider(); etat();
  if (at) appel('/auth/v1/logout?scope=local', {}, {jeton: at}).catch(() => {});
  return true;
};
export const supprimerCompte = async () => {
  const uid = ses.uid;
  for (;;) {
    const l = await avec(at => appel('/storage/v1/object/list/factures', {prefix: uid, limit: 100}, {jeton: at}));
    if (!l?.length) break;
    await avec(at => appel('/storage/v1/object/factures', {prefixes: l.map(f => uid + '/' + f.name)}, {jeton: at, methode: 'DELETE'}));
  }
  await avec(at => appel('/rest/v1/rpc/al_supprimer_compte', {}, {jeton: at}));
  (await abonnement().catch(() => null))?.unsubscribe().catch(() => {});
  vider(); etat();
};

/* Google, avec un code gardé par l'appareil qui a lancé la connexion (PKCE) */
const b64 = o => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const hasard = () => b64(crypto.getRandomValues(new Uint8Array(48)));
export const google = async () => {
  const v = hasard(), d = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
  ecrire('al-g', {v, le: Date.now()});
  location.assign(`${SB}/auth/v1/authorize?provider=google&prompt=select_account&code_challenge_method=s256&code_challenge=${d}&redirect_to=${encodeURIComponent(ici())}`);
};
/* Premier passage par Google sur un compte créé avec un mot de passe : l'adresse n'avait pas été vérifiée,
   donc l'ancien mot de passe est remplacé et les autres appareils sont déconnectés. */
const securiser = async r => {
  const l = r.user.identities || (await appel('/auth/v1/user', undefined, {jeton: r.access_token}))?.identities || [], g = l.find(i => i.provider === 'google');
  if (!g || !l.some(i => i.provider === 'email') || lire('al-sur') !== r.user.id && Date.parse(g.last_sign_in_at) - Date.parse(g.created_at) > 5000) return false;
  ecrire('al-sur', r.user.id);
  await appel('/auth/v1/user', {password: hasard()}, {jeton: r.access_token, methode: 'PUT'});
  await appel('/auth/v1/logout?scope=others', {}, {jeton: r.access_token});
  oter('al-sur'); return true;
};
const retours = async () => {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), g = lire('al-g');
  if (q.get('code') || (g && q.get('error'))) {
    history.replaceState(null, '', location.pathname + '#compte'); oter('al-g');
    if (!g || Date.now() - g.le > 900000 || q.get('error')) throw echec('La connexion avec Google n’a pas abouti. Recommencez depuis cette page.');
    const r = await appel('/auth/v1/token?grant_type=pkce', {auth_code: q.get('code'), code_verifier: g.v});
    const change = await securiser(r); await entrer(r);
    if (change) infos.message = 'Votre compte est maintenant relié à Google. L’ancien mot de passe ne marche plus.';
  } else if (h.get('access_token') || h.get('error_code')) {
    history.replaceState(null, '', location.pathname + '#compte');
    if (h.get('error_code')) throw echec('Ce lien n’est plus valable. Demandez un nouvel e-mail.');
    if (h.get('type') === 'recovery') recup = h.get('access_token');
    else infos.message = 'Adresse confirmée. Vous pouvez vous connecter.';
  } else return;
  dispatchEvent(new HashChangeEvent('hashchange'));
};

/* ---------- Synchronisation ---------- */
let minuteur, encours = null;
const bientot = () => { if (!ses) return; clearTimeout(minuteur); minuteur = setTimeout(synchro, 1200); };
export const synchro = () => encours ||= (async () => {
  if (!ses || !enLigne) return;
  infos.sync = 'encours'; etat();
  try {
    await seul('sync', async () => {
      for (let suite = true, tours = 0; suite && ses && tours < 200; tours++) {
        const uid = ses.uid, connu = lire('al-esp'), sales = cles().filter(k => lire(k)?.s); let taille = 0;
        const lot = [];
        for (const k of sales) {
          const x = lire(k), [c, i] = k.slice(PRE.length).split('/'), o = {c, i, d: x.d, l: x.l};
          taille += JSON.stringify(o).length; if (lot.length && (lot.length >= 100 || taille > 800000)) break; lot.push(o);
        }
        const r = await avec(at => appel('/rest/v1/rpc/al_sync', {p_rev: lire('al-rev') || 0, p_items: lot, ...(connu ? {p_espace: connu} : {})}, {jeton: at}));
        if (ses?.uid !== uid) return;
        if (r.espace && r.espace !== connu) {
          ecrire('al-esp', r.espace);
          /* on vient de rejoindre ou de quitter un partage : l'appareil recharge tout */
          if (connu) { viderFiches(); prevenir(); infos.foyer = null; suite = true; continue; }
        }
        for (const o of lot) { const k = `${PRE}${o.c}/${o.i}`, x = lire(k); if (x?.l === o.l) x.d ? ecrire(k, {...x, s: false}) : oter(k); }
        const touchees = new Set();
        for (const o of r.items) {
          const k = `${PRE}${o.c}/${o.i}`, x = lire(k);
          if (x?.s && x.l >= o.l) continue;
          if (JSON.stringify(x?.d ?? null) !== JSON.stringify(o.d)) touchees.add(o.c);
          o.d ? ecrire(k, {d: o.d, l: o.l, s: false}) : oter(k);
        }
        ecrire('al-rev', r.rev); touchees.forEach(prevenir);
        suite = r.suite || sales.length > lot.length;
      }
    });
    infos.sync = 'ok'; infos.le = Date.now(); if (ses && infos.foyer === null) foyer();
  } catch (e) { infos.sync = e.code === 'reseau' ? 'hors-ligne' : 'erreur'; }
})().finally(() => { encours = null; etat(); if (infos.sync === 'ok' && aEnvoyer()) bientot(); });

/* ---------- Factures ---------- */
const FICHIERS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const factures = {
  async upload(f) {
    const type = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : '');
    if (!ses) throw echec('Connectez-vous dans « Mon compte » pour joindre une facture.');
    if (!FICHIERS.includes(type)) throw echec('Choisissez un PDF ou une photo JPEG, PNG ou WebP.');
    const id = crypto.randomUUID();
    try { await avec(at => appel(`/storage/v1/object/factures/${espace()}/${id}`, f, {jeton: at, brut: true, type})); }
    catch (e) { if (e.status === 403 || e.code === 'Unauthorized') throw echec('Votre espace de factures est plein (100 Mo ou 300 fichiers). Supprimez d’anciennes factures.'); throw e; }
    return {id};
  },
  async adresse(id) { const r = await avec(at => appel(`/storage/v1/object/sign/factures/${espace()}/${id}`, {expiresIn: 300}, {jeton: at})); return SB + '/storage/v1' + r.signedURL; },
  async contenu(id) { const r = await fetch(await this.adresse(id)); if (!r.ok) throw echec('Une facture n’a pas pu être lue.'); return r.blob(); },
  async delete(id) { if (ses) await avec(at => appel('/storage/v1/object/factures', {prefixes: [espace() + '/' + id]}, {jeton: at, methode: 'DELETE'})); }
};

/* ---------- Parc partagé ---------- */
const foyerRpc = (nom, corps = {}) => avec(at => appel('/rest/v1/rpc/' + nom, corps, {jeton: at}));
/* infos.foyer reste vide tant que la base ne connaît pas le partage */
export const foyer = async () => { if (!ses) return; try { infos.foyer = await foyerRpc('al_foyer'); } catch (e) { if (e.status === 404) infos.foyer = false; return; } etat(); };
export const inviter = async () => { try { return (await foyerRpc('al_foyer_inviter')).code; } catch (e) { throw e.status === 400 ? echec('Dix personnes au plus peuvent partager un parc.') : e; } };
export const rejoindre = async code => {
  if (aEnvoyer()) await synchro(); if (aEnvoyer()) throw echec('Vos dernières modifications ne sont pas encore envoyées. Réessayez dans un instant.');
  const r = await foyerRpc('al_foyer_rejoindre', {p_code: code});
  if (r.erreur) throw echec({code: 'Ce code n’est pas valable, ou il a plus de 7 jours. Demandez-en un nouveau.', soi: 'C’est votre propre code. Donnez-le à la personne que vous invitez.', membre: 'Vous partagez déjà un parc. Quittez-le d’abord.', proprio: 'D’autres personnes utilisent votre parc. Retirez-les avant d’en rejoindre un autre.'}[r.erreur] || 'Le partage n’a pas abouti.');
  await synchro(); await foyer();
};
export const retirer = async id => { if (id === ses.uid && aEnvoyer()) await synchro(); await foyerRpc('al_foyer_retirer', {p_user: id}); await synchro(); await foyer(); };

/* ---------- Notifications ---------- */
const NP = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const abonnement = async () => NP ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null;
const abonner = async () => {
  const reg = await navigator.serviceWorker.ready;
  const k = Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const a = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: k}), j = a.toJSON();
  await avec(at => appel('/rest/v1/rpc/al_notif_abonner', {p_endpoint: a.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth}, {jeton: at}));
  ecrire('al-notif', ses.uid);
};
const direNotif = n => { infos.notif = n; etat(); };
export const verifierNotif = async () => {
  if (!NP || !VAPID) return direNotif('impossible');
  if (Notification.permission === 'denied') return direNotif('refuse');
  if (ses && Notification.permission === 'granted' && lire('al-notif') === ses.uid) { direNotif('actif'); return abonner().catch(() => {}); }
  direNotif('inactif');
};
export const activerNotif = async () => {
  if (await Notification.requestPermission() !== 'granted') return direNotif(Notification.permission === 'denied' ? 'refuse' : 'inactif');
  await abonner(); direNotif('actif');
};
export const desactiverNotif = async () => {
  const a = await abonnement(); oter('al-notif');
  if (a) { if (ses) await avec(at => appel('/rest/v1/rpc/al_notif_retirer', {p_endpoint: a.endpoint}, {jeton: at})).catch(() => {}); await a.unsubscribe(); }
  direNotif('inactif');
};
export const essaiNotif = async () => { const a = await abonnement(); if (!a) throw echec('Activez d’abord les notifications.'); await avec(at => appel('/functions/v1/alertes', {endpoint: a.endpoint}, {jeton: at})); };

/* ---------- Sauvegarde : fiches et factures dans un seul fichier ---------- */
const enB64 = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = ko; r.readAsDataURL(b); });
export const exporter = async avance => {
  const s = {appli: 'autolob', version: 1, le: new Date().toISOString(), fiches: Object.fromEntries(COLS.map(c => [c, liste(c).filter(x => !x.auto)])), factures: {}};
  const l = [...s.fiches.entretiens.flatMap(e => e.factures || []), ...s.fiches.vehicules.filter(v => v.photo?.id).map(v => ({id: v.photo.id, nom: 'photo.jpg'}))];
  if (l.length && !ses) throw echec('Connectez-vous pour inclure les factures et les photos dans la sauvegarde.');
  for (const [n, f] of l.entries()) { avance?.(n + 1, l.length); const b = await factures.contenu(f.id); s.factures[f.id] = {nom: f.nom, type: b.type, contenu: await enB64(b)}; }
  return new Blob([JSON.stringify(s)], {type: 'application/json'});
};
export const importer = async (fichier, avance) => {
  let s; try { s = JSON.parse(await fichier.text()); } catch {}
  if (s?.appli !== 'autolob' || !s.fiches) throw echec('Ce fichier n’est pas une sauvegarde de Carask.');
  const nb = Object.keys(s.factures || {}).length, change = {}; let n = 0;
  if (nb && !ses) throw echec('Connectez-vous avant l’import : cette sauvegarde contient des factures.');
  /* une fiche déjà présente n'est jamais remplacée */
  const nouvelles = COLS.flatMap(c => (Array.isArray(s.fiches[c]) ? s.fiches[c] : []).filter(x => /^[\w-]{1,64}$/.test(x?.id) && !lire(`${PRE}${c}/${x.id}`)?.d).map(x => ({c, x})));
  for (const {c, x} of nouvelles) {
    const {id, ...d} = x;
    if (c === 'entretiens' && Array.isArray(d.factures)) {
      const l = [];
      for (const f of d.factures) {
        const p = s.factures?.[f.id]; if (!p) { l.push(f); continue; }
        avance?.(++n, nb);
        change[f.id] ||= (await factures.upload(new File([Uint8Array.from(atob(p.contenu), k => k.charCodeAt(0))], p.nom, {type: p.type}))).id;
        l.push({id: change[f.id], nom: f.nom});
      }
      d.factures = l;
    }
    if (c === 'vehicules' && d.photo?.id) {
      const p = s.factures?.[d.photo.id];
      if (p) { avance?.(++n, nb); d.photo = {id: (await factures.upload(new File([Uint8Array.from(atob(p.contenu), k => k.charCodeAt(0))], p.nom, {type: p.type}))).id}; }
    }
    if (c === 'planifies' && !d.quand && d.alerte) d.quand = instant(d.alerte, d.heure);
    poser(`${c}/${id}`, d);
  }
  return nouvelles.length;
};
export const instant = (jour, heure = '09:00') => { const [a, m, j] = jour.split('-').map(Number), [h, mn] = heure.split(':').map(Number); return new Date(a, m - 1, j, h, mn).toISOString(); };

/* ---------- Démarrage ---------- */
export const demarrer = async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!enLigne) return;
  appel('/auth/v1/settings').then(r => { infos.google = r?.external?.google === true; etat(); }).catch(() => {});
  try { await retours(); } catch (e) { infos.message = e.texte || 'La connexion n’a pas abouti.'; dispatchEvent(new HashChangeEvent('hashchange')); }
  verifierNotif(); synchro();
  addEventListener('online', synchro);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchro(); });
  for (;;) { await attendre(120000); if (document.visibilityState === 'visible') synchro(); }
};
