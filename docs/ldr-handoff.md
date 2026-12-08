# LDR Pre-Order: Handoff for a new chat

8 Dec 2026. Read this first. It replaces uploading the whole project.
Owner: Almira. Booth LDR (Lapak Dompet keRing), Comifuro 24 (15-16 May 2027), about 5 members.

## How we work
- Windows 10, cmd, folder `D:\CodeProjects\ldr-preorder`, runs on `localhost:3000`.
- Each step comes as a zip with **only new or changed files** (same paths as the project). No redundant files, keep tokens small.
- Code starts only when Almira says "go code".
- I can only syntax-check here, not run `next build`. Almira pastes build errors back.

## Status
Steps 1 to 7 built (7 = 7, 7b, 7c). 1 to 4, 6a and 6b tested. Step 5 (email): domain verified in Resend, delivery test pending until `EMAIL_FROM` uses the verified domain. 6c (questions, preview, create form) and step 7 (styles, about, landing, member style, email banner and logo) built, Almira testing. Next: **step 8** (testing and polish). Planned: cleanup SQL during step 8, step 9 template copy (see roadmap).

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
- Styles (step 7): a preset is a file in `lib/styles/` registered in `lib/styles/index.ts`. Tokens `surfaceFilter`, `shadow`, `primaryImage` are optional and applied by CSS in `globals.css` (`.themed .bg-surface`, `.themed .bg-primary`), so components need no change. Public pages wrap content in `ThemedShell` (`components/themed-shell.tsx`) with `buildTheme(boothCode, memberCode, memberOverrides)` from `lib/styles/overrides.ts` (member code wins over booth code; overrides sit on top; a background image removes the preset pattern). `.themed` has `isolation: isolate` and the image is a fixed `.themed-bg` layer behind content. `styleVars`/`getStyle` still exist for the raw preset. The invoice and admin are not themed.
- Member style data (`members.style_code`, `members.style_overrides`) is not in the `public_members` view: the form page reads it with the service client in `getFormPage`. The order page reads it in `getOrderByToken`.
- Overrides are validated by `overridesSchema` (zod): hex colours, radius choice (sharp, soft, round, pill), `bgImage` path `<member_id>/<file>`, overlay mode and strength. The server action `saveStyle` also checks the image path starts with the member's id. Background images are compressed in the browser (own canvas code in `style-form.tsx`, not `compress.ts`) and uploaded straight to `member-backgrounds`.
- `/admin/style` edits the logged-in user's own member only. The button to it is on the settings page (the admin header stays at Products, Settings, Log out).
- Emails: banner and logo are absolute URLs built from `NEXT_PUBLIC_SITE_URL` in `lib/email/templates.ts` (`/email-banner.png` 3:1 on top, `/email-logo.png` 1:1 in the footer). Files live in `public/`. Images do not load for emails sent from localhost.
- Form and order pages start with a "← LDR" home link (`site.shortName`).
- Do not hardcode "LDR" in new code (template copy in step 9): use `lib/site.ts` or the booth row.

## File map (project root)
- `proxy.ts`: session refresh, guards `/admin/*`, redirects to `/admin/login`.
- `app/`: `page.tsx` (landing: member cards with About and Pre-order buttons), `layout.tsx`, `globals.css` (tokens, `.themed`, `.themed-bg`, style effects), `about/[name]/page.tsx` (bio, socials via `socialLabel`, pickup note, up to 6 in-stock products, Pre-order button)
- `components/themed-shell.tsx`: `ThemedShell`
- `app/admin/`: `page.tsx` (orders dashboard), `actions.ts` (`logout`), `admin-header.tsx`, `status-badge.tsx`, `login/` (page, form, action), `orders/[id]/` (page, `actions.ts`: changeStatus / setPickedUp / saveInternalNote, `order-controls.tsx`), `export/route.ts` (CSV), `settings/` (page, settings-form, qris-upload, actions: saveSettings / saveQrisPath), `forms/` (actions: createForm / saveQuestions; `[id]/` page, question-editor), `create-form-button.tsx`, `member-tabs.tsx`, `style/` (page, style-form, actions: saveStyle), `products/` (page, product-manager, product-row, add-products, util, actions: createProducts / updateProduct / setSoldOut / setProductPhoto / deleteProduct / moveProduct / moveCategory)
- `app/form/[name]/`: `page.tsx`, `order-form.tsx`, `product-picker.tsx`, `question-field.tsx`, `actions.ts` (`placeOrder`)
- `app/order/[token]/`: status page, `payment-card.tsx`, `proof-form.tsx`, `actions.ts` (`submitProof`), `copy-button.tsx`, `print-button.tsx`, `invoice/page.tsx`
- `lib/`: `site.ts`, `social.ts` (platforms, SocialLink, readSocialLinks, normalizeAccount, socialLabel), `format.ts` (formatRupiah, formatDateTime, qrisUrl, productPhotoUrl, safeUrl), `orders.ts` (labels, OrderItem), `order-queries.ts` (getOrderByToken), `whatsapp.ts`, `cn.ts`, `csv.ts`
- `lib/forms/`: `types.ts`, `defaults.ts` (resolveQuestions), `queries.ts`, `rules.ts` (isFormOpen, EMAIL_RE)
- `lib/admin/`: `constants.ts` (statuses, badges, note presets), `context.ts` (getAdminContext), `settings.ts` (zod schema, buildInitial, whatsapp and deadline helpers), `products.ts` (zod schema, ProductItem), `questions.ts` (normalizeQuestions)
- `lib/email/`: `send.ts` (sendEmail, siteUrl), `templates.ts`, `notify.ts` (notifyOrderPlaced, notifyStatusChanged)
- `lib/styles/`: `index.ts` (registry, getStyle, styleList, styleVars), `default.ts`, `sage-dots.ts`, `frutiger-aero.ts`, `types.ts`, `overrides.ts` (overridesSchema, parseOverrides, buildTheme, contrast, COLOR_KEYS, RADIUS_CHOICES, bgPublicUrl), `data.ts` (getBoothStyleCode)
- `lib/supabase/`: `server.ts`, `client.ts` (browser), `admin.ts` (service), `public.ts` (anon, no cookies)
- `supabase/migrations/`: `0001_foundation.sql`, `0002_social_pay.sql`, `0003_grants.sql`, `0004_open_check_social.sql` (superseded), `0005_social_accounts.sql`, `0006_member_create_form.sql` (optional, only if members cannot create their form), `0007_member_style.sql` (members style columns, `member-backgrounds` bucket, `owns_member_path`); `supabase/dev/seed-test-form.sql`
- `docs/`: design doc, roadmap, this file

