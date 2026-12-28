-- OIKANIA: Nachtrag zum Kontaktdaten-Schutz (28.12.2026)
-- Die Angebote waren nach 20261228_kontaktdaten-schutz.sql ohne Login unsichtbar, weil ihre
-- bisherige Leseregel in profiles nachschaut. Diese zusätzliche Regel zeigt Angebote sichtbarer
-- Profile wieder an (über das Verzeichnis ohne Kontaktdaten). Kann mehrfach ausgeführt werden.
drop policy if exists "angebote sichtbarer profile lesen" on public.offers;
create policy "angebote sichtbarer profile lesen" on public.offers
  for select to public
  using (exists (select 1 from public.mitglieder_verzeichnis v where v.id = offers.user_id));
notify pgrst, 'reload schema';
