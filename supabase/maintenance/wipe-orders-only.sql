-- wipe-orders-only.sql
-- Removes every order (and its proofs, events and email log). Keeps accounts, members,
-- forms and products. Use it right before launch to remove test orders.
-- Then empty the storage bucket payment-proofs by hand (dashboard).

begin;

truncate table
  public.email_log,
  public.order_events,
  public.payment_proofs,
  public.orders
restart identity cascade;

commit;
