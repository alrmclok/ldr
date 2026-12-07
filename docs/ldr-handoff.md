# LDR Pre-Order: Handoff for a new chat

7 Dec 2026. Read this first. It replaces uploading the whole project.
Owner: Almira. Booth LDR (Lapak Dompet keRing), Comifuro 24 (15-16 May 2027), about 5 members.

## How we work
- Windows 10, cmd, folder `D:\CodeProjects\ldr-preorder`, runs on `localhost:3000`.
- Each step comes as a zip with **only new or changed files** (same paths as the project). No redundant files, keep tokens small.
- Code starts only when Almira says "go code".
- I can only syntax-check here, not run `next build`. Almira pastes build errors back.

## Status
Steps 1 to 5 and 6a to 6c built. 1 to 4, 6a and 6b tested. Step 5 (email): domain verified in Resend, delivery test pending until `EMAIL_FROM` uses the verified domain. 6c (questions, preview, create form) built, Almira testing. Next: **step 7** (styles, about pages, landing). Planned: cleanup SQL before step 8, step 9 template copy (see roadmap).

## Stack
Next.js 16.5.0 (Turbopack, Cache Components on), React 19.3.1, Tailwind 4.3.3, Supabase (`@supabase/ssr`, `supabase-js`), zod 4, Vercel. Resend through plain `fetch` (no package). No other dependencies, avoid adding new ones.

## Domains and email
- Main: `ldr.alrm.my.id`. `lapakdompetkering.alrm.my.id` redirects to it (308, set in Vercel Domains).
- DNS at Mascitra (PowerDNS): TXT values need double quotes. CNAME targets may need a trailing dot.
- Resend domain `ldr.alrm.my.id` verified 7 Dec 2026. Sender: `LDR <orders@ldr.alrm.my.id>`. DMARC record not added yet.

## Env var names (values never shared)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server only), `NEXT_PUBLIC_SITE_DOMAIN` (bare domain), `NEXT_PUBLIC_SITE_URL` (full URL, used in emails), `RESEND_API_KEY`, `EMAIL_FROM`.
Local `.env.local`: URL `http://localhost:3000`. Vercel: `https://ldr.alrm.my.id`. Env changes on Vercel need a redeploy.

## Rules learned in this project (Next 16)
- `params` and `searchParams` are Promises. Pages that read the session or search params: a plain default export wrapping an async inner component in `<Suspense>`.
- Reading the current time (`Date.now()`, `new Date()` as "now") needs `await connection()` from `next/server` first.
- Background work (emails) runs in `after()` from `next/server`.
- Server actions return `{ ok: true } | { ok: false; error }`. Check `!res.ok`. Do not use `"error" in x` narrowing (it broke TypeScript once).
- Admin code uses the **user client** (`lib/supabase/server.ts`), so row rules apply. Public and token pages use the **service client** (`lib/supabase/admin.ts`, server only).
- DB errors: dev shows the real message, production shows a calm generic one (`dbMsg` pattern).
- Styling tokens (Tailwind): `bg-primary`, `text-primary-fg`, `border-line`, `bg-surface`, `text-muted`, `bg-label`, `text-label-fg`, `rounded-card`. Public pages use the `themed` class plus `styleVars(getStyle(code))`. Admin uses the default tokens.
- Images are compressed in the browser before upload: `lib/image/compress.ts` (`compressUnder`, `IMAGE_PRESETS`).
- User text is always escaped in emails and rendered as React text. Links typed by members go through `safeUrl()`.
- Admin pages that read the session start with `await connection()` inside the Suspense child (the settings page hit the Date.now prerender error without it).
- Settings: one Save writes the member row first, then the form row (the open check reads booth number and hall). Database messages with code P0001 are shown to the member as they are. The QRIS image uploads and saves at once.
- Social accounts: use `lib/social.ts` everywhere (about page in step 7 too). Buyer payment screen shows accounts with `pay` true.
- Products: sort is renumbered 10, 20, 30... by category block (`renumber` in `products/actions.ts`); categories follow their first product. If the public menu orders categories differently, check `product-picker.tsx`.
- Questions: the editor saves the full resolved list; `normalizeQuestions` forces built-ins (name, email, pickup day, product menu) back to their defaults. Preview is `?preview=1` on the public form, allowed only for a logged-in member of that form or the owner (`canPreview`), and the form never calls `placeOrder` in preview.
- Do not hardcode "LDR" in new code (template copy in step 9): use `lib/site.ts` or the booth row.

