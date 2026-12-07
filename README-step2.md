# LDR pre-order form: step 2 (public form + product picker)

This zip is the whole project so far (step 1 + step 2 + docs/).
New or changed in step 2:
  app/form/[name]/*        the public form, picker, order saving
  app/order/[token]/*      temporary order page (expanded in step 3)
  app/globals.css, app/layout.tsx
  lib/cn.ts, format.ts, orders.ts, site.ts
  lib/forms/*              question types, defaults, rules, queries
  lib/image/compress.ts    browser-side photo compression (used from step 3 / 6)
  lib/supabase/public.ts
  lib/styles/*             tokens extended, new "sage-dots" style
  supabase/dev/seed-test-form.sql
No database migration is needed for step 2.

## 1. Install the one new package
npm i zod

## 2. Copy the files over your project (overwrite when asked)

## 3. Test data (optional but handy)
Create the member + form from the bottom of 0001_foundation.sql (Keju as "keju"),
then run supabase/dev/seed-test-form.sql in the SQL editor.

## 4. Check it works
npm run dev, open http://localhost:3000/form/keju
- category tabs scroll sideways and follow the page as you scroll
- Tambah turns into - 1 +; the sold-out card is greyed out; max per order stops the +
- search icon filters items
- the total bar sticks to the bottom
- Place order sends you to /order/<long token> with your order code
- check the order in Supabase > Table editor > orders (admin screens come in step 4)
- set forms.is_open to false: the page shows the friendly closed message
- try the dotted look: update public.booths set style_code = 'sage-dots' where slug = 'ldr';

## 5. On Vercel
Add the same env vars, and a Firewall rate-limit rule for POST /form/* (per IP).
The order action already blocks 3+ orders per email per 10 minutes.
