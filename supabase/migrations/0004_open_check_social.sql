-- The open check also covers the social media payment mode (name + link).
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
       and (coalesce(new.social_pay_label, '') = '' or coalesce(new.social_pay_link, '') = '') then
      raise exception 'Add your social media name and link before opening the form.';
    end if;
    select * into m from public.members where id = new.member_id;
    if coalesce(m.booth_number, '') = '' or coalesce(m.hall, '') = '' then
      raise exception 'Add your booth number and hall before opening the form.';
    end if;
  end if;
  return new;
end $$;