## File map (project root)
- `proxy.ts`: session refresh, guards `/admin/*`, redirects to `/admin/login`.
- `app/`: `page.tsx` (landing, not detailed yet), `layout.tsx`, `globals.css`
- `app/admin/`: `page.tsx` (orders dashboard), `actions.ts` (`logout`), `admin-header.tsx`, `status-badge.tsx`, `login/` (page, form, action), `orders/[id]/` (page, `actions.ts`: changeStatus / setPickedUp / saveInternalNote, `order-controls.tsx`), `export/route.ts` (CSV), `settings/` (page, settings-form, qris-upload, actions: saveSettings / saveQrisPath), `forms/` (actions: createForm / saveQuestions; `[id]/` page, question-editor), `create-form-button.tsx`, `member-tabs.tsx`, `products/` (page, product-manager, product-row, add-products, util, actions: createProducts / updateProduct / setSoldOut / setProductPhoto / deleteProduct / moveProduct / moveCategory)
- `app/form/[name]/`: `page.tsx`, `order-form.tsx`, `product-picker.tsx`, `question-field.tsx`, `actions.ts` (`placeOrder`)
- `app/order/[token]/`: status page, `payment-card.tsx`, `proof-form.tsx`, `actions.ts` (`submitProof`), `copy-button.tsx`, `print-button.tsx`, `invoice/page.tsx`
- `lib/`: `site.ts`, `social.ts` (platforms, SocialLink, readSocialLinks, normalizeAccount, socialLabel), `format.ts` (formatRupiah, formatDateTime, qrisUrl, productPhotoUrl, safeUrl), `orders.ts` (labels, OrderItem), `order-queries.ts` (getOrderByToken), `whatsapp.ts`, `cn.ts`, `csv.ts`
- `lib/forms/`: `types.ts`, `defaults.ts` (resolveQuestions), `queries.ts`, `rules.ts` (isFormOpen, EMAIL_RE)
- `lib/admin/`: `constants.ts` (statuses, badges, note presets), `context.ts` (getAdminContext), `settings.ts` (zod schema, buildInitial, whatsapp and deadline helpers), `products.ts` (zod schema, ProductItem), `questions.ts` (normalizeQuestions)
- `lib/email/`: `send.ts` (sendEmail, siteUrl), `templates.ts`, `notify.ts` (notifyOrderPlaced, notifyStatusChanged)
- `lib/styles/`: `index.ts` (registry, getStyle, styleVars), `default.ts`, `sage-dots.ts`, `types.ts`
- `lib/supabase/`: `server.ts`, `client.ts` (browser), `admin.ts` (service), `public.ts` (anon, no cookies)
- `supabase/migrations/`: `0001_foundation.sql`, `0002_social_pay.sql`, `0003_grants.sql`, `0004_open_check_social.sql` (superseded), `0005_social_accounts.sql`, `0006_member_create_form.sql` (optional, only if members cannot create their form); `supabase/dev/seed-test-form.sql`
- `docs/`: design doc, roadmap, this file

## Database cheat sheet
Enums: `payment_mode` = qris, paypal, whatsapp, social. `order_status` = awaiting_payment, pending_review, approved, rejected, cancelled.

- **booths**: id, name, slug, style_code
- **owners**: user_id
- **members**: id, booth_id, user_id (unique), name, slug, bio, social_links (jsonb array of `{platform, handle, url, pay}`; platform is instagram, x, tiktok, facebook, threads, bluesky or other; `pay` = buyers can pay / DM here), booth_number, hall, contact_prefs (jsonb, e.g. `{"email":{"value":"a@b.c","consent":true},"whatsapp":{...}}`), pickup_note, unique (booth_id, slug). `pickup_note` lives on members, not forms.
- **forms**: id, member_id (**unique, one form per member**), title, description, is_open, deadline, questions (jsonb), payment_modes (enum array), qris_path, paypal_link, whatsapp_number, pickup_days (smallint array, subset of {1,2}). Old columns `social_pay_label` and `social_pay_link` still exist but are unused since 0005
- **products**: id, form_id, name, price, photo_path, category, sort, max_per_order, sold_out
- **orders**: id, form_id, order_code (LDR-XXXXXX), public_token (64 hex), buyer_name, buyer_email, buyer_whatsapp, answers (jsonb `{questionId: {question, answer}}`), items (jsonb snapshot `{product_id,name,price,quantity}`), total, pickup_day, payment_mode, status, picked_up, internal_note, created_at
- **payment_proofs**: order_id, file_path, sender_name, amount_sent, note, uploaded_at
- **order_events**: order_id, from_status, to_status, note_for_buyer, actor_id, created_at
- **email_log**: order_id, type, sent_at, result

Helpers: `is_owner()`, `owns_form(uuid)`, `owns_order(uuid)`, `owns_form_path(text)`. Triggers: `members_guard` (members cannot change booth_id, user_id, slug), `forms_guard` (cannot move a form), `forms_open_check` (cannot open a form unless a payment mode is set and each enabled mode has its data, plus booth number and hall; social mode needs at least one account in `members.social_links` with `pay` true; raises readable messages, SQLSTATE P0001).
Public views for buyers: `public_members`, `public_forms` (no payment details), `public_products`.
Grants (0003): members, forms, products full CRUD for `authenticated` (row rules limit to own rows, owner sees all); orders update only `status, picked_up, internal_note`; service role everything.
Storage buckets: `product-photos` (public, 2 MB), `qris-images` (public, 3 MB), `payment-proofs` (private, 5 MB). Paths start with the form id: `<form_id>/<file>`. Write policies use `owns_form_path(name)`. Images: webp, jpeg, png.

## Next: step 7 (styles, about pages, landing)
Plan: more style codes (each one small file in `lib/styles/`), `/about/[name]` (bio, social accounts from `lib/social.ts`, product highlights, booth number and hall) and the booth landing page `/` (list of members with links). Members type a style code in the builder and apply it (booth level by default).

**Upload for step 7 (only these):** this file, the design doc, the roadmap, plus `lib/styles/index.ts`, `lib/styles/default.ts`, `lib/styles/sage-dots.ts`, `lib/styles/types.ts`, `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `lib/site.ts`, and a style reference image if there is one.

## Open items
- EMAIL_FROM must be the verified domain (otherwise Resend returns 403). Add DMARC TXT.
- Is PayPal needed at all (rupiah question)? One member may use WhatsApp only.
- Is mid-January the app-ready date or the form close date?
- Before step 8: cleanup SQL (remove all test data) and a guide to re-add the owner and member accounts. Step 9: template copy for other booths.
- Old social payment values (`social_pay_*`) are not migrated; re-add them as accounts in Settings.
