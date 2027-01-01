-- NIA-Text-Chat (1.1.2027): Fragen-Statistik für „meistgefragte Themen“ + Begrenzung je Besucher.
-- Nur die Funktion nia-chat (Service-Rolle) liest und schreibt. Keine Namen, keine Konten; IP nur als Tages-Hash.
create table if not exists public.nia_fragen (
  id bigserial primary key,
  erstellt timestamptz not null default now(),
  thema text,
  frage text,
  ip_hash text,
  quelle text
);
create index if not exists nia_fragen_erstellt on public.nia_fragen (erstellt);
create index if not exists nia_fragen_ip on public.nia_fragen (ip_hash, erstellt);
alter table public.nia_fragen enable row level security;
revoke all on public.nia_fragen from anon, authenticated;

-- Admins dürfen die Fragen lesen (z. B. um NIA zu verbessern)
drop policy if exists "nia_fragen admin lesen" on public.nia_fragen;
create policy "nia_fragen admin lesen" on public.nia_fragen for select to authenticated
  using (exists (select 1 from public.admin_rollen a where a.user_id = auth.uid()));
grant select on public.nia_fragen to authenticated;

-- Alte Einträge nach 90 Tagen löschen (läuft bei jedem Einfügen, billig dank Index)
create or replace function public.nia_fragen_aufraeumen() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.nia_fragen where erstellt < now() - interval '90 days';
  return null;
end $$;
drop trigger if exists nia_fragen_aufraeumen on public.nia_fragen;
create trigger nia_fragen_aufraeumen after insert on public.nia_fragen for each statement execute function public.nia_fragen_aufraeumen();
