-- OIKANIA: Kunden exportieren und importieren in der Verwaltung (30.12.2026)
-- Einmal im Supabase-SQL-Editor ausführen. Kann mehrfach ausgeführt werden.
--  1. admin_partner_kontakte(): Telefon und weitere Kontaktwege der Mitglieder für den Export (nur Admins).
--  2. Tabelle kunden_kontakte: importierte Kunden, die (noch) kein Konto haben. Nur Admins lesen/schreiben.
--  3. admin_kunden_import(jsonb, quelle, freischalten): liest eine Liste ein.
--     Die Vorschau zeigt Dubletten (gleicher Name und/oder gleiche E-Mail) an; der Admin wählt je Zeile.
--     Zeilen mit "erzwingen": true werden immer importiert (bewusst trotz Dublette ausgewählt).
--     Alle anderen Zeilen prüft der Server noch einmal: gleiche E-Mail oder gleicher Vor-+Nachname = nicht importiert.
--     p_freischalten = true: alle neuen Kontakte sofort freigeschaltet, sonst warten sie auf Freischaltung von Hand.
--  4. admin_kunde_freischalten(uuid, boolean): Kontakt von Hand freischalten oder zurücknehmen.
--  5. admin_kunden_email_aktualisieren(jsonb): nur die E-Mail bestehender Kontakte ersetzen (alte E-Mail kommt in die Notiz).
-- Es werden keine Konten angelegt und keine E-Mails verschickt.

-- 1) Kontaktwege der Mitglieder
create or replace function public.admin_partner_kontakte()
returns table (id uuid, phone text, website text, telegram text, instagram text, facebook text, tiktok text, termin_url text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  return query
  select p.id, p.phone::text, p.website::text, p.telegram::text, p.instagram::text, p.facebook::text, p.tiktok::text, p.termin_url::text
  from public.profiles p;
end $$;
revoke execute on function public.admin_partner_kontakte() from public, anon;
grant execute on function public.admin_partner_kontakte() to authenticated;

-- 2) Importierte Kunden
create table if not exists public.kunden_kontakte (
  id           uuid primary key default gen_random_uuid(),
  vorname      text,
  nachname     text,
  firma        text,
  email        text,
  telefon      text,
  strasse      text,
  plz          text,
  ort          text,
  land         text,
  notiz        text,
  quelle       text,
  erstellt_am  timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  erstellt_von uuid default auth.uid(),
  freigeschaltet    boolean not null default false,
  freigeschaltet_am timestamptz,
  freigeschaltet_von uuid
);
alter table public.kunden_kontakte add column if not exists freigeschaltet boolean not null default false;
alter table public.kunden_kontakte add column if not exists freigeschaltet_am timestamptz;
alter table public.kunden_kontakte add column if not exists freigeschaltet_von uuid;
-- Einladung zum Konto (Edge Function kunden-einladen)
alter table public.kunden_kontakte add column if not exists konto_id uuid;
alter table public.kunden_kontakte add column if not exists eingeladen_am timestamptz;
create index if not exists kunden_kontakte_email on public.kunden_kontakte (lower(email));
alter table public.kunden_kontakte enable row level security;
revoke all on public.kunden_kontakte from anon;
grant select, insert, update, delete on public.kunden_kontakte to authenticated;
drop policy if exists "kunden nur admins" on public.kunden_kontakte;
create policy "kunden nur admins" on public.kunden_kontakte
  for all to authenticated using (public.ist_admin()) with check (public.ist_admin());

