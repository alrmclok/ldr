# LDR pre-order form: step 3 (payment screen, proof upload, status page, invoice)

No database migration and no new packages for this step.
New or changed:
  app/order/[token]/page.tsx          status page + payment section
  app/order/[token]/payment-card.tsx  QRIS / PayPal / WhatsApp / social media screens
  app/order/[token]/proof-form.tsx    proof upload (compressed in the browser first)
  app/order/[token]/actions.ts        server action that saves the proof
  app/order/[token]/copy-button.tsx, print-button.tsx
  app/order/[token]/invoice/page.tsx  printable invoice
  lib/order-queries.ts, lib/whatsapp.ts, lib/format.ts, lib/image/compress.ts
  lib/styles/sage-dots.ts             dots dimmed back to the first subtle look
  docs/ldr-preorder-roadmap.md        progress line

## Test it
Make test forms for each payment mode. In the Supabase SQL editor, for member keju:
  -- QRIS: upload any image to Storage > qris-images, path "<form_id>/qris.webp", then
  update public.forms set payment_modes = '{qris,whatsapp,social}',
    qris_path = '<form_id>/qris.webp',
    social_pay_label = 'Instagram @keju.merch',
    social_pay_link = 'https://instagram.com/keju.merch'
  where member_id = (select id from public.members where slug = 'keju');
(PayPal works the same with paypal_link.)

1. /form/keju -> place an order with each payment mode.
2. QRIS/PayPal: the order page shows the amount, QR or PayPal button and the proof form.
   Send a proof -> status becomes Pending review, "Proofs sent: 1", progress list gets a new line.
   Check Supabase: payment_proofs row, file in the private payment-proofs bucket.
3. WhatsApp: the button opens wa.me with code, items and total filled in.
4. Social: the open button and the copy-message button work.
5. Open invoice -> Print / Save as PDF.
6. Close the tab, open the saved link again: still works.
