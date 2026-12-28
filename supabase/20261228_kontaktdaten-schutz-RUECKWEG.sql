-- RÜCKWEG zu 20261228_kontaktdaten-schutz.sql
-- Stellt den Zustand vor der Korrektur wieder her (Kontaktdaten dann wieder ohne Login abrufbar!).
-- Die Website funktioniert in beiden Zuständen.
drop policy if exists "angebote sichtbarer profile lesen" on public.offers;
drop policy if exists "profile nur eigenes lesen" on public.profiles;
drop function if exists public.mitglieder_kontakte();
drop view if exists public.mitglieder_verzeichnis;
notify pgrst, 'reload schema';
