-- LDR pre-order form, step 1: foundation
-- Paste into Supabase > SQL Editor and run once.
-- Money is stored as whole rupiah (integer).

-- ========== Types ==========
create type public.payment_mode as enum ('qris', 'paypal', 'whatsapp');
create type public.order_status as enum
  ('awaiting_payment', 'pending_review', 'approved', 'rejected', 'cancelled');

-- ========== Helpers ==========
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ========== Tables ==========
create table public.booths (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  style_code text not null default 'default',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Owner accounts (you). Anyone listed here bypasses member-only row rules.
create table public.owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  booth_id uuid not null references public.booths (id) on delete cascade,
  user_id uuid unique references auth.users (id) on delete set null,
  name text not null,
  slug text not null,
  bio text not null default '',
  social_links jsonb not null default '[]',
  booth_number text,
  hall text,
  -- e.g. {"email":{"value":"a@b.c","consent":true},"whatsapp":{"value":"62812...","consent":false}}
  contact_prefs jsonb not null default '{}',
  pickup_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booth_id, slug)
);

-- One form per member in v1 (route is /form/[member-slug]).
create table public.forms (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null unique references public.members (id) on delete cascade,
  title text not null,
  description text not null default '',
  is_open boolean not null default false,
  deadline timestamptz,
  questions jsonb not null default '[]',
  payment_modes public.payment_mode[] not null default '{}',
  qris_path text,
  paypal_link text,
  whatsapp_number text,
  pickup_days smallint[] not null default '{1,2}'
    check (pickup_days <@ array[1,2]::smallint[] and cardinality(pickup_days) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms (id) on delete cascade,
  name text not null,
  price integer not null check (price >= 0),
  photo_path text,
  category text not null default 'General',
  sort integer not null default 0,
  max_per_order integer check (max_per_order > 0),
  sold_out boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_form_idx on public.products (form_id, category, sort);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms (id) on delete restrict,
  order_code text not null unique,
  public_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  buyer_name text not null,
  buyer_email text not null,
  buyer_whatsapp text,
  buyer_social text,
  answers jsonb not null default '{}',
  items jsonb not null,           -- snapshot: [{product_id,name,price,quantity}]
  total integer not null check (total >= 0),
  pickup_day smallint not null check (pickup_day in (1, 2)),
  payment_mode public.payment_mode not null,
  status public.order_status not null default 'awaiting_payment',
  picked_up boolean not null default false,
  internal_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_form_idx on public.orders (form_id, created_at desc);

create table public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  file_path text not null,
  sender_name text,
  amount_sent integer check (amount_sent >= 0),
  note text,
  uploaded_at timestamptz not null default now()
);
create index payment_proofs_order_idx on public.payment_proofs (order_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  note_for_buyer text,
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete cascade,
  type text not null,
  sent_at timestamptz not null default now(),
  result text
);

-- updated_at triggers
create trigger booths_updated   before update on public.booths   for each row execute function public.set_updated_at();
create trigger members_updated  before update on public.members  for each row execute function public.set_updated_at();
create trigger forms_updated    before update on public.forms    for each row execute function public.set_updated_at();
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();
create trigger orders_updated   before update on public.orders   for each row execute function public.set_updated_at();

-- ========== Access helpers (used by row rules) ==========
create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.owners where user_id = (select auth.uid()))
$$;

