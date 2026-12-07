-- Explicit table access for the Supabase Data API.
-- Row rules (RLS) still decide WHICH rows; these grants only allow the roles to touch
-- the tables at all. Newer Supabase projects do not hand these out automatically, which
-- is why the public views worked (they had explicit grants) but the booths table did not.
-- Safe to run more than once.

-- Visitors: booth names/style and the three safe views only
grant select on public.booths to anon, authenticated;
grant select on public.public_members, public.public_forms, public.public_products
  to anon, authenticated;

-- Logged-in members and owner (row rules limit them to their own rows)
grant insert, update, delete on public.booths to authenticated;   -- owner only via row rules
grant select on public.owners to authenticated;
grant select, insert, update, delete on public.members to authenticated;
grant select, insert, update, delete on public.forms to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select on public.orders to authenticated;
grant update (status, picked_up, internal_note) on public.orders to authenticated;
grant select on public.payment_proofs to authenticated;
grant select, insert on public.order_events to authenticated;
grant select on public.email_log to authenticated;

-- Server code using the secret key
grant all on all tables in schema public to service_role;

-- Check (all three should say true):
select
  has_table_privilege('anon', 'public.booths', 'select')              as anon_reads_booths,
  has_table_privilege('authenticated', 'public.members', 'select')    as member_reads_members,
  has_table_privilege('service_role', 'public.forms', 'select')       as server_reads_forms;
