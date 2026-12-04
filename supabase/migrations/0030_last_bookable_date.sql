-- The booking calendar needs to know how far ahead a supplier takes bookings.
--
-- supplier_schedule stays private (0025); this answers one thing, to anyone: the
-- last date a customer can book with a supplier, i.e. today (supplier's time
-- zone) plus their "Customers can book up to" setting, 56 days if they've never
-- saved one. The same rule _slot_ok / available_slots apply.
--
-- The website works before this is run; it just can't grey the later dates out.
--
-- Idempotent: safe to run more than once.

create or replace function public.last_bookable_date(p_supplier_id uuid)
returns date
language sql stable security definer set search_path = public
as $$
  select (now() at time zone coalesce(s.timezone, 'Australia/Brisbane'))::date
         + coalesce(s.max_days_ahead, 56)
    from (select 1) as one
    left join public.supplier_schedule s on s.supplier_id = p_supplier_id;
$$;

revoke all on function public.last_bookable_date(uuid) from public;
grant execute on function public.last_bookable_date(uuid) to anon, authenticated;
