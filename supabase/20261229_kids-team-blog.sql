-- OIKANIA KIDS & CARE: KIDS-Team (Knopf „KIDS“ in der Verwaltung) und Projektblog mit Redaktion
-- Stand 29.12.2026. Ausführen im Supabase SQL Editor. Ändert keine bestehenden Daten.
-- Wer im KIDS-Team ist,
--   1) erscheint mit seiner Visitenkarte auf kids.html unter „Projektpaten und Unterstützer“,
--   2) darf im Projektblog auf kids.html Beiträge schreiben, bearbeiten und löschen.
-- Admins dürfen den Blog immer bearbeiten. Setzt public.ist_admin() voraus (20261117_admin.sql).

-- 1) KIDS-Team ------------------------------------------------------------------------------
create table if not exists public.kids_team (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  sortierung int not null default 100,
  seit       timestamptz not null default now()
);
alter table public.kids_team enable row level security;
revoke all on public.kids_team from anon, authenticated;   -- Zugriff nur über die Funktionen unten

-- Die bisherigen Projektpaten übernehmen (Nadja Krämer, Lavanya Raj, Carmen Brablec, Manuela Pfeifer)
insert into public.kids_team (user_id, sortierung)
select v.id::uuid, v.n
from (values ('ab35b91a-1b5c-419f-b0fb-7c08fc2edc26', 1), ('c0bdebfa-4585-4260-992b-46e1c858a983', 2),
             ('6b3db90e-1ce6-47b7-94f9-d0f22aeebb58', 3), ('ee61387e-5775-4ddd-84fa-dcb505b88367', 4)) as v(id, n)
where exists (select 1 from public.profiles p where p.id = v.id::uuid)
on conflict (user_id) do nothing;

-- Öffentlich: wer im Team ist (für die Karten auf kids.html). Ausgeblendete Mitglieder nicht.
create or replace function public.kids_team_oeffentlich()
returns table (user_id uuid, sortierung int)
language sql stable security definer set search_path = public as $$
  select k.user_id, k.sortierung
  from public.kids_team k join public.profiles p on p.id = k.user_id
  where not coalesce(p.admin_gesperrt, false)
  order by k.sortierung, k.seit;
$$;
grant execute on function public.kids_team_oeffentlich() to anon, authenticated;

-- Darf ich Blogbeiträge schreiben?
create or replace function public.ist_kids_redakteur()
returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and (exists (select 1 from public.kids_team where user_id = auth.uid()) or public.ist_admin());
$$;
-- auch anon, weil die Leseregel des Blogs sie aufruft (liefert ohne Login immer false)
grant execute on function public.ist_kids_redakteur() to anon, authenticated;

-- Verwaltung: Liste und Knopf
create or replace function public.admin_kids_liste()
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  return query select user_id from public.kids_team;
end $$;
revoke all on function public.admin_kids_liste() from public, anon;
grant execute on function public.admin_kids_liste() to authenticated;

create or replace function public.admin_kids_setzen(p_id uuid, p_an boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  if p_an then
    insert into public.kids_team (user_id, sortierung)
    values (p_id, coalesce((select max(sortierung) + 1 from public.kids_team), 1))
    on conflict (user_id) do nothing;
  else
    delete from public.kids_team where user_id = p_id;
  end if;
end $$;
revoke all on function public.admin_kids_setzen(uuid, boolean) from public, anon;
grant execute on function public.admin_kids_setzen(uuid, boolean) to authenticated;

-- 2) Projektblog ----------------------------------------------------------------------------
create table if not exists public.kids_beitraege (
  id              uuid primary key default gen_random_uuid(),
  kategorie       text not null default 'kids' check (kategorie in ('kids', 'care')),
  stichwort       text check (char_length(stichwort) <= 80),     -- z. B. „Projektidee · Dialog“
  zusatz          text check (char_length(zusatz) <= 80),        -- z. B. Datum oder Untertitel rechts oben
  titel           text not null check (char_length(titel) between 1 and 140),
  kurz            text check (char_length(kurz) <= 400),         -- Anrisstext
  inhalt          text check (char_length(inhalt) <= 20000),     -- „Beitrag lesen“, Absätze durch Leerzeile
  veroeffentlicht boolean not null default true,
  autor           uuid default auth.uid() references public.profiles(id) on delete set null,
  erstellt_am     timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);
alter table public.kids_beitraege enable row level security;

