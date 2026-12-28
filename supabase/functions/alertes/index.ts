// Envoie les alertes du planificateur. Appelée toutes les 5 minutes par la base (en-tête x-cron),
// ou par l'appli avec {endpoint} pour un essai sur l'appareil de la personne connectée.
import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2';

const env = (n: string) => Deno.env.get(n) ?? '';
const base = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {auth: {persistSession: false}});

const SITE = 'https://carask-app.github.io';

// Clés rangées dans Vault (voir alertes.sql). La paire des notifications est créée au premier appel.
let cles: Record<string, string> | null = null;
const lireCles = async () => {
  if (cles) return cles;
  let {data, error} = await base.rpc('al_cles');
  if (!error && !data.al_vapid_privee) {
    const k = webpush.generateVAPIDKeys();
    ({data, error} = await base.rpc('al_vapid_creer', {p_publique: k.publicKey, p_privee: k.privateKey}));
  }
  if (error) throw Error(error.message);
  webpush.setVapidDetails(SITE, data.al_vapid_publique, data.al_vapid_privee);
  return cles = data as Record<string, string>;
};

const cors = {'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST'};
const rendre = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json'}});

type Appareil = {endpoint: string; keys: {p256dh: string; auth: string}};
const envoyer = async (a: Appareil, message: {t: string; c: string}) => {
  try { await webpush.sendNotification(a, JSON.stringify(message), {TTL: 86400, urgency: 'high', timeout: 10000}); return true; }
  catch (e) {
    const code = (e as {statusCode?: number}).statusCode;
    if (code === 404 || code === 410) await base.from('al_appareils').delete().eq('endpoint', a.endpoint);
    return false;
  }
};
const egal = (a: string, b: string) => { if (!b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, {headers: cors});
  let k: Record<string, string>;
  try { k = await lireCles(); } catch (e) { console.error(e); return rendre({erreur: 'cles'}, 500); }
  if (egal(req.headers.get('x-cron') ?? '', k.al_cron ?? '')) {
    const {data, error} = await base.rpc('al_alertes_a_envoyer');
    if (error) { console.error(error.message); return rendre({erreur: 'base'}, 500); }
    let envoyees = 0;
    for (const x of data) {
      const jour = /^\d{4}-\d\d-\d\d$/.test(x.prevu ?? '') ? new Date(x.prevu + 'T12:00:00Z').toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}) : '';
      const recus = await Promise.all(x.appareils.map((a: Appareil) => envoyer(a, {t: `${x.vehicule} : ${x.titre ?? 'entretien'}`, c: jour ? `Prévu le ${jour}.` : 'Un entretien est à prévoir.'})));
      if (recus.some(Boolean)) envoyees++;
      else await base.from('al_envois').delete().match({user_id: x.user_id, id: x.id, quand: x.quand}); // nouvel essai au prochain passage
    }
    return rendre({envoyees});
  }
  const {data: {user}} = await base.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  if (!user) return rendre({code: 'session'}, 401);
  const {endpoint} = await req.json().catch(() => ({}));
  const {data: a} = await base.from('al_appareils').select('endpoint,p256dh,auth').eq('user_id', user.id).eq('endpoint', String(endpoint)).maybeSingle();
  if (!a) return rendre({code: 'appareil'}, 404);
  return await envoyer({endpoint: a.endpoint, keys: {p256dh: a.p256dh, auth: a.auth}}, {t: 'Carask', c: 'Les alertes arrivent bien sur cet appareil.'}) ? rendre({ok: true}) : rendre({code: 'envoi'}, 502);
});
