-- Public holidays count as after hours. Builds on 0025-0027.
--
-- Statewide Queensland public holidays go in public.public_holidays. No
-- business-hours slot is offered, bookable or movable-to on those days, for any
-- supplier, so a customer can only ask for an after-hours callout (with the
-- supplier's after-hours fee). Christmas Eve is a holiday from 6 pm only.
--
-- Regional show holidays are not included (they differ by town): suppliers add
-- those as days off in the Hours tab.
--
-- Dates: https://www.qld.gov.au/recreation/travel/holidays/public
-- (2026-2029; add later years here, or with an insert, before they're needed).
--
-- Bookings that already hold or confirm a time on a holiday are left alone.
--
-- Idempotent: safe to run more than once.

create table if not exists public.public_holidays (
  day       date primary key,
  name      text not null,
  from_hour integer not null default 0 check (from_hour between 0 and 23)
);

alter table public.public_holidays enable row level security;
revoke all on public.public_holidays from anon, authenticated;
grant select on public.public_holidays to anon, authenticated;

drop policy if exists "public_holidays_select" on public.public_holidays;
create policy "public_holidays_select" on public.public_holidays for select using (true);

insert into public.public_holidays (day, name, from_hour) values
  ('2026-12-24', 'Christmas Eve', 18),
  ('2026-12-25', 'Christmas Day', 0),
  ('2026-12-26', 'Boxing Day', 0),
  ('2026-12-28', 'Boxing Day holiday', 0),
  ('2027-01-01', 'New Year''s Day', 0),
  ('2027-01-26', 'Australia Day', 0),
  ('2027-03-26', 'Good Friday', 0),
  ('2027-03-27', 'Easter Saturday', 0),
  ('2027-03-28', 'Easter Sunday', 0),
  ('2027-03-29', 'Easter Monday', 0),
  ('2027-04-26', 'Anzac Day holiday', 0),
  ('2027-05-03', 'Labour Day', 0),
  ('2027-10-04', 'King''s Birthday', 0),
  ('2027-12-24', 'Christmas Eve', 18),
  ('2027-12-25', 'Christmas Day', 0),
  ('2027-12-26', 'Boxing Day', 0),
  ('2027-12-27', 'Christmas Day holiday', 0),
  ('2027-12-28', 'Boxing Day holiday', 0),
  ('2028-01-01', 'New Year''s Day', 0),
  ('2028-01-03', 'New Year''s Day holiday', 0),
  ('2028-01-26', 'Australia Day', 0),
  ('2028-04-14', 'Good Friday', 0),
  ('2028-04-15', 'Easter Saturday', 0),
  ('2028-04-16', 'Easter Sunday', 0),
  ('2028-04-17', 'Easter Monday', 0),
  ('2028-04-25', 'Anzac Day', 0),
  ('2028-05-01', 'Labour Day', 0),
  ('2028-10-02', 'King''s Birthday', 0),
  ('2028-12-24', 'Christmas Eve', 18),
  ('2028-12-25', 'Christmas Day', 0),
  ('2028-12-26', 'Boxing Day', 0),
  ('2029-01-01', 'New Year''s Day', 0),
  ('2029-01-26', 'Australia Day', 0),
  ('2029-03-30', 'Good Friday', 0),
  ('2029-03-31', 'Easter Saturday', 0),
  ('2029-04-01', 'Easter Sunday', 0),
  ('2029-04-02', 'Easter Monday', 0),
  ('2029-04-25', 'Anzac Day', 0),
  ('2029-05-07', 'Labour Day', 0),
  ('2029-10-01', 'King''s Birthday', 0),
  ('2029-12-24', 'Christmas Eve', 18),
  ('2029-12-25', 'Christmas Day', 0),
  ('2029-12-26', 'Boxing Day', 0)
on conflict (day) do update set name = excluded.name, from_hour = excluded.from_hour;

-- Does anything up to p_end_hour on this day fall in a public holiday?
create or replace function public._is_public_holiday(p_day date, p_end_hour integer)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.public_holidays p where p.day = p_day and p_end_hour > p.from_hour);
$$;

revoke all on function public._is_public_holiday(date, integer) from public, anon, authenticated;

-- ---------- the four slot functions, each with the holiday test added ----------
-- (otherwise identical to 0026 / 0027; replacing a function keeps its grants)

create or replace function public._slot_ok(p_supplier uuid, p_start timestamptz)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  tz       text;
  hrs      jsonb;
  notice   integer;
  horizon  integer;
  local_ts timestamp;
  d        date;
  h        integer;
  day      jsonb;
begin
  select s.timezone, s.hours, s.min_notice_hours, s.max_days_ahead
    into tz, hrs, notice, horizon
    from public.supplier_schedule s where s.supplier_id = p_supplier;
  tz      := coalesce(tz, 'Australia/Brisbane');
  hrs     := coalesce(hrs, public.default_schedule_hours());
  notice  := coalesce(notice, 24);
  horizon := coalesce(horizon, 56);

  local_ts := p_start at time zone tz;
  if date_trunc('hour', local_ts) <> local_ts then return false; end if;
  d := local_ts::date;
  h := extract(hour from local_ts)::integer;

  day := hrs -> (extract(isodow from d)::integer - 1);
  if not (day ->> 'on')::boolean then return false; end if;
  if h < (day ->> 'start')::integer
     or h + 2 > (day ->> 'end')::integer
     or (h - (day ->> 'start')::integer) % 2 <> 0 then
    return false;
  end if;

  if exists (select 1 from public.supplier_days_off o where o.supplier_id = p_supplier and o.day = d) then
    return false;
  end if;
  if public._is_public_holiday(d, h + 2) then
    return false;
  end if;
  if p_start < now() + make_interval(hours => notice) then return false; end if;
  if d > (now() at time zone tz)::date + horizon then return false; end if;
  return true;
end;
$$;
create or replace function public._slot_in_hours(p_supplier uuid, p_start timestamptz)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  tz       text;
  hrs      jsonb;
  local_ts timestamp;
  d        date;
  h        integer;
  day      jsonb;
begin
  select s.timezone, s.hours into tz, hrs
    from public.supplier_schedule s where s.supplier_id = p_supplier;
  tz  := coalesce(tz, 'Australia/Brisbane');
  hrs := coalesce(hrs, public.default_schedule_hours());

  local_ts := p_start at time zone tz;
  if date_trunc('hour', local_ts) <> local_ts then return false; end if;
  d := local_ts::date;
  h := extract(hour from local_ts)::integer;

  day := hrs -> (extract(isodow from d)::integer - 1);
  if not (day ->> 'on')::boolean then return false; end if;
  if h < (day ->> 'start')::integer
     or h + 2 > (day ->> 'end')::integer
     or (h - (day ->> 'start')::integer) % 2 <> 0 then
    return false;
  end if;
  if exists (select 1 from public.supplier_days_off o where o.supplier_id = p_supplier and o.day = d) then
    return false;
  end if;
  if public._is_public_holiday(d, h + 2) then
    return false;
  end if;
  return true;
end;
$$;
create or replace function public.available_slots(p_supplier_id uuid, p_from date, p_to date)
returns table (slot_start timestamptz, slot_end timestamptz, free boolean)
language plpgsql security definer set search_path = public
as $$
declare
  tz       text;
  hrs      jsonb;
  notice   integer;
  horizon  integer;
  d        date;
  h        integer;
  day      jsonb;
  ss       timestamptz;
  today    date;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'ask for at most 62 days at a time';
  end if;

  -- release holds nobody confirmed in time
  update public.appointments set state = 'released'
   where state = 'held' and held_until is not null and held_until < now();

  select s.timezone, s.hours, s.min_notice_hours, s.max_days_ahead
    into tz, hrs, notice, horizon
    from public.supplier_schedule s where s.supplier_id = p_supplier_id;
  tz      := coalesce(tz, 'Australia/Brisbane');
  hrs     := coalesce(hrs, public.default_schedule_hours());
  notice  := coalesce(notice, 24);
  horizon := coalesce(horizon, 56);
  today   := (now() at time zone tz)::date;

  for d in select g::date from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as g loop
    day := hrs -> (extract(isodow from d)::integer - 1);
    continue when not (day ->> 'on')::boolean;
    continue when d > today + horizon;
    continue when exists (select 1 from public.supplier_days_off o where o.supplier_id = p_supplier_id and o.day = d);
    h := (day ->> 'start')::integer;
    while h + 2 <= (day ->> 'end')::integer loop
      ss := (d + make_interval(hours => h)) at time zone tz;
      if ss >= now() + make_interval(hours => notice) and not public._is_public_holiday(d, h + 2) then
        slot_start := ss;
        slot_end   := ss + interval '2 hours';
        free := not exists (
          select 1 from public.appointments a
           where a.supplier_id = p_supplier_id
             and a.state in ('held', 'confirmed')
             and tstzrange(a.starts_at, a.ends_at) && tstzrange(ss, ss + interval '2 hours'));
        return next;
      end if;
      h := h + 2;
    end loop;
  end loop;
end;
$$;
create or replace function public.supplier_slots(p_supplier_id uuid, p_from date, p_to date)
returns table (slot_start timestamptz, slot_end timestamptz, free boolean)
language plpgsql security definer set search_path = public
as $$
declare
  tz  text;
  hrs jsonb;
  d   date;
  h   integer;
  day jsonb;
  ss  timestamptz;
begin
  if not public._may_manage_supplier(p_supplier_id) then
    raise exception 'not allowed';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'ask for at most 62 days at a time';
  end if;

  update public.appointments set state = 'released'
   where state = 'held' and held_until is not null and held_until < now();

  select s.timezone, s.hours into tz, hrs
    from public.supplier_schedule s where s.supplier_id = p_supplier_id;
  tz  := coalesce(tz, 'Australia/Brisbane');
  hrs := coalesce(hrs, public.default_schedule_hours());

  for d in select g::date from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as g loop
    day := hrs -> (extract(isodow from d)::integer - 1);
    continue when not (day ->> 'on')::boolean;
    continue when exists (select 1 from public.supplier_days_off o where o.supplier_id = p_supplier_id and o.day = d);
    h := (day ->> 'start')::integer;
    while h + 2 <= (day ->> 'end')::integer loop
      ss := (d + make_interval(hours => h)) at time zone tz;
      if ss > now() and not public._is_public_holiday(d, h + 2) then
        slot_start := ss;
        slot_end   := ss + interval '2 hours';
        free := not exists (
          select 1 from public.appointments a
           where a.supplier_id = p_supplier_id
             and a.state in ('held', 'confirmed')
             and tstzrange(a.starts_at, a.ends_at) && tstzrange(ss, ss + interval '2 hours'));
        return next;
      end if;
      h := h + 2;
    end loop;
  end loop;
end;
$$;