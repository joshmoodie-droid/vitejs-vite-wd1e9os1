-- "Is this database up to date?" — paste into the Supabase SQL editor and Run.
-- Every row should say true. A false row names the migration to (re-)run.
-- Read-only: changes nothing. Add a row here with every new migration.

select item, ok from (values
  ('0012 maintenance register (machines table)',      to_regclass('public.machines') is not null),
  ('0013 requests.machine_id',                         exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'requests' and column_name = 'machine_id')),
  ('0013 completed job -> register trigger',          exists (select 1 from pg_trigger where tgname = 'quotes_completed_to_register')),
  ('0014 private photos bucket',                       exists (select 1 from storage.buckets where id = 'photos' and not public)),
  ('0015 hose_checks table',                           to_regclass('public.hose_checks') is not null),
  ('0016 audits table',                                to_regclass('public.audits') is not null),
  ('0016 book_audit function',                         exists (select 1 from pg_proc where proname = 'book_audit')),
  ('0017 admins can add audit hoses',                  exists (select 1 from pg_policies where tablename = 'audit_items' and cmd = 'INSERT' and with_check like '%is_admin%')),
  ('0018 audits.report_sent_at',                       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'audits' and column_name = 'report_sent_at')),
  ('0018 completed audit -> register trigger',        exists (select 1 from pg_trigger where tgname = 'audits_completed_to_register')),
  ('0019 requests.audit_id',                           exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'requests' and column_name = 'audit_id')),
  ('0019 create_quote_from_audit function',            exists (select 1 from pg_proc where proname = 'create_quote_from_audit')),
  ('0019 multi-machine job -> register',               exists (select 1 from pg_proc where proname = 'log_completed_job_to_register' and prosrc like '%v_logged%')),
  ('0019 quote link shows what is quoted',             exists (select 1 from pg_proc where proname = 'get_request_by_token' and prosrc like '%from_audit%')),
  ('0020 job log shows full price',                    exists (select 1 from pg_proc where proname = 'log_completed_job_to_register' and prosrc like '%v_extra%')),
  ('0021 commissions table',                           to_regclass('public.commissions') is not null),
  ('0021 supplier commission rates',                   to_regclass('public.supplier_commission') is not null),
  ('0021 accepted job -> commission trigger',          exists (select 1 from pg_trigger where tgname = 'quotes_sync_commission')),
  ('0022 request_field_service_by_token function',     exists (select 1 from pg_proc where proname = 'request_field_service_by_token')),
  ('0022 confirm_field_service_by_token function',     exists (select 1 from pg_proc where proname = 'confirm_field_service_by_token')),
  ('0023 suppliers.takes_enquiries',                   exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'suppliers' and column_name = 'takes_enquiries')),
  ('0023 inquiries table',                             to_regclass('public.inquiries') is not null),
  ('0023 inquiry_messages table',                      to_regclass('public.inquiry_messages') is not null),
  ('0023 create_inquiry function',                     exists (select 1 from pg_proc where proname = 'create_inquiry')),
  ('0023 post_inquiry_message function',               exists (select 1 from pg_proc where proname = 'post_inquiry_message')),
  ('0023 enquiry photos viewable by participants',     exists (select 1 from pg_proc where proname = 'can_view_photo' and prosrc like '%inquiry_messages%')),
  ('0023 a supplier takes enquiries',                  exists (select 1 from public.suppliers where takes_enquiries)),
  ('0024 create_request fills NOT NULL defaults',      exists (select 1 from pg_proc where proname = 'create_request' and prosrc like '%rec.fulfillment%')),
  ('0025 supplier_pricing.after_hours_fee',            exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'supplier_pricing' and column_name = 'after_hours_fee')),
  ('0025 supplier_schedule table',                     to_regclass('public.supplier_schedule') is not null),
  ('0025 supplier_days_off table',                     to_regclass('public.supplier_days_off') is not null),
  ('0025 save_supplier_schedule function',             exists (select 1 from pg_proc where proname = 'save_supplier_schedule')),
  ('0026 appointments table',                          to_regclass('public.appointments') is not null),
  ('0026 appointments cannot overlap',                 exists (select 1 from pg_constraint where conname = 'appointments_no_overlap')),
  ('0026 available_slots function',                    exists (select 1 from pg_proc where proname = 'available_slots')),
  ('0026 create_booking function',                     exists (select 1 from pg_proc where proname = 'create_booking')),
  ('0026 requests.scheduled_start',                    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'requests' and column_name = 'scheduled_start')),
  ('0026 quotes.after_hours_charge',                   exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotes' and column_name = 'after_hours_charge')),
  ('0026 quote -> appointment trigger',                exists (select 1 from pg_trigger where tgname = 'quotes_sync_appointment')),
  ('0027 suppliers can read their appointments',       exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'appointments' and policyname = 'appointments_select')),
  ('0027 supplier_slots function',                     exists (select 1 from pg_proc where proname = 'supplier_slots')),
  ('0027 block_time function',                         exists (select 1 from pg_proc where proname = 'block_time')),
  ('0027 move_booking function',                       exists (select 1 from pg_proc where proname = 'move_booking')),
  ('0027 arrange_time function',                       exists (select 1 from pg_proc where proname = 'arrange_time')),
  ('0028 public_holidays table',                       to_regclass('public.public_holidays') is not null),
  ('0028 customer slots skip public holidays',         exists (select 1 from pg_proc where proname = 'available_slots' and prosrc like '%_is_public_holiday%')),
  ('0028 booking refuses public holidays',             exists (select 1 from pg_proc where proname = '_slot_ok' and prosrc like '%_is_public_holiday%')),
  ('0028 supplier calendar skips public holidays',     exists (select 1 from pg_proc where proname = 'supplier_slots' and prosrc like '%_is_public_holiday%')
                                                       and exists (select 1 from pg_proc where proname = '_slot_in_hours' and prosrc like '%_is_public_holiday%')),
  ('0029 public cannot read supplier contacts',        not has_column_privilege('anon', 'public.suppliers', 'contact_email', 'select')
                                                       and not has_column_privilege('anon', 'public.suppliers', 'contact_phone', 'select')
                                                       and not has_column_privilege('anon', 'public.suppliers', 'auth_user_id', 'select')),
  ('0029 signed-in users cannot read them either',     not has_column_privilege('authenticated', 'public.suppliers', 'contact_email', 'select')
                                                       and not has_column_privilege('authenticated', 'public.suppliers', 'auth_user_id', 'select')),
  ('0029 public can still list suppliers',             has_column_privilege('anon', 'public.suppliers', 'company_name', 'select')),
  ('0029 supplier_contacts function',                  exists (select 1 from pg_proc where proname = 'supplier_contacts')),
  ('0030 last_bookable_date function',                 exists (select 1 from pg_proc where proname = 'last_bookable_date'))
) as checks(item, ok)
order by item;
