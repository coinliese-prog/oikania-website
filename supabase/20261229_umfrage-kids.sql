-- OIKANIA KIDS & CARE Umfrage „1000 Stimmen. 1000 Möglichkeiten.“ (umfrage.html), Stand 29.12.2026
-- Antworten werden dem Mitglied zugeordnet, dessen Link (umfrage.html?ref=<Konto-ID>) benutzt wurde.
-- Speichern nur über die Funktion umfrage_absenden (auch ohne Login), lesen nur Admins (Verwaltung).
-- Setzt public.ist_admin() voraus. Ändert keine bestehenden Daten.

create table if not exists public.umfrage_antworten (
  id              uuid primary key default gen_random_uuid(),
  umfrage         text not null default 'kids-1000',
  perspektive     text not null check (char_length(perspektive) <= 80),
  herausforderung text not null check (char_length(herausforderung) between 1 and 2000),
  unterstuetzung  text check (char_length(unterstuetzung) <= 2000),
  ressourcen      text[] not null default '{}',
  herzenswunsch   text check (char_length(herzenswunsch) <= 2000),
  interesse       boolean not null default false,
  werber          uuid references public.profiles(id) on delete set null,
  erstellt_am     timestamptz not null default now()
);
create index if not exists umfrage_antworten_werber on public.umfrage_antworten (werber);
alter table public.umfrage_antworten enable row level security;
revoke all on public.umfrage_antworten from anon, authenticated;   -- nur über die Funktionen unten

-- Antwort abschicken (Besucher ohne Login). Liefert die ID der Antwort.
create or replace function public.umfrage_absenden(
  p_perspektive text, p_herausforderung text, p_unterstuetzung text, p_ressourcen text[],
  p_herzenswunsch text, p_interesse boolean, p_ref uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_werber uuid;
  erlaubt_p text[] := array['Kinder und Jugendliche','Eltern und Familien','Großeltern und Senioren','Fachkräfte und soziale Initiativen','Interessierte und Unterstützer'];
  erlaubt_r text[] := array['Zeit','Offenes Ohr','Wissen und Erfahrungen','Kontakte und Netzwerk','Sachspenden','Interesse am Unterstützer-Abo ab 1 Euro','Projekte und Angebote','Benötige selbst Unterstützung'];
begin
  if p_perspektive is null or not (p_perspektive = any(erlaubt_p)) then raise exception 'Bitte eine Perspektive wählen'; end if;
  if coalesce(btrim(p_herausforderung), '') = '' then raise exception 'Bitte Frage 1 beantworten'; end if;
  if char_length(p_herausforderung) > 2000 or char_length(coalesce(p_unterstuetzung, '')) > 2000 or char_length(coalesce(p_herzenswunsch, '')) > 2000 then
    raise exception 'Antwort zu lang';
  end if;
  -- Bremse gegen Massen-Einträge: höchstens 300 Antworten pro Stunde insgesamt
  if (select count(*) from public.umfrage_antworten where erstellt_am > now() - interval '1 hour') >= 300 then
    raise exception 'Gerade sind sehr viele Antworten eingegangen. Bitte später erneut versuchen.';
  end if;
  select id into v_werber from public.profiles where id = p_ref;   -- unbekannte Konto-ID: keine Zuordnung
  insert into public.umfrage_antworten (perspektive, herausforderung, unterstuetzung, ressourcen, herzenswunsch, interesse, werber)
  values (p_perspektive, btrim(p_herausforderung), nullif(btrim(coalesce(p_unterstuetzung, '')), ''),
          coalesce((select array_agg(distinct r) from unnest(coalesce(p_ressourcen, '{}')) r where r = any(erlaubt_r)), '{}'),
          nullif(btrim(coalesce(p_herzenswunsch, '')), ''), coalesce(p_interesse, false), v_werber)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.umfrage_absenden(text, text, text, text[], text, boolean, uuid) from public;
grant execute on function public.umfrage_absenden(text, text, text, text[], text, boolean, uuid) to anon, authenticated;

-- Name des einladenden Mitglieds („Eingeladen von …“), nur öffentliche, nicht ausgeblendete Profile
create or replace function public.umfrage_einlader(p_ref uuid)
returns table (anzeigename text, foto text)
language sql stable security definer set search_path = public as $$
  select full_name::text, avatar_url::text from public.mitglieder_verzeichnis where id = p_ref;
$$;
grant execute on function public.umfrage_einlader(uuid) to anon, authenticated;

-- Mitglied: wie viele Stimmen kamen über meinen Link? (nur Zahlen, keine Antworten)
create or replace function public.meine_umfrage_stimmen()
returns table (stimmen bigint, interessiert bigint)
language sql stable security definer set search_path = public as $$
  select count(*), count(*) filter (where interesse) from public.umfrage_antworten where werber = auth.uid();
$$;
revoke all on function public.meine_umfrage_stimmen() from public, anon;
grant execute on function public.meine_umfrage_stimmen() to authenticated;

-- Verwaltung: alle Antworten mit Namen des Empfehlers
create or replace function public.admin_umfrage_antworten()
returns table (id uuid, erstellt_am timestamptz, perspektive text, herausforderung text, unterstuetzung text,
               ressourcen text[], herzenswunsch text, interesse boolean, werber uuid, werber_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  return query
    select a.id, a.erstellt_am, a.perspektive, a.herausforderung, a.unterstuetzung, a.ressourcen, a.herzenswunsch,
           a.interesse, a.werber, p.full_name::text
    from public.umfrage_antworten a left join public.profiles p on p.id = a.werber
    order by a.erstellt_am desc;
end $$;
revoke all on function public.admin_umfrage_antworten() from public, anon;
grant execute on function public.admin_umfrage_antworten() to authenticated;

-- Verwaltung: einzelne Antwort löschen (z. B. Spam)
create or replace function public.admin_umfrage_loeschen(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.ist_admin() then raise exception 'Kein Zugriff'; end if;
  delete from public.umfrage_antworten where id = p_id;
end $$;
revoke all on function public.admin_umfrage_loeschen(uuid) from public, anon;
grant execute on function public.admin_umfrage_loeschen(uuid) to authenticated;
