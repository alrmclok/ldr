-- DEV ONLY. Gives the member "keju" a complete, open test form with sample products.
-- Run after the member + form exist (see the comment at the bottom of 0001_foundation.sql).
-- Safe to delete the products later from the Supabase table editor.

update public.members
set booth_number = 'A-01', hall = 'Hall A'
where slug = 'keju';

update public.forms
set title = 'Keju pre-order',
    description = 'Test form. Pick your merch and pay via WhatsApp.',
    payment_modes = '{whatsapp}',
    whatsapp_number = '6281234567890',
    pickup_days = '{1,2}',
    is_open = true
where member_id = (select id from public.members where slug = 'keju');

insert into public.products (form_id, name, price, category, sort, max_per_order, sold_out)
select f.id, v.name, v.price, v.category, v.sort, v.mx, v.so
from public.forms f
join public.members m on m.id = f.member_id,
(values
  ('Badge 5.8cm - Cashier',      15000, 'TBM',         1, null::int, false),
  ('Badge 5.8cm - Worker',       15000, 'TBM',         2, 5,         false),
  ('Heart Badge 5.2x5.7cm',      30000, 'TBM',         3, 3,         false),
  ('Acrylic Keychain 6cm',       35000, 'TBM',         4, 3,         true),
  ('Broken Glass Pin 44mm',      18000, 'NULLSCAPE',   5, null,      false),
  ('Translucent Keychain 6cm',   38000, 'NULLSCAPE',   6, null,      false),
  ('Phonecharm Acrylic 3cm',     22000, 'NULLSCAPE',   7, null,      false),
  ('Glitter Pin 44mm',           20000, 'ENNEAHUMANS', 8, null,      false),
  ('Die-Cut Sticker 5cm',         8000, 'ENNEAHUMANS', 9, null,      false)
) as v(name, price, category, sort, mx, so)
where m.slug = 'keju';

-- Optional: try the dotted style from Keju's reference
-- update public.booths set style_code = 'sage-dots' where slug = 'ldr';
