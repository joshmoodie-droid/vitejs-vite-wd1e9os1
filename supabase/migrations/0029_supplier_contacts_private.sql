-- Supplier contact details are private.
--
-- The suppliers table stays readable by everyone (the quote and booking pickers
-- run signed out), but until now that included contact_email (the supplier's
-- sign-in address), contact_phone and auth_user_id.
--
-- Row-level security can't hide columns, so this narrows the column grants:
-- browsers (signed in or not) may read only the columns listed below. Anyone can
-- sign up with an email link, so "signed in" is not a reason to see more.
--
--   * The admin (every supplier) and a supplier (their own row) get contact
--     details from supplier_contacts().
--   * A customer still sees their supplier's phone and email after accepting a
--     quote: get_request_by_token() is SECURITY DEFINER.
--   * The edge functions use the service role, which is unaffected.
--
-- A column added to suppliers later is NOT readable by browsers until it is
-- added to the grant below.
--
-- DEPLOY ORDER ON PRODUCTION: merge and deploy the website first, then run
-- this. The older website asks for every column and would show no suppliers.
--
-- Idempotent: safe to run more than once.

revoke select on public.suppliers from public, anon, authenticated;
grant select (id, company_name, service_area, created_at, takes_enquiries)
  on public.suppliers to anon, authenticated;

create or replace function public.supplier_contacts()
returns table (supplier_id uuid, contact_email text, contact_phone text)
language sql stable security definer set search_path = public
as $$
  select s.id, s.contact_email, s.contact_phone
    from public.suppliers s
   where public.is_admin() or s.id = public.my_supplier_id();
$$;

revoke all on function public.supplier_contacts() from public, anon;
grant execute on function public.supplier_contacts() to authenticated;
