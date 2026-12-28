-- OIKANIA Korrektur Mitgliedsstufen (28.12.2026, 22 Uhr)
-- Problem: Abschnitt 7 der Stufen-SQL hat alle Konten vor dem 29.12. 0 Uhr auf Premium gesetzt.
-- Wurde das SQL nach einer neuen Registrierung erneut ausgeführt, war das neue Konto Premium statt Community.
-- Dieses SQL setzt Konten, die ab 28.12.2026 18 Uhr angelegt wurden und automatisch Premium ohne Ablauf
-- bekommen haben, zurück auf Community. Admins sind nicht betroffen (sie sind immer Premium).
-- Wer bewusst Premium bekommen soll, wird danach in der Verwaltung freigeschaltet.

delete from public.mitglied_stufen s
using auth.users u
where u.id = s.user_id
  and u.created_at >= timestamptz '2026-12-28 18:00:00+01'
  and s.stufe = 'premium'
  and s.premium_bis is null
  and not exists (select 1 from public.admin_rollen a where a.user_id = s.user_id);

-- Kontrolle: Konten ab 28.12. 18 Uhr und ihre Stufe (leer = Community)
select u.email, u.created_at, s.stufe
from auth.users u left join public.mitglied_stufen s on s.user_id = u.id
where u.created_at >= timestamptz '2026-12-28 18:00:00+01'
order by u.created_at;
