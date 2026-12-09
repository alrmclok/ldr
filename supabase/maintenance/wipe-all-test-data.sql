-- wipe-all-test-data.sql
-- DELETES EVERYTHING: orders, proofs, events, email log, products, forms, members, owners
-- and ALL login accounts (auth.users). Keeps: the booth row (name, slug, style_code),
-- all tables, policies, functions and the storage buckets themselves.
-- Run in the Supabase SQL editor. Run check-data.sql before and after.
--
-- TRUNCATE does not fire the members_guard / forms_guard triggers, so nothing blocks it.
-- Storage files are NOT deleted here (Supabase blocks deleting storage.objects with SQL).
-- Empty these buckets by hand: Storage -> bucket -> select all -> Delete (or "Empty bucket"):
--   product-photos, qris-images, payment-proofs, member-backgrounds, member-avatars

begin;

truncate table
  public.email_log,
  public.order_events,
  public.payment_proofs,
  public.orders,
  public.products,
  public.forms,
  public.members,
  public.owners
restart identity cascade;

delete from auth.users;

commit;