-- 3) Import: p_zeilen = [{vorname, nachname, firma, email, telefon, strasse, plz, ort, land, notiz}, …]
-- Rückgabe: Anzahl neu, Anzahl Dubletten (nicht importiert), Anzahl leerer Zeilen, Liste der Dubletten (Name/E-Mail + Grund).
drop function if exists public.admin_kunden_import(jsonb, text);
drop function if exists public.admin_kunden_import(jsonb, text, boolean);
create function public.admin_kunden_import(p_zeilen jsonb, p_quelle text default null, p_freischalten boolean default false)
returns table (neu int, dubletten int, uebersprungen int, dubletten_liste jsonb)
language plpgsql security definer set search_path = public, auth as $$
declare z jsonb; v_neu int := 0; v_dup int := 0; v_skip int := 0; v_liste jsonb := '[]'::jsonb;
  v_mail text; v_vn text; v_nn text; v_name text; v_grund text;
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  if jsonb_typeof(p_zeilen) <> 'array' then raise exception 'Liste erwartet'; end if;
  if jsonb_array_length(p_zeilen) > 5000 then raise exception 'Höchstens 5000 Zeilen auf einmal'; end if;
  for z in select * from jsonb_array_elements(p_zeilen) loop
    v_mail := nullif(lower(trim(coalesce(z->>'email', ''))), '');
    v_vn := nullif(trim(coalesce(z->>'vorname', '')), '');
    v_nn := nullif(trim(coalesce(z->>'nachname', '')), '');
    v_name := lower(regexp_replace(trim(coalesce(v_vn, '') || ' ' || coalesce(v_nn, '')), '\s+', ' ', 'g'));
    if v_mail is null and v_vn is null and v_nn is null and coalesce(trim(z->>'firma'), '') = '' then
      v_skip := v_skip + 1; continue;
    end if;
    v_grund := null;
    if coalesce((z->>'erzwingen')::boolean, false) then v_grund := null; -- vom Admin trotz Dublette ausgewählt
    elsif v_mail is not null and exists (select 1 from public.kunden_kontakte k where lower(k.email) = v_mail) then v_grund := 'E-Mail schon als Kontakt vorhanden';
    elsif v_mail is not null and exists (select 1 from auth.users u where lower(u.email) = v_mail) then v_grund := 'E-Mail gehört schon zu einem Mitglied';
    elsif coalesce((z->>'trotz_name')::boolean, false) then v_grund := null;
    elsif v_vn is not null and v_nn is not null and exists (select 1 from public.kunden_kontakte k
          where lower(regexp_replace(trim(coalesce(k.vorname, '') || ' ' || coalesce(k.nachname, '')), '\s+', ' ', 'g')) = v_name) then v_grund := 'Vor- und Nachname schon als Kontakt vorhanden';
    elsif v_vn is not null and v_nn is not null and exists (select 1 from public.profiles p
          where lower(regexp_replace(trim(coalesce(p.full_name, '')), '\s+', ' ', 'g')) = v_name) then v_grund := 'Vor- und Nachname gehören schon zu einem Mitglied';
    end if;
    if v_grund is not null then
      v_dup := v_dup + 1;
      if jsonb_array_length(v_liste) < 500 then
        v_liste := v_liste || jsonb_build_object('name', trim(coalesce(v_vn, '') || ' ' || coalesce(v_nn, '')), 'email', v_mail, 'grund', v_grund);
      end if;
      continue;
    end if;
    insert into public.kunden_kontakte (vorname, nachname, firma, email, telefon, strasse, plz, ort, land, notiz, quelle,
                                        freigeschaltet, freigeschaltet_am, freigeschaltet_von)
    values (v_vn, v_nn, nullif(trim(z->>'firma'), ''), v_mail,
            nullif(trim(z->>'telefon'), ''), nullif(trim(z->>'strasse'), ''), nullif(trim(z->>'plz'), ''),
            nullif(trim(z->>'ort'), ''), nullif(trim(z->>'land'), ''), nullif(trim(z->>'notiz'), ''), p_quelle,
            coalesce(p_freischalten, false), case when p_freischalten then now() end, case when p_freischalten then auth.uid() end);
    v_neu := v_neu + 1;
  end loop;
  return query select v_neu, v_dup, v_skip, v_liste;
end $$;
revoke execute on function public.admin_kunden_import(jsonb, text, boolean) from public, anon;
grant execute on function public.admin_kunden_import(jsonb, text, boolean) to authenticated;

-- 4) Von Hand freischalten
create or replace function public.admin_kunde_freischalten(p_id uuid, p_frei boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  update public.kunden_kontakte set freigeschaltet = p_frei,
    freigeschaltet_am = case when p_frei then now() end, freigeschaltet_von = case when p_frei then auth.uid() end,
    geaendert_am = now()
  where id = p_id;
end $$;
revoke execute on function public.admin_kunde_freischalten(uuid, boolean) from public, anon;
grant execute on function public.admin_kunde_freischalten(uuid, boolean) to authenticated;

-- 5) Nur die E-Mail bestehender Kontakte ersetzen (Import: gleicher Name, neuere E-Mail in der Datei)
--    p_liste = [{id, email}, …]. Übersprungen wird, wenn die neue E-Mail schon bei einem anderen Kontakt steht.
create or replace function public.admin_kunden_email_aktualisieren(p_liste jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare z jsonb; v_mail text; v_n int := 0; v_alt text;
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  if jsonb_typeof(p_liste) <> 'array' then raise exception 'Liste erwartet'; end if;
  for z in select * from jsonb_array_elements(p_liste) loop
    v_mail := nullif(lower(trim(coalesce(z->>'email', ''))), '');
    if v_mail is null then continue; end if;
    if exists (select 1 from public.kunden_kontakte k where lower(k.email) = v_mail and k.id <> (z->>'id')::uuid) then continue; end if;
    select k.email into v_alt from public.kunden_kontakte k where k.id = (z->>'id')::uuid;
    if not found then continue; end if;
    update public.kunden_kontakte k set email = v_mail, geaendert_am = now(),
      notiz = nullif(trim(both ' ·' from coalesce(k.notiz, '') || case when v_alt is not null and lower(v_alt) <> v_mail
                then ' · frühere E-Mail: ' || v_alt || ' (ersetzt ' || to_char(now(), 'DD.MM.YYYY') || ')' else '' end), '')
    where k.id = (z->>'id')::uuid;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke execute on function public.admin_kunden_email_aktualisieren(jsonb) from public, anon;
grant execute on function public.admin_kunden_email_aktualisieren(jsonb) to authenticated;
