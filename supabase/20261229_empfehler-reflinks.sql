-- OIKANIA Startseite (29.12.2026): Empfehlungslinks des Empfehlers für die Ökosystem-Kacheln
-- (VOLTAG bei „Stromtarife & Speicher“, Novaro bei „Geldkreislauf & Cashback“).
-- Öffentlich nur Name und die Reflinks, die das Mitglied unter „Meine Einkommensströme“ gespeichert hat,
-- und nur bei sichtbaren, nicht ausgeblendeten Profilen. Ändert keine bestehenden Daten.
create or replace function public.empfehler_reflinks(p_ref uuid)
returns table (anzeigename text, programm text, reflink text)
language sql stable security definer set search_path = public as $$
  select p.full_name::text, r.programm, r.reflink
  from public.partner_reflinks r
  join public.profiles p on p.id = r.user_id
  where r.user_id = p_ref and r.programm in ('voltag', 'novaro', 'struktura')
    and r.reflink ~* '^https://'
    and p.is_public = true and coalesce(p.admin_gesperrt, false) = false
$$;
revoke execute on function public.empfehler_reflinks(uuid) from public;
grant execute on function public.empfehler_reflinks(uuid) to anon, authenticated;
