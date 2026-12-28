-- Carask : envoi des alertes toutes les 5 minutes. À exécuter après schema.sql et le déploiement de la fonction « alertes ».
-- Les clés sont créées sur place et rangées dans Vault : personne n'a à les copier. Peut être relancé sans perte.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'al_cron') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'al_cron');
  end if;
end $$;

-- Clés lues par la fonction « alertes », avec la clé de service seulement.
create or replace function public.al_cles() returns jsonb
language sql security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}') from vault.decrypted_secrets
  where name in ('al_cron', 'al_vapid_publique', 'al_vapid_privee');
$$;
-- Range la paire de clés des notifications, une seule fois, et rend celle qui est en service.
create or replace function public.al_vapid_creer(p_publique text, p_privee text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('al_vapid', 0));
  if not exists (select 1 from vault.secrets where name = 'al_vapid_privee') then
    perform vault.create_secret(p_publique, 'al_vapid_publique');
    perform vault.create_secret(p_privee, 'al_vapid_privee');
  end if;
  return public.al_cles();
end $$;
revoke all on function public.al_cles(), public.al_vapid_creer(text, text) from public, anon, authenticated;
grant execute on function public.al_cles(), public.al_vapid_creer(text, text) to service_role;

select cron.schedule('al-alertes', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://yoszqnmfkfqxertgrggf.supabase.co/functions/v1/alertes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'al_cron')),
    body := '{}'::jsonb, timeout_milliseconds := 30000);
$$);