create function public.owns_form(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_owner() or exists (
    select 1 from public.forms fo
    join public.members m on m.id = fo.member_id
    where fo.id = f and m.user_id = (select auth.uid())
  )
$$;

create function public.owns_order(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders od where od.id = o and public.owns_form(od.form_id))
$$;

-- Storage paths look like "<form_id>/<file>". Safe check, no cast errors.
create function public.owns_form_path(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when (storage.foldername(path))[1] ~ '^[0-9a-f-]{36}$'
      then public.owns_form(((storage.foldername(path))[1])::uuid)
    else false
  end
$$;

-- ========== Guards ==========
-- Members cannot move themselves to another booth/account or rename the slug.
create function public.members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_owner() then
    if new.booth_id is distinct from old.booth_id
       or new.user_id is distinct from old.user_id
       or new.slug is distinct from old.slug then
      raise exception 'Only the owner can change booth, account or slug.';
    end if;
  end if;
  return new;
end $$;
create trigger members_guard before update on public.members
  for each row execute function public.members_guard();

create function public.forms_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_owner()
     and new.member_id is distinct from old.member_id then
    raise exception 'Only the owner can move a form to another member.';
  end if;
  return new;
end $$;
create trigger forms_guard before update on public.forms
  for each row execute function public.forms_guard();

-- Open check: a form cannot be open until payment setup + booth info is complete.
create function public.forms_open_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  if new.is_open then
    if cardinality(new.payment_modes) = 0 then
      raise exception 'Pick at least one payment mode before opening the form.';
    end if;
    if 'qris' = any (new.payment_modes) and coalesce(new.qris_path, '') = '' then
      raise exception 'Upload your QRIS image before opening the form.';
    end if;
    if 'paypal' = any (new.payment_modes) and coalesce(new.paypal_link, '') = '' then
      raise exception 'Add your PayPal link before opening the form.';
    end if;
    if 'whatsapp' = any (new.payment_modes) and coalesce(new.whatsapp_number, '') = '' then
      raise exception 'Add your WhatsApp number before opening the form.';
    end if;
    select * into m from public.members where id = new.member_id;
    if coalesce(m.booth_number, '') = '' or coalesce(m.hall, '') = '' then
      raise exception 'Add your booth number and hall before opening the form.';
    end if;
  end if;
  return new;
end $$;
create trigger forms_open_check before insert or update on public.forms
  for each row execute function public.forms_open_check();

-- ========== Row rules ==========
alter table public.booths         enable row level security;
alter table public.owners         enable row level security;
alter table public.members        enable row level security;
alter table public.forms          enable row level security;
alter table public.products       enable row level security;
alter table public.orders         enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.order_events   enable row level security;
alter table public.email_log      enable row level security;

-- Anonymous visitors only see the safe public views below (plus booth names).
revoke all on public.owners, public.members, public.forms, public.products,
              public.orders, public.payment_proofs, public.order_events,
              public.email_log from anon;

-- booths: public read, owner writes
create policy booths_read  on public.booths for select using (true);
create policy booths_write on public.booths for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- owners: a user can see only their own row; nobody writes from the app
create policy owners_self on public.owners for select to authenticated
  using (user_id = (select auth.uid()));

-- members: own row or owner; only owner creates/deletes
create policy members_read on public.members for select to authenticated
  using (public.is_owner() or user_id = (select auth.uid()));
create policy members_update on public.members for update to authenticated
  using (public.is_owner() or user_id = (select auth.uid()))
  with check (public.is_owner() or user_id = (select auth.uid()));
create policy members_insert on public.members for insert to authenticated
  with check (public.is_owner());
create policy members_delete on public.members for delete to authenticated
  using (public.is_owner());

-- forms: own form or owner; only owner creates/deletes
create policy forms_read on public.forms for select to authenticated
  using (public.owns_form(id));
create policy forms_update on public.forms for update to authenticated
  using (public.owns_form(id)) with check (public.owns_form(id));
create policy forms_insert on public.forms for insert to authenticated
  with check (public.is_owner());
create policy forms_delete on public.forms for delete to authenticated
  using (public.is_owner());

-- products: whoever owns the form
create policy products_all on public.products for all to authenticated
  using (public.owns_form(form_id)) with check (public.owns_form(form_id));

-- orders: members read and update only status / picked_up / internal note.
-- Buyers never touch this table directly: the server creates orders (step 2).
create policy orders_read on public.orders for select to authenticated
  using (public.owns_form(form_id));
create policy orders_update on public.orders for update to authenticated
  using (public.owns_form(form_id)) with check (public.owns_form(form_id));
revoke update on public.orders from authenticated;
grant update (status, picked_up, internal_note) on public.orders to authenticated;

create policy proofs_read on public.payment_proofs for select to authenticated
  using (public.owns_order(order_id));

create policy events_read on public.order_events for select to authenticated
  using (public.owns_order(order_id));
create policy events_insert on public.order_events for insert to authenticated
  with check (public.owns_order(order_id) and actor_id = (select auth.uid()));

create policy email_log_read on public.email_log for select to authenticated
  using (order_id is not null and public.owns_order(order_id));

-- ========== Public views (what buyers are allowed to see) ==========
-- No contact preferences, no payment details, no emails.
create view public.public_members with (security_invoker = false) as
  select id, booth_id, name, slug, bio, social_links, booth_number, hall, pickup_note
  from public.members;

create view public.public_forms with (security_invoker = false) as
  select id, member_id, title, description, is_open, deadline, questions,
         payment_modes, pickup_days
  from public.forms;

create view public.public_products with (security_invoker = false) as
  select id, form_id, name, price, photo_path, category, sort, max_per_order, sold_out
  from public.products;

grant select on public.public_members, public.public_forms, public.public_products
  to anon, authenticated;

-- ========== Storage ==========
-- Product photos are compressed in the browser first (about 800px, webp), so 2 MB is generous.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-photos', 'product-photos', true,  2097152, array['image/webp','image/jpeg','image/png']),
  ('qris-images',    'qris-images',    true,  3145728, array['image/webp','image/jpeg','image/png']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy photos_write on storage.objects for all to authenticated
  using (bucket_id = 'product-photos' and public.owns_form_path(name))
  with check (bucket_id = 'product-photos' and public.owns_form_path(name));

create policy qris_write on storage.objects for all to authenticated
  using (bucket_id = 'qris-images' and public.owns_form_path(name))
  with check (bucket_id = 'qris-images' and public.owns_form_path(name));

-- Proof uploads come from the server (service key); members can only read their own.
create policy proofs_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and public.owns_form_path(name));

-- ========== Seed ==========
insert into public.booths (name, slug, style_code) values ('LDR', 'ldr', 'default');

-- ========== After running: make yourself the owner ==========
-- 1) Supabase > Authentication > Users > Add user (your email + password)
-- 2) Then run:
--    insert into public.owners (user_id)
--    select id from auth.users where email = 'YOUR_EMAIL_HERE';
--
-- Add a member (create their auth user first, then):
--    with m as (
--      insert into public.members (booth_id, user_id, name, slug)
--      select b.id, u.id, 'Keju', 'keju'
--      from public.booths b, auth.users u
--      where b.slug = 'ldr' and u.email = 'MEMBER_EMAIL'
--      returning id
--    )
--    insert into public.forms (member_id, title) select id, 'Keju pre-order' from m;
