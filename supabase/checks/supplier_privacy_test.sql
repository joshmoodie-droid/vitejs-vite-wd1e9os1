-- Supplier privacy test (migration 0029). Paste into the Supabase SQL editor and
-- Run. It acts as a temporary admin, as a supplier, as an ordinary signed-in
-- stranger and as a visitor who isn't signed in, then ENDS WITH A DELIBERATE
-- ERROR so that everything it did is rolled back: nothing is kept. Read the
-- report in the error message:
--     ERROR: SUPPLIER PRIVACY REPORT ... ok   ... / FAIL ...
-- Every line should start with "ok". Safe on staging or production. It never
-- prints an email address or phone number.

do $$
declare
  rep      text := '';
  me       uuid := gen_random_uuid();
  nobody   uuid := gen_random_uuid();
  total    integer;
  n        integer;
  sup      uuid;
  sup_user uuid;
  new_id   uuid;
begin
  insert into public.app_admin_emails (email) values ('privacy-test@example.com') on conflict do nothing;
  select count(*) into total from public.suppliers;
  select id, auth_user_id into sup, sup_user from public.suppliers where auth_user_id is not null order by created_at limit 1;

  -- ---------- admin ----------
  perform set_config('request.jwt.claims',
    json_build_object('sub', me, 'email', 'privacy-test@example.com', 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.supplier_contacts();
  rep := rep || E'\n' || case when n = total and n > 0 then 'ok   ' else 'FAIL ' end || 'an admin gets every supplier''s contacts (' || n || ' of ' || total || ')';

  begin
    insert into public.suppliers (company_name, contact_email, contact_phone)
    values ('PRIVACY TEST', 'privacy-test-supplier@example.com', '0000')
    returning id into new_id;
    rep := rep || E'\n' || case when new_id is not null then 'ok   ' else 'FAIL ' end || 'an admin can add a supplier';
  exception when others then
    rep := rep || E'\nFAIL an admin could not add a supplier: ' || sqlerrm;
  end;
  begin
    update public.suppliers set contact_phone = '1111', contact_email = 'privacy-test-2@example.com' where id = new_id;
    get diagnostics n = row_count;
    select count(*) into total from public.supplier_contacts() c where c.supplier_id = new_id and c.contact_phone = '1111';
    rep := rep || E'\n' || case when n = 1 and total = 1 then 'ok   ' else 'FAIL ' end || 'an admin can change contact details and read them back';
  exception when others then
    rep := rep || E'\nFAIL an admin could not change contact details: ' || sqlerrm;
  end;
  begin
    delete from public.suppliers where id = new_id;
    get diagnostics n = row_count;
    rep := rep || E'\n' || case when n = 1 then 'ok   ' else 'FAIL ' end || 'an admin can remove a supplier';
  exception when others then
    rep := rep || E'\nFAIL an admin could not remove a supplier: ' || sqlerrm;
  end;

  -- ---------- a supplier ----------
  if sup_user is null then
    rep := rep || E'\nok   (no supplier has signed in here yet, so the supplier checks were skipped)';
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', sup_user, 'email', 'supplier@example.com', 'role', 'authenticated')::text, true);
    select count(*) into n from public.supplier_contacts();
    select count(*) into total from public.supplier_contacts() c where c.supplier_id = sup;
    rep := rep || E'\n' || case when n = 1 and total = 1 then 'ok   ' else 'FAIL ' end || 'a supplier gets only their own contacts (' || n || ' row)';
    rep := rep || E'\n' || case when public.claim_supplier() = sup then 'ok   ' else 'FAIL ' end || 'supplier sign-in still finds their account';
  end if;

  -- ---------- a signed-in stranger ----------
  perform set_config('request.jwt.claims',
    json_build_object('sub', nobody, 'email', 'stranger@example.com', 'role', 'authenticated')::text, true);
  select count(*) into n from public.supplier_contacts();
  rep := rep || E'\n' || case when n = 0 then 'ok   ' else 'FAIL ' end || 'a stranger gets no contacts (' || n || ' rows)';
  select count(*) into n from (select id, company_name, service_area from public.suppliers) s;
  rep := rep || E'\n' || case when n > 0 then 'ok   ' else 'FAIL ' end || 'a stranger can still list suppliers (' || n || ')';
  begin
    perform contact_email from public.suppliers limit 1;
    rep := rep || E'\nFAIL a stranger could read supplier email addresses';
  exception when insufficient_privilege then
    rep := rep || E'\nok   a stranger cannot read supplier email addresses';
  end;

  -- ---------- not signed in ----------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
  select count(*) into n from (select id, company_name from public.suppliers) s;
  rep := rep || E'\n' || case when n > 0 then 'ok   ' else 'FAIL ' end || 'a visitor can still list suppliers (' || n || ')';
  begin
    perform contact_phone from public.suppliers limit 1;
    rep := rep || E'\nFAIL a visitor could read supplier phone numbers';
  exception when insufficient_privilege then
    rep := rep || E'\nok   a visitor cannot read supplier phone numbers';
  end;
  begin
    perform public.supplier_contacts();
    rep := rep || E'\nFAIL a visitor could call supplier_contacts';
  exception when insufficient_privilege then
    rep := rep || E'\nok   a visitor cannot call supplier_contacts';
  end;

  execute 'reset role';

  -- Roll everything back: this error is the way the report is shown.
  raise exception E'SUPPLIER PRIVACY REPORT (nothing was saved):%', rep;
end $$;
