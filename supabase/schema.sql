-- Carask : comptes, synchronisation, factures et alertes.
-- À exécuter une fois dans l'éditeur SQL du projet Supabase. Peut être relancé sans perte.

create table if not exists public.al_items (
  user_id uuid not null references auth.users on delete cascade,
  col text not null check (col in ('vehicules', 'entretiens', 'garages', 'releves', 'planifies')),
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  data jsonb,                       -- null : fiche supprimée
  le bigint not null,               -- heure de la modification, en millisecondes
  rev bigint not null,              -- numéro d'ordre, par compte
  primary key (user_id, col, id)
);
create unique index if not exists al_items_rev on public.al_items (user_id, rev);

create table if not exists public.al_appareils (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) < 1000),
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  vu timestamptz not null default now()
);
create index if not exists al_appareils_user on public.al_appareils (user_id);

create table if not exists public.al_envois (
  user_id uuid not null references auth.users on delete cascade,
  id text not null,
  quand timestamptz not null,
  primary key (user_id, id, quand)
);

-- Aucun accès direct : tout passe par les fonctions ci-dessous.
alter table public.al_items enable row level security;
alter table public.al_appareils enable row level security;
alter table public.al_envois enable row level security;
revoke all on public.al_items, public.al_appareils, public.al_envois from anon, authenticated;

-- Envoie les modifications de l'appareil et rend ce qui a changé depuis p_rev.
-- Si deux appareils ont modifié la même fiche, la modification la plus récente gagne.
create or replace function public.al_sync(p_rev bigint, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  x jsonb;
  r bigint;
  heure bigint;
  maxi constant int := 200;
  recus jsonb;
  dernier bigint;
begin
  if moi is null then raise exception 'session'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > maxi then raise exception 'lot'; end if;
  perform pg_advisory_xact_lock(hashtextextended(moi::text, 0));
  select coalesce(max(rev), 0) into r from public.al_items where user_id = moi;
  for x in select * from jsonb_array_elements(p_items) loop
    if x->'d' is not null and jsonb_typeof(x->'d') not in ('object', 'null') then raise exception 'fiche'; end if;
    if length(x->>'d') > 200000 then raise exception 'fiche'; end if;
    heure := least((x->>'l')::bigint, (extract(epoch from now()) * 1000)::bigint + 60000);
    r := r + 1;
    insert into public.al_items as t (user_id, col, id, data, le, rev)
      values (moi, x->>'c', x->>'i', nullif(x->'d', 'null'::jsonb), heure, r)
      on conflict (user_id, col, id) do update set data = excluded.data, le = excluded.le, rev = excluded.rev
      where excluded.le >= t.le;
  end loop;
  if (select count(*) from public.al_items where user_id = moi) > 20000 then raise exception 'plein'; end if;
  -- 20 Mo de fiches par compte : la base gratuite est commune à tous.
  if jsonb_array_length(p_items) > 0 and (select sum(pg_column_size(data)) from public.al_items where user_id = moi) > 20971520 then raise exception 'plein'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('c', col, 'i', id, 'd', data, 'l', le) order by rev), '[]'), max(rev)
    into recus, dernier
    from (select * from public.al_items where user_id = moi and rev > p_rev order by rev limit maxi) s;
  return jsonb_build_object('items', recus, 'rev', coalesce(dernier, p_rev), 'suite', jsonb_array_length(recus) = maxi);
end $$;

