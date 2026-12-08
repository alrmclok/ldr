-- Step 7f: pickup_day 0 = "either day (undecided)", and PayPal is retired.

-- 1) allow 0 in orders.pickup_day (drop whatever check mentions pickup_day, then add the new one)
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%pickup_day%'
  loop
    execute format('alter table public.orders drop constraint %I', c);
  end loop;
end $$;
alter table public.orders
  add constraint orders_pickup_day_check check (pickup_day in (0, 1, 2));

-- 2) remove PayPal from any form that still has it on.
-- (The enum value and the paypal_link column stay: harmless, removing them is not worth the risk.)
-- If this fails because a form would be left without a payment mode, close that form first.
update public.forms
set payment_modes = array_remove(payment_modes, 'paypal'::public.payment_mode)
where 'paypal'::public.payment_mode = any(payment_modes);
