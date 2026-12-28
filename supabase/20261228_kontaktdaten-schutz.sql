-- OIKANIA: Kontaktdaten der Mitglieder schützen (28.12.2026)
-- Im Supabase SQL Editor komplett einfügen und einmal ausführen ("Run").
-- Kann gefahrlos mehrfach ausgeführt werden.
--
-- Was sich ändert:
--  1. Die Tabelle profiles gibt per öffentlichem Schlüssel nur noch das EIGENE Profil heraus
--     (zusätzliche, einschränkende Regel; bestehende Regeln bleiben unverändert).
--  2. Neues öffentliches Verzeichnis "mitglieder_verzeichnis": nur sichtbare Profile,
--     OHNE E-Mail, Telefon, Website, Social-Links und Termin-Link.
--  3. Neue Funktion "mitglieder_kontakte": liefert Kontaktdaten nur an eingeloggte
--     Mitglieder und nur von Profilen, die "Kontaktdaten anzeigen" angehakt haben.
-- Eigenes Profil, Speichern und Verwaltung funktionieren wie bisher.

-- 1) profiles: lesen nur noch das eigene Profil
drop policy if exists "profile nur eigenes lesen" on public.profiles;
create policy "profile nur eigenes lesen" on public.profiles
  as restrictive for select to public
  using (id = auth.uid());

-- 2) Öffentliches Verzeichnis ohne Kontaktdaten
create or replace view public.mitglieder_verzeichnis
with (security_barrier = true) as
  select id, full_name, company, role, location, primary_topic, looking_for, offering,
         about, avatar_url, cover_url, contact_visible, is_public
  from public.profiles
  where is_public = true and coalesce(admin_gesperrt, false) = false;

-- Nur lesen erlauben (Supabase vergibt sonst automatisch auch Schreibrechte auf neue Views)
revoke all on public.mitglieder_verzeichnis from public, anon, authenticated;
grant select on public.mitglieder_verzeichnis to anon, authenticated;

-- 3) Kontaktdaten nur für eingeloggte Mitglieder und nur, wenn freigegeben
create or replace function public.mitglieder_kontakte()
returns table (id uuid, email text, phone text, website text, social_url text,
               telegram text, instagram text, facebook text, tiktok text, termin_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.email::text, p.phone::text, p.website::text, p.social_url::text,
         p.telegram::text, p.instagram::text, p.facebook::text, p.tiktok::text, p.termin_url::text
  from public.profiles p
  where auth.uid() is not null
    and p.is_public = true
    and p.contact_visible = true
    and coalesce(p.admin_gesperrt, false) = false
$$;
revoke all on function public.mitglieder_kontakte() from public, anon;
grant execute on function public.mitglieder_kontakte() to authenticated;

notify pgrst, 'reload schema';
