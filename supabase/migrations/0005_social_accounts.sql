-- Social media payment now uses the member's social accounts (members.social_links):
-- the form can only open with "social" payment if at least one account is ticked for payment.
-- Replaces the social check from 0002/0004. The old forms.social_pay_* columns stay but are unused.
create or replace function public.forms_open_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m public.members;
  has_pay boolean := false;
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
    if 'social' = any (new.payment_modes) then
      if jsonb_typeof(m.social_links) = 'array' then
        select exists (
          select 1 from jsonb_array_elements(m.social_links) e
          where e->>'pay' = 'true' and coalesce(e->>'url', '') <> ''
        ) into has_pay;
      end if;
      if not has_pay then
        raise exception 'Add a social media account and tick it for payment before opening the form.';
      end if;
    end if;
    if coalesce(m.booth_number, '') = '' or coalesce(m.hall, '') = '' then
      raise exception 'Add your booth number and hall before opening the form.';
    end if;
  end if;
  return new;
end $$;
