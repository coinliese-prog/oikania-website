-- OIKANIA Startseite (29.12.2026): Empfehlungslinks des Empfehlers für die Ökosystem-Kacheln
-- (VOLTAG bei „Stromtarife & Speicher“, Novaro bei „Geldkreislauf & Cashback“).
-- Öffentlich nur Name, die Reflinks aus „Meine Einkommensströme“ und die Adresse (slug) der aktiven
-- Landingpage je Programm. Die freigegebenen Kontaktwege liefert dann landingpage_oeffentlich().
-- Nur sichtbare, nicht ausgeblendete Profile. Ändert keine bestehenden Daten.
drop function if exists public.empfehler_reflinks(uuid);
create function public.empfehler_reflinks(p_ref uuid)
returns table (anzeigename text, programm text, reflink text, slug text)
language sql stable security definer set search_path = public as $$
  select p.full_name::text, r.programm, r.reflink,
         (select l.slug::text from public.partner_landingpages l
           where l.user_id = r.user_id and l.programm = r.programm and l.aktiv limit 1)
  from public.partner_reflinks r
  join public.profiles p on p.id = r.user_id
  where r.user_id = p_ref and r.programm in ('voltag', 'novaro', 'struktura', 'lebensfreude')
    and r.reflink ~* '^https://'
    and p.is_public = true and coalesce(p.admin_gesperrt, false) = false
$$;
revoke execute on function public.empfehler_reflinks(uuid) from public;
grant execute on function public.empfehler_reflinks(uuid) to anon, authenticated;
