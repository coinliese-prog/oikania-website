-- OIKANIA: automatische Premium-Freischaltung über Stripe (29.12.2026)
-- Gehört zur Edge Function „stripe-zahlung“. Einmal im Supabase SQL Editor ausführen.
-- Ändert keine bestehenden Daten. Schreiben darf nur die Funktion (Service-Rolle).

-- 1) Abo je Konto
create table if not exists public.stripe_abos (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  customer_id     text,
  subscription_id text unique,
  status          text,
  laeuft_bis      date,
  kuendigung_zum  date,
  aktualisiert_am timestamptz not null default now()
);
alter table public.stripe_abos enable row level security;
drop policy if exists "abo eigenes lesen" on public.stripe_abos;
create policy "abo eigenes lesen" on public.stripe_abos for select to authenticated
  using (user_id = auth.uid() or public.ist_admin());
revoke insert, update, delete on public.stripe_abos from anon, authenticated;
revoke all on public.stripe_abos from anon;

-- 2) Protokoll aller Stripe-Meldungen (verhindert doppelte Verarbeitung)
create table if not exists public.stripe_ereignisse (
  id          text primary key,
  typ         text not null,
  user_id     uuid,
  email       text,
  info        jsonb,
  erstellt_am timestamptz not null default now()
);
alter table public.stripe_ereignisse enable row level security;
drop policy if exists "ereignisse admin lesen" on public.stripe_ereignisse;
create policy "ereignisse admin lesen" on public.stripe_ereignisse for select to authenticated
  using (public.ist_admin());
revoke insert, update, delete on public.stripe_ereignisse from anon, authenticated;
revoke all on public.stripe_ereignisse from anon;

-- 3) Konto über die E-Mail finden (nur für die Funktion, falls die Konto-ID fehlt)
create or replace function public.stripe_konto_per_email(p_email text) returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) order by created_at limit 1
$$;
revoke all on function public.stripe_konto_per_email(text) from public, anon, authenticated;
grant execute on function public.stripe_konto_per_email(text) to service_role;
