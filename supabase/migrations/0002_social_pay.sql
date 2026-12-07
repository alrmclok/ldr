-- Step 2 follow-up: social media belongs to the member (boother), not the buyer.
-- A member can offer "pay via social media (DM)" as an alternative to WhatsApp.
-- Run in the Supabase SQL Editor. If it complains about using a new enum value,
-- run only the first statement, then run the rest.

alter type public.payment_mode add value if not exists 'social';

-- Member's social media for payment: a label buyers read and a link they tap.
alter table public.forms
  add column if not exists social_pay_label text,   -- e.g. 'Instagram @keju.merch'
  add column if not exists social_pay_link  text;   -- e.g. 'https://instagram.com/keju.merch'

-- Buyers no longer give a social media account.
alter table public.orders drop column if exists buyer_social;

-- Open check now also covers the social media mode.
create or replace function public.forms_open_check() returns trigger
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
    if 'social' = any (new.payment_modes)
       and (coalesce(new.social_pay_link, '') = '' or coalesce(new.social_pay_label, '') = '') then
      raise exception 'Add your social media name and link before opening the form.';
    end if;
    select * into m from public.members where id = new.member_id;
    if coalesce(m.booth_number, '') = '' or coalesce(m.hall, '') = '' then
      raise exception 'Add your booth number and hall before opening the form.';
    end if;
  end if;
  return new;
end $$;

-- Use the dotted sage style from Keju's reference for the LDR booth.
-- "returning" shows the row, so you can see the update really matched something.
update public.booths set style_code = 'sage-dots' where slug = 'ldr'
returning slug, style_code;
