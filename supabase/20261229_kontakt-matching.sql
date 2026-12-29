-- OIKANIA KI-Matching: tägliche Kontakt-Vorschläge auf Basis von „Ich biete“ / „Ich suche“
-- Stand 29.12.2026. Ausführen im Supabase SQL Editor. Ändert keine bestehenden Daten.

-- 1) Vorschläge (werden täglich von der Funktion kontakt-matching neu geschrieben)
create table if not exists public.kontakt_vorschlaege (
  fuer        uuid not null references public.profiles(id) on delete cascade,
  rang        smallint not null check (rang between 1 and 5),
  partner     uuid not null references public.profiles(id) on delete cascade,
  prozent     smallint not null check (prozent between 0 and 100),
  grund       text,
  erstellt_am timestamptz not null default now(),
  primary key (fuer, rang)
);

alter table public.kontakt_vorschlaege enable row level security;

-- Jedes Mitglied liest nur seine eigenen Vorschläge. Schreiben nur die Funktion (Service-Rolle).
drop policy if exists "eigene vorschlaege lesen" on public.kontakt_vorschlaege;
create policy "eigene vorschlaege lesen" on public.kontakt_vorschlaege
  for select to authenticated using (fuer = auth.uid());

revoke all on public.kontakt_vorschlaege from anon;
revoke insert, update, delete on public.kontakt_vorschlaege from authenticated;
grant select on public.kontakt_vorschlaege to authenticated;

-- 2) Abfrage für „Mein Profil“: eigene Vorschläge mit den öffentlichen Profildaten des Partners
--    (nur Partner, die im Mitgliederverzeichnis sichtbar sind)
create or replace function public.meine_kontaktvorschlaege()
returns table (
  rang smallint, prozent smallint, grund text, erstellt_am timestamptz,
  partner uuid, full_name text, avatar_url text, role text, company text,
  offering text, looking_for text
)
language sql
stable
security definer
set search_path = public
as $$
  select v.rang, v.prozent, v.grund, v.erstellt_am,
         v.partner, m.full_name, m.avatar_url, m.role, m.company,
         left(m.offering, 300), left(m.looking_for, 300)
  from public.kontakt_vorschlaege v
  join public.mitglieder_verzeichnis m on m.id = v.partner
  where v.fuer = auth.uid()
  order by v.rang;
$$;

revoke all on function public.meine_kontaktvorschlaege() from public, anon;
grant execute on function public.meine_kontaktvorschlaege() to authenticated;
