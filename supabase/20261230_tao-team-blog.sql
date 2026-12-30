-- OIKANIA TAO 365: TAO-Experten (Knopf „TAO“ in der Verwaltung) und TAO-Blog mit Redaktion
-- Stand 30.12.2026. Ausführen im Supabase SQL Editor. Ändert keine bestehenden Daten.
-- Gleicher Aufbau wie 20261229_kids-team-blog.sql. Wer TAO-Experte ist,
--   1) erscheint mit seiner Visitenkarte auf tao.html unter „Experten“,
--   2) darf im TAO-Blog auf tao.html Beiträge schreiben, bearbeiten und löschen.
-- Admins dürfen den Blog immer bearbeiten. Setzt public.ist_admin() voraus (20261117_admin.sql).

-- 1) TAO-Experten ------------------------------------------------------------------------------
create table if not exists public.tao_team (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  sortierung int not null default 100,
  seit       timestamptz not null default now()
);
alter table public.tao_team enable row level security;
revoke all on public.tao_team from anon, authenticated;   -- Zugriff nur über die Funktionen unten

-- Start-Experten übernehmen: Nadja Krämer und Daniel Kluge (Rica-Jannice folgt, sobald sie ein OIKANIA-Konto hat)
insert into public.tao_team (user_id, sortierung)
select v.id::uuid, v.n
from (values ('ab35b91a-1b5c-419f-b0fb-7c08fc2edc26', 1), ('b9ca2825-1147-4f67-adfd-f4f3cecfb404', 3)) as v(id, n)
where exists (select 1 from public.profiles p where p.id = v.id::uuid)
on conflict (user_id) do nothing;

-- Öffentlich: wer im Team ist (für die Karten auf tao.html). Ausgeblendete Mitglieder nicht.
create or replace function public.tao_team_oeffentlich()
returns table (user_id uuid, sortierung int)
language sql stable security definer set search_path = public as $$
  select k.user_id, k.sortierung
  from public.tao_team k join public.profiles p on p.id = k.user_id
  where not coalesce(p.admin_gesperrt, false)
  order by k.sortierung, k.seit;
$$;
grant execute on function public.tao_team_oeffentlich() to anon, authenticated;

-- Darf ich Blogbeiträge schreiben?
create or replace function public.ist_tao_redakteur()
returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and (exists (select 1 from public.tao_team where user_id = auth.uid()) or public.ist_admin());
$$;
-- auch anon, weil die Leseregel des Blogs sie aufruft (liefert ohne Login immer false)
grant execute on function public.ist_tao_redakteur() to anon, authenticated;

-- Verwaltung: Liste und Knopf
create or replace function public.admin_tao_liste()
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  return query select user_id from public.tao_team;
end $$;
revoke all on function public.admin_tao_liste() from public, anon;
grant execute on function public.admin_tao_liste() to authenticated;

create or replace function public.admin_tao_setzen(p_id uuid, p_an boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  if p_an then
    insert into public.tao_team (user_id, sortierung)
    values (p_id, coalesce((select max(sortierung) + 1 from public.tao_team), 1))
    on conflict (user_id) do nothing;
  else
    delete from public.tao_team where user_id = p_id;
  end if;
end $$;
revoke all on function public.admin_tao_setzen(uuid, boolean) from public, anon;
grant execute on function public.admin_tao_setzen(uuid, boolean) to authenticated;

-- 2) TAO-Blog ----------------------------------------------------------------------------
create table if not exists public.tao_beitraege (
  id              uuid primary key default gen_random_uuid(),
  kategorie       text not null default 'tao365' check (kategorie in ('tao365', 'impulse', 'wissen')),
  stichwort       text check (char_length(stichwort) <= 80),     -- z. B. „Januar · Wurzeln“
  zusatz          text check (char_length(zusatz) <= 80),        -- z. B. Datum oder Untertitel rechts oben
  titel           text not null check (char_length(titel) between 1 and 140),
  kurz            text check (char_length(kurz) <= 400),         -- Anrisstext
  inhalt          text check (char_length(inhalt) <= 20000),     -- „Beitrag lesen“, Absätze durch Leerzeile
  veroeffentlicht boolean not null default true,
  autor           uuid default auth.uid() references public.profiles(id) on delete set null,
  erstellt_am     timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);
