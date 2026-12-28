-- Carask : parc partagé en famille. À exécuter après schema.sql. Peut être relancé sans perte.
-- Une personne invitée travaille dans l'espace de celle qui l'invite. Ses propres fiches restent de côté et reviennent si elle quitte le partage.
create table if not exists public.al_membres (
  user_id uuid primary key references auth.users on delete cascade,
  proprio uuid not null references auth.users on delete cascade,
  le timestamptz not null default now(),
  check (user_id <> proprio)
);
create index if not exists al_membres_proprio on public.al_membres (proprio);
create table if not exists public.al_invitations (
  code text primary key,
  proprio uuid not null unique references auth.users on delete cascade,
  expire timestamptz not null
);
alter table public.al_membres enable row level security;
alter table public.al_invitations enable row level security;
revoke all on public.al_membres, public.al_invitations from anon, authenticated;

-- Compte dont on voit les fiches : le sien, ou celui de la personne qui partage.
create or replace function public.al_mon_espace() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce((select m.proprio from public.al_membres m where m.user_id = auth.uid()), auth.uid());
$$;

create or replace function public.al_foyer() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('espace', e.id, 'proprio', e.id = auth.uid(), 'membres', (
    select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'mail', u.email, 'moi', u.id = auth.uid(), 'proprio', u.id = e.id) order by u.id <> e.id, u.email), '[]')
    from auth.users u where u.id = e.id or u.id in (select m.user_id from public.al_membres m where m.proprio = e.id)))
  from (select public.al_mon_espace() as id) e where e.id is not null;
$$;

-- Un code neuf remplace l'ancien. Il sert une fois, pendant 7 jours.
create or replace function public.al_foyer_inviter() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  octets bytea := extensions.gen_random_bytes(10);
  c text := '';
begin
  if moi is null then raise exception 'session'; end if;
  perform pg_advisory_xact_lock(hashtextextended('al_foyer', 0));
  if exists (select 1 from public.al_membres where user_id = moi) then raise exception 'membre'; end if;
  if (select count(*) from public.al_membres where proprio = moi) >= 9 then raise exception 'complet'; end if;
  for i in 0..9 loop c := c || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(octets, i) % 32 + 1, 1); end loop;
  delete from public.al_invitations where proprio = moi or expire < now();
  insert into public.al_invitations values (c, moi, now() + interval '7 days');
  return jsonb_build_object('code', c);
end $$;

create or replace function public.al_foyer_rejoindre(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  chef uuid;
begin
  if moi is null then raise exception 'session'; end if;
  perform pg_advisory_xact_lock(hashtextextended('al_foyer', 0));
  if exists (select 1 from public.al_membres where user_id = moi) then return '{"erreur": "membre"}'; end if;
  if exists (select 1 from public.al_membres where proprio = moi) then return '{"erreur": "proprio"}'; end if;
  select proprio into chef from public.al_invitations where code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) and expire > now();
  if chef is null then return '{"erreur": "code"}'; end if;
  if chef = moi then return '{"erreur": "soi"}'; end if;
  delete from public.al_invitations where proprio in (chef, moi);
  insert into public.al_membres (user_id, proprio) values (moi, chef);
  return '{}';
end $$;

-- Quitter le partage, ou retirer quelqu'un du sien.
create or replace function public.al_foyer_retirer(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.al_membres where user_id = p_user and auth.uid() in (user_id, proprio);
$$;

-- Synchronisation dans l'espace partagé. p_espace : celui que l'appareil connaît ; s'il a changé, rien n'est écrit et l'appareil repart de zéro.
drop function if exists public.al_sync(bigint, jsonb);
create or replace function public.al_sync(p_rev bigint, p_items jsonb, p_espace uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  espace uuid := public.al_mon_espace();
  x jsonb;
  r bigint;
  heure bigint;
  maxi constant int := 200;
  recus jsonb;
  dernier bigint;
begin
  if espace is null then raise exception 'session'; end if;
  if p_espace is distinct from espace and p_espace is not null then return jsonb_build_object('espace', espace, 'change', true); end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > maxi then raise exception 'lot'; end if;
  perform pg_advisory_xact_lock(hashtextextended(espace::text, 0));
  select coalesce(max(rev), 0) into r from public.al_items where user_id = espace;
  for x in select * from jsonb_array_elements(p_items) loop
    if x->'d' is not null and jsonb_typeof(x->'d') not in ('object', 'null') then raise exception 'fiche'; end if;
    if length(x->>'d') > 200000 then raise exception 'fiche'; end if;
    heure := least((x->>'l')::bigint, (extract(epoch from now()) * 1000)::bigint + 60000);
    r := r + 1;
    insert into public.al_items as t (user_id, col, id, data, le, rev)
      values (espace, x->>'c', x->>'i', nullif(x->'d', 'null'::jsonb), heure, r)
      on conflict (user_id, col, id) do update set data = excluded.data, le = excluded.le, rev = excluded.rev
      where excluded.le >= t.le;
  end loop;
  if (select count(*) from public.al_items where user_id = espace) > 20000 then raise exception 'plein'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('c', col, 'i', id, 'd', data, 'l', le) order by rev), '[]'), max(rev)
    into recus, dernier
    from (select * from public.al_items where user_id = espace and rev > p_rev order by rev limit maxi) s;
  return jsonb_build_object('items', recus, 'rev', coalesce(dernier, p_rev), 'suite', jsonb_array_length(recus) = maxi, 'espace', espace);