drop policy if exists "kids beitraege lesen" on public.kids_beitraege;
create policy "kids beitraege lesen" on public.kids_beitraege
  for select to anon, authenticated using (veroeffentlicht or public.ist_kids_redakteur());

drop policy if exists "kids beitraege anlegen" on public.kids_beitraege;
create policy "kids beitraege anlegen" on public.kids_beitraege
  for insert to authenticated with check (public.ist_kids_redakteur());

drop policy if exists "kids beitraege aendern" on public.kids_beitraege;
create policy "kids beitraege aendern" on public.kids_beitraege
  for update to authenticated using (public.ist_kids_redakteur()) with check (public.ist_kids_redakteur());

drop policy if exists "kids beitraege loeschen" on public.kids_beitraege;
create policy "kids beitraege loeschen" on public.kids_beitraege
  for delete to authenticated using (public.ist_kids_redakteur());

revoke all on public.kids_beitraege from anon, authenticated;
grant select on public.kids_beitraege to anon;
grant select, insert, update, delete on public.kids_beitraege to authenticated;

create or replace function public.kids_beitraege_zeit() returns trigger
language plpgsql as $$ begin new.aktualisiert_am := now(); return new; end $$;
drop trigger if exists kids_beitraege_zeit on public.kids_beitraege;
create trigger kids_beitraege_zeit before update on public.kids_beitraege
  for each row execute function public.kids_beitraege_zeit();

-- Die vier bisherigen Beiträge übernehmen (nur wenn der Blog noch leer ist)
insert into public.kids_beitraege (kategorie, stichwort, zusatz, titel, kurz, inhalt, autor, erstellt_am)
select v.kategorie, v.stichwort, v.zusatz, v.titel, v.kurz, v.inhalt, null, v.erstellt_am
from (values
  ('kids', 'Auftakt · vorgesehen', 'Do., 12. November 2026 · 17 Uhr', 'Wie alles beginnt',
   'Beim ersten Kennenlernen finden wir heraus, was jede Person mitbringt und wo wir gemeinsam anfangen können.',
   'Drei Fragen begleiten uns beim Auftakt: Was haben wir schon? Was können wir vorleben? Was können wir verändern? Aus den Antworten wählen wir einen ersten Schritt, der Kindern im Alltag mehr Raum für ihre Ideen gibt.',
   timestamptz '2026-11-12 12:00+01'),
  ('kids', 'Projektidee · Dialog', 'Kinderstimmen im Alltag', 'Was würdest du ändern?',
   'Eine einfache Frage öffnet das Gespräch darüber, was Kinder in ihrer Schule oder ihrem Ort verändern möchten.',
   'In einer kleinen Gesprächsrunde könnten Kinder ihre Wünsche erzählen, aufschreiben oder zeichnen. Gemeinsam wählen sie eine Idee aus und besprechen mit Erwachsenen, was es für einen ersten Versuch braucht. Danach erfahren sie, was aus ihrem Vorschlag geworden ist.',
   timestamptz '2026-11-12 11:00+01'),
  ('kids', 'Projektidee · Kreativität', 'Gemeinsam ausprobieren', 'Eine Werkstatt für Ideen',
   'Wie wäre ein Nachmittag, an dem Kinder selbst entscheiden, was sie bauen, erfinden oder gestalten?',
   'Papier, Karton, Stifte und Fundstücke können als Ausgangspunkt reichen. Erwachsene stellen Material bereit und helfen bei Bedarf. Am Ende entscheiden die Kinder selbst, ob sie zeigen möchten, was sie gebaut oder unterwegs entdeckt haben.',
   timestamptz '2026-11-12 10:00+01'),
  ('care', 'Projektidee', 'Nachbarschaft und Begegnung', 'Ein Tisch für die Nachbarschaft',
   'Ein offener Treff für Menschen, die sich in ihrer Nachbarschaft mehr Austausch wünschen.',
   'Ein erster Nachmittag könnte in einem Gemeindehaus oder einem Café stattfinden. Gesucht wären ein Ort und Menschen, die den Treff gemeinsam vorbereiten und begleiten möchten. Kontakt zum Projekt: info@oikania.com',
   timestamptz '2026-11-12 09:00+01')
) as v(kategorie, stichwort, zusatz, titel, kurz, inhalt, erstellt_am)
where not exists (select 1 from public.kids_beitraege);