create or replace function public.al_notif_abonner(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'session'; end if;
  -- Seulement les services de notification des navigateurs : le serveur n'écrit à aucune autre adresse.
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then raise exception 'appareil'; end if;
  insert into public.al_appareils (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, vu = now();
  delete from public.al_appareils where endpoint in
    (select endpoint from public.al_appareils where user_id = auth.uid() order by vu desc offset 20);
end $$;

create or replace function public.al_notif_retirer(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.al_appareils where endpoint = p_endpoint and user_id = auth.uid();
$$;

create or replace function public.al_supprimer_compte() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'session'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Au plus 10 alertes par compte et 200 en tout à chaque passage : un compte ne peut pas retarder les autres.
-- Alertes à envoyer maintenant. Chaque alerte n'est rendue qu'une fois ; sans appareil inscrit, elle attend jusqu'à deux jours.
create or replace function public.al_alertes_a_envoyer() returns table (
  user_id uuid, id text, quand timestamptz, titre text, vehicule text, prevu text, appareils jsonb)
language sql security definer set search_path = '' as $$
  with valides as materialized (
    select i.user_id, i.id, i.data, i.data->>'quand' as q
    from public.al_items i
    where i.col = 'planifies' and i.data is not null and i.data->>'fait' is distinct from 'true'
      and i.data->>'quand' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$'
      and pg_input_is_valid(i.data->>'quand', 'timestamptz')
      and i.data->>'quand' <= to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      and i.data->>'quand' > to_char((now() - interval '2 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      and exists (select 1 from public.al_appareils a where a.user_id = i.user_id)
  ), restantes as (
    select v.user_id, v.id, v.q::timestamptz as quand, v.data, row_number() over (partition by v.user_id order by v.q) as n
    from valides v
    where not exists (select 1 from public.al_envois x where x.user_id = v.user_id and x.id = v.id and x.quand = case when pg_input_is_valid(v.q, 'timestamptz') then v.q::timestamptz end)
  ), dues as (
    select user_id, id, quand, data from restantes where n <= 10 order by n, quand limit 200
  ), pris as (
    insert into public.al_envois (user_id, id, quand) select d.user_id, d.id, d.quand from dues d
    on conflict do nothing returning al_envois.user_id, al_envois.id, al_envois.quand
  )
  select d.user_id, d.id, d.quand, d.data->>'titre',
    coalesce(nullif(v.data->>'nom', ''), nullif(concat_ws(' ', nullif(v.data->>'marque', ''), nullif(v.data->>'modele', '')), ''), 'Véhicule'),
    d.data->>'date',
    (select jsonb_agg(jsonb_build_object('endpoint', a.endpoint, 'keys', jsonb_build_object('p256dh', a.p256dh, 'auth', a.auth)))
       from public.al_appareils a where a.user_id = d.user_id)
  from pris p join dues d using (user_id, id, quand)
  left join public.al_items v on v.user_id = d.user_id and v.col = 'vehicules' and v.id = d.data->>'vehiculeId';
$$;

revoke all on function public.al_sync(bigint, jsonb), public.al_notif_abonner(text, text, text), public.al_notif_retirer(text),
  public.al_supprimer_compte(), public.al_alertes_a_envoyer() from public, anon, authenticated;
grant execute on function public.al_sync(bigint, jsonb), public.al_notif_abonner(text, text, text), public.al_notif_retirer(text),
  public.al_supprimer_compte() to authenticated;
grant execute on function public.al_alertes_a_envoyer() to service_role;
grant select, delete on public.al_appareils, public.al_envois to service_role;

-- Factures : espace privé, un dossier par compte.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('factures', 'factures', false, 33554432, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Place par compte : 100 Mo et 300 fichiers, pour qu'un seul compte ne remplisse pas l'espace commun.
create or replace function public.al_place_factures() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 300 and coalesce(sum((o.metadata->>'size')::bigint), 0) < 104857600
  from storage.objects o where o.bucket_id = 'factures' and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;
revoke all on function public.al_place_factures() from public, anon;
grant execute on function public.al_place_factures() to authenticated;
drop policy if exists "factures : lire les siennes" on storage.objects;
drop policy if exists "factures : ajouter les siennes" on storage.objects;
drop policy if exists "factures : supprimer les siennes" on storage.objects;
create policy "factures : lire les siennes" on storage.objects for select to authenticated
  using (bucket_id = 'factures' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "factures : ajouter les siennes" on storage.objects for insert to authenticated
  with check (bucket_id = 'factures' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.al_place_factures()));
create policy "factures : supprimer les siennes" on storage.objects for delete to authenticated
  using (bucket_id = 'factures' and (storage.foldername(name))[1] = (select auth.uid())::text);
