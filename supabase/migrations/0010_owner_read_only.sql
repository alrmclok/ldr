-- 0010_owner_read_only.sql
-- Owner = view only. Only a member can change their own data.
-- Replaces 0006_member_create_form.sql (a member can create their own form).
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- After this, no logged-in user can add or delete members or booths.
-- Create member and owner rows from the SQL editor (it bypasses row rules).

begin;

-- ---------------------------------------------------------------- helpers

-- "This login is the member row m." Used for creating the own form.
create or replace function public.owns_member(m uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.members where id = m and user_id = (select auth.uid())
  )
$$;

-- Strict: only the member who owns the form (no owner bypass). Used for every WRITE.
create or replace function public.owns_form(f uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.forms fo
    join public.members m on m.id = fo.member_id
    where fo.id = f and m.user_id = (select auth.uid())
  )
$$;

-- Read: the form's member, or an owner.
create or replace function public.can_see_form(f uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_owner() or public.owns_form(f)
$$;

-- owns_order stays as it is: it calls owns_form, so it is now strict too.
create or replace function public.can_see_order(o uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_owner() or public.owns_order(o)
$$;

-- owns_form_path stays as it is: it calls owns_form, so it is now strict too.
create or replace function public.can_see_form_path(path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when (storage.foldername(path))[1] ~ '^[0-9a-f-]{36}$'
      then public.can_see_form(((storage.foldername(path))[1])::uuid)
    else false
  end
$$;

-- Strict: only the member's own login (no owner bypass).
create or replace function public.owns_member_path(p text)
returns boolean
language sql stable security definer set search_path = 'public'
as $$
  select exists (
    select 1 from public.members m
    where m.id::text = (storage.foldername(p))[1]
      and m.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------- booths
-- Read stays public. Nobody logs in to change the booth.
drop policy if exists booths_write on public.booths;

-- ---------------------------------------------------------------- members
-- members_read stays: owner or the member's own login.
drop policy if exists members_insert on public.members;
drop policy if exists members_delete on public.members;
drop policy if exists members_update on public.members;
create policy members_update on public.members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- forms
drop policy if exists forms_read on public.forms;
drop policy if exists forms_insert on public.forms;
drop policy if exists forms_update on public.forms;
drop policy if exists forms_delete on public.forms;
create policy forms_read on public.forms
  for select to authenticated using (public.can_see_form(id));
create policy forms_insert on public.forms
  for insert to authenticated with check (public.owns_member(member_id));
create policy forms_update on public.forms
  for update to authenticated
  using (public.owns_form(id)) with check (public.owns_form(id));

-- ---------------------------------------------------------------- products
drop policy if exists products_all on public.products;
drop policy if exists products_read on public.products;
drop policy if exists products_insert on public.products;
drop policy if exists products_update on public.products;
drop policy if exists products_delete on public.products;
create policy products_read on public.products
  for select to authenticated using (public.can_see_form(form_id));
create policy products_insert on public.products
  for insert to authenticated with check (public.owns_form(form_id));
create policy products_update on public.products
  for update to authenticated
  using (public.owns_form(form_id)) with check (public.owns_form(form_id));
create policy products_delete on public.products
  for delete to authenticated using (public.owns_form(form_id));

-- ---------------------------------------------------------------- orders and friends
drop policy if exists orders_read on public.orders;
drop policy if exists orders_update on public.orders;
create policy orders_read on public.orders
  for select to authenticated using (public.can_see_form(form_id));
create policy orders_update on public.orders
  for update to authenticated
  using (public.owns_form(form_id)) with check (public.owns_form(form_id));

-- events_insert stays (it uses owns_order, now strict).
drop policy if exists events_read on public.order_events;
create policy events_read on public.order_events
  for select to authenticated using (public.can_see_order(order_id));

drop policy if exists email_log_read on public.email_log;
create policy email_log_read on public.email_log
  for select to authenticated
  using (order_id is not null and public.can_see_order(order_id));

drop policy if exists proofs_read on public.payment_proofs;
create policy proofs_read on public.payment_proofs
  for select to authenticated using (public.can_see_order(order_id));

-- ---------------------------------------------------------------- storage
-- photos_write, qris_write and the avatar/background policies stay:
-- they use owns_form_path / owns_member_path, which are now strict.
-- The owner may still look at payment proofs.
drop policy if exists proofs_storage_read on storage.objects;
create policy proofs_storage_read on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and public.can_see_form_path(name));

commit;