## Database cheat sheet
Enums: `payment_mode` = qris, paypal, whatsapp, social. `order_status` = awaiting_payment, pending_review, approved, rejected, cancelled.

- **booths**: id, name, slug, style_code
- **owners**: user_id
- **members**: id, booth_id, user_id (unique), name, slug, bio, social_links (jsonb array of `{platform, handle, url, pay}`; platform is instagram, x, tiktok, facebook, threads, bluesky or other; `pay` = buyers can pay / DM here), booth_number, hall, contact_prefs (jsonb, e.g. `{"email":{"value":"a@b.c","consent":true},"whatsapp":{...}}`), pickup_note, style_code (nullable text, max 40), style_overrides (jsonb, default `{}`), unique (booth_id, slug). `pickup_note` lives on members, not forms.
- **forms**: id, member_id (**unique, one form per member**), title, description, is_open, deadline, questions (jsonb), payment_modes (enum array), qris_path, paypal_link, whatsapp_number, pickup_days (smallint array, subset of {1,2}). Old columns `social_pay_label` and `social_pay_link` still exist but are unused since 0005
- **products**: id, form_id, name, price, photo_path, category, sort, max_per_order, sold_out
- **orders**: id, form_id, order_code (LDR-XXXXXX), public_token (64 hex), buyer_name, buyer_email, buyer_whatsapp, answers (jsonb `{questionId: {question, answer}}`), items (jsonb snapshot `{product_id,name,price,quantity}`), total, pickup_day, payment_mode, status, picked_up, internal_note, created_at
- **payment_proofs**: order_id, file_path, sender_name, amount_sent, note, uploaded_at
- **order_events**: order_id, from_status, to_status, note_for_buyer, actor_id, created_at
- **email_log**: order_id, type, sent_at, result

Helpers: `is_owner()`, `owns_form(uuid)`, `owns_order(uuid)`, `owns_form_path(text)`. Triggers: `members_guard` (members cannot change booth_id, user_id, slug), `forms_guard` (cannot move a form), `forms_open_check` (cannot open a form unless a payment mode is set and each enabled mode has its data, plus booth number and hall; social mode needs at least one account in `members.social_links` with `pay` true; raises readable messages, SQLSTATE P0001).
Public views for buyers: `public_members`, `public_forms` (no payment details), `public_products`.
Grants (0003): members, forms, products full CRUD for `authenticated` (row rules limit to own rows, owner sees all); orders update only `status, picked_up, internal_note`; service role everything.
Storage buckets: `product-photos` (public, 2 MB), `qris-images` (public, 3 MB), `payment-proofs` (private, 5 MB), `member-backgrounds` (public, 2 MB). Paths start with the form id (`<form_id>/<file>`), except `member-backgrounds` which starts with the member id. Write policies use `owns_form_path(name)` and `owns_member_path(name)`. Images: webp, jpeg, png.

## Next: step 8 (testing and polish)
Plan (see the roadmap for the checklist): Almira and the members test the whole flow on phones; we fix bugs and polish, write the cleanup SQL (remove all test data, re-add the owner and member accounts), then step 9 (template copy). Code starts only on "go code".

**Upload for step 8:** this file, the design doc, the roadmap, and only the files of whatever bug or screen is being fixed (ask for them when needed). Paste exact error messages and, for style problems, a phone screenshot and the member's style code.

**Check first (step 7 is untested):** run `0007_member_style.sql`; make sure `public/email-banner.png` and `public/email-logo.png` exist (assumed PNG); open `/`, `/about/[slug]`, `/form/[slug]?preview=1`, an order page and `/admin/style` (pick `frutiger-aero`, change a colour, upload a background) on a phone.

## Open items
- EMAIL_FROM must be the verified domain (otherwise Resend returns 403). Add DMARC TXT.
- Is PayPal needed at all (rupiah question)? One member may use WhatsApp only.
- Is mid-January the app-ready date or the form close date?
- Before step 8: cleanup SQL (remove all test data) and a guide to re-add the owner and member accounts. Step 9: template copy for other booths.
- Old social payment values (`social_pay_*`) are not migrated; re-add them as accounts in Settings.
- Email banner and logo file names and types are assumed (`.png`); change the constants in `lib/email/templates.ts` if not.
- Not built, maybe later: per-member fonts, member-picked patterns, themed invoice.
