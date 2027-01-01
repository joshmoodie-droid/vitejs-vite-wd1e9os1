-- Hide a supplier from customers without removing it (used for the demo
-- supplier). A hidden supplier keeps its sign-in, pricing and past jobs; it just
-- isn't offered on the quote, booking or hose audit forms.
--
-- The admin switches it in Admin > Suppliers (only the admin can update
-- suppliers, see 0006). The website works before this is run: nothing is hidden.
--
-- Idempotent: safe to run more than once.

alter table public.suppliers
  add column if not exists hidden_from_customers boolean not null default false;

-- 0029 grants browsers individual columns, so a new one has to be added.
grant select (hidden_from_customers) on public.suppliers to anon, authenticated;