alter table public.tao_beitraege enable row level security;

drop policy if exists "tao beitraege lesen" on public.tao_beitraege;
create policy "tao beitraege lesen" on public.tao_beitraege
  for select to anon, authenticated using (veroeffentlicht or public.ist_tao_redakteur());

drop policy if exists "tao beitraege anlegen" on public.tao_beitraege;
create policy "tao beitraege anlegen" on public.tao_beitraege
  for insert to authenticated with check (public.ist_tao_redakteur());

drop policy if exists "tao beitraege aendern" on public.tao_beitraege;
create policy "tao beitraege aendern" on public.tao_beitraege
  for update to authenticated using (public.ist_tao_redakteur()) with check (public.ist_tao_redakteur());

drop policy if exists "tao beitraege loeschen" on public.tao_beitraege;
create policy "tao beitraege loeschen" on public.tao_beitraege
  for delete to authenticated using (public.ist_tao_redakteur());

revoke all on public.tao_beitraege from anon, authenticated;
grant select on public.tao_beitraege to anon;
grant select, insert, update, delete on public.tao_beitraege to authenticated;

create or replace function public.tao_beitraege_zeit() returns trigger
language plpgsql as $$ begin new.aktualisiert_am := now(); return new; end $$;
drop trigger if exists tao_beitraege_zeit on public.tao_beitraege;
create trigger tao_beitraege_zeit before update on public.tao_beitraege
  for each row execute function public.tao_beitraege_zeit();

-- Drei Startbeiträge (nur wenn der Blog noch leer ist)
insert into public.tao_beitraege (kategorie, stichwort, zusatz, titel, kurz, inhalt, autor, erstellt_am)
select v.kategorie, v.stichwort, v.zusatz, v.titel, v.kurz, v.inhalt, null, v.erstellt_am
from (values
  ('wissen', 'Live-Vertiefung · Rica', null, 'ANKommen: Raum für Vertiefung',
   'Mit Rica die Themen der Woche gemeinsam vertiefen und bewusst erleben.',
   'Die wöchentliche Live-Vertiefung ANKommen mit Rica öffnet einen Raum für die Erfahrungen der Woche. Die Teilnahme erfolgt über den vorgesehenen Zugang nach der kostenfreien OIKANIA-Registrierung. Aktuelle Zugangsinformationen folgen nach Abstimmung.',
   timestamptz '2027-01-01 10:00+01'),
  ('impulse', 'Januar · Nadja', null, 'Familie, Wurzeln und Ahnen',
   'Was trägt dich? Der Januar lädt dich ein, deine Wurzeln bewusst wahrzunehmen.',
   'Jeder Mensch hat eine Geschichte. Wurzeln können Familie, gewählte Bezugspersonen, Orte und Gemeinschaften sein. Nimm heute wahr, was dir im Alltag Halt gibt, ohne es zu bewerten.

Die vollständigen persönlichen und unternehmerischen Tagesimpulse bekommst du nach deiner kostenfreien Registrierung bei OIKANIA.',
   timestamptz '2027-01-01 11:00+01'),
  ('tao365', 'Willkommen', null, 'Willkommen bei TAO 365',
   'Ein neues Jahr. Ein neuer Raum für Entwicklung. Du darfst jederzeit beginnen.',
   'TAO 365 ist eine Einladung, dein Leben bewusst zu gestalten. Jeden Tag ein Impuls, jede Woche eine Live-Vertiefung mit Rica und sonntags die Herzöffnungssession mit Daniel.

Du kannst jederzeit einsteigen. Beginne mit einem kleinen Impuls und entdecke deinen eigenen Weg.',
   timestamptz '2027-01-01 12:00+01')
) as v(kategorie, stichwort, zusatz, titel, kurz, inhalt, erstellt_am)
where not exists (select 1 from public.tao_beitraege);