end $$;

-- Alertes : elles arrivent sur les appareils de tous ceux qui partagent le parc. Les fiches mises de côté n'alertent pas.
create or replace function public.al_alertes_a_envoyer() returns table (
  user_id uuid, id text, quand timestamptz, titre text, vehicule text, prevu text, appareils jsonb)
language sql security definer set search_path = '' as $$
  with dest as (
    select coalesce(m.proprio, a.user_id) as espace, a.* from public.al_appareils a left join public.al_membres m on m.user_id = a.user_id
  ), dues as (
    select i.user_id, i.id, (i.data->>'quand')::timestamptz as quand, i.data
    from public.al_items i
    where i.col = 'planifies' and i.data is not null and i.data->>'fait' is distinct from 'true'
      and i.data->>'quand' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$'
      and i.data->>'quand' <= to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      and i.data->>'quand' > to_char((now() - interval '2 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      and exists (select 1 from dest d where d.espace = i.user_id)
  ), pris as (
    insert into public.al_envois (user_id, id, quand) select d.user_id, d.id, d.quand from dues d
    on conflict do nothing returning al_envois.user_id, al_envois.id, al_envois.quand
  )
  select d.user_id, d.id, d.quand, d.data->>'titre',
    coalesce(nullif(v.data->>'nom', ''), nullif(concat_ws(' ', nullif(v.data->>'marque', ''), nullif(v.data->>'modele', '')), ''), 'Véhicule'),
    d.data->>'date',
    (select jsonb_agg(jsonb_build_object('endpoint', a.endpoint, 'keys', jsonb_build_object('p256dh', a.p256dh, 'auth', a.auth)))
       from dest a where a.espace = d.user_id)
  from pris p join dues d using (user_id, id, quand)
  left join public.al_items v on v.user_id = d.user_id and v.col = 'vehicules' and v.id = d.data->>'vehiculeId';
$$;

-- Factures et photos : le dossier de l'espace partagé, plus le sien pour pouvoir l'effacer avec son compte.
create or replace function public.al_place_factures() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 300 and coalesce(sum((o.metadata->>'size')::bigint), 0) < 104857600
  from storage.objects o where o.bucket_id = 'factures' and (storage.foldername(o.name))[1] = public.al_mon_espace()::text;
$$;
drop policy if exists "factures : lire les siennes" on storage.objects;
drop policy if exists "factures : ajouter les siennes" on storage.objects;
drop policy if exists "factures : supprimer les siennes" on storage.objects;
create policy "factures : lire les siennes" on storage.objects for select to authenticated
  using (bucket_id = 'factures' and (storage.foldername(name))[1] in ((select auth.uid())::text, (select public.al_mon_espace())::text));
create policy "factures : ajouter les siennes" on storage.objects for insert to authenticated
  with check (bucket_id = 'factures' and (storage.foldername(name))[1] = (select public.al_mon_espace())::text and (select public.al_place_factures()));
create policy "factures : supprimer les siennes" on storage.objects for delete to authenticated
  using (bucket_id = 'factures' and (storage.foldername(name))[1] in ((select auth.uid())::text, (select public.al_mon_espace())::text));

revoke all on function public.al_mon_espace(), public.al_foyer(), public.al_foyer_inviter(), public.al_foyer_rejoindre(text), public.al_foyer_retirer(uuid),
  public.al_sync(bigint, jsonb, uuid), public.al_alertes_a_envoyer(), public.al_place_factures() from public, anon, authenticated;
grant execute on function public.al_mon_espace(), public.al_foyer(), public.al_foyer_inviter(), public.al_foyer_rejoindre(text), public.al_foyer_retirer(uuid),
  public.al_sync(bigint, jsonb, uuid), public.al_place_factures() to authenticated;
grant execute on function public.al_alertes_a_envoyer() to service_role;
notify pgrst, 'reload schema';
