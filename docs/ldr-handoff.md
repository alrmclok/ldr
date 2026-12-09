# LDR Pre-Order: Handoff for a new chat

9 Dec 2026. Read this first. It replaces uploading the whole project.
Developer: Almira (she is **not** the app owner). The owner is the booth leader, a view-only role. Booth LDR (Lapak Dompet keRing), Comifuro 24 (15-16 May 2027), about 5 members.

## How we work
- Windows 10, cmd, folder `D:\CodeProjects\ldr-preorder`, runs on `localhost:3000`.
- Each step comes as a zip with **only new or changed files** (same paths as the project). No redundant files, keep tokens small.
- Code starts only when Almira says "go code".
- I can only syntax-check here, not run `next build`. Almira pastes build errors back.
- Zips are named by sub-step (7d, 7e, ...). Always send them with `present_files` (one zip was once built but never shown). Almira merges the files and runs migrations herself.
- Her copies of files can differ from the last zip (she edits some herself, for example the landing page), so ask for the current file before changing it.

## Status
Steps 1 to 7 and 7d to 7g built. 1 to 5, 6a and 6b tested (email: domain verified, Gmail delivery test and DMARC done). 6c, step 7 and 7d to 7g are built and being tested by Almira; migrations 0008 and 0009 are run. 7d = admin home link, profile photo, "find us" text. 7e = Wikipedia-style about page. 7f = pickup "either day", PayPal removed. 7g = CSV and admin list for either day, docs v8. **8a and 8a-2 built (9 Dec):** owner is view only (migration `0010_owner_read_only.sql`, `getEditContext` in `lib/admin/context.ts`, owner sees orders, order details and CSV only, no Products or Settings links, no action buttons, server actions refuse). 0010 must be run before testing. **8b (9 Dec):** build error fixed (`useState<SettingsInitial["form"]>` in `settings-form.tsx`, because TS inferred a paypal-free array type from the filter); wipe and account SQL written in `supabase/maintenance/` (`check-data.sql`, `wipe-all-test-data.sql`, `add-accounts.sql`, `wipe-orders-only.sql`), not run yet; storage buckets are emptied by hand in the dashboard. 0010 is run. Next: **step 8** (testing and polish). Planned: cleanup SQL during step 8, step 9 template copy (see roadmap).

## Stack
Next.js 16.5.0 (Turbopack, Cache Components on), React 19.3.1, Tailwind 4.3.3, Supabase (`@supabase/ssr`, `supabase-js`), zod 4, Vercel. Resend through plain `fetch` (no package). No other dependencies, avoid adding new ones.

## Domains and email
- Main: `ldr.alrm.my.id`. `lapakdompetkering.alrm.my.id` redirects to it (308, set in Vercel Domains).
- DNS at Mascitra (PowerDNS): TXT values need double quotes. CNAME targets may need a trailing dot.
- Resend domain `ldr.alrm.my.id` verified 7 Dec 2026. Sender: `LDR <orders@ldr.alrm.my.id>`. DMARC record added; Gmail delivery test done.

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
- Questions: the editor saves the full resolved list; `normalizeQuestions` forces built-ins (name, email, pickup day, product menu) back to their defaults. Preview is `?preview=1` on the public form, allowed only for a logged-in member of that form or the owner (`canPreview`, read only, never saves), and the form never calls `placeOrder` in preview.
- Styles (step 7): a preset is a file in `lib/styles/` registered in `lib/styles/index.ts`. Tokens `surfaceFilter`, `shadow`, `primaryImage` are optional and applied by CSS in `globals.css` (`.themed .bg-surface`, `.themed .bg-primary`), so components need no change. Public pages wrap content in `ThemedShell` (`components/themed-shell.tsx`) with `buildTheme(boothCode, memberCode, memberOverrides)` from `lib/styles/overrides.ts` (member code wins over booth code; overrides sit on top; a background image removes the preset pattern). `.themed` has `isolation: isolate` and the image is a fixed `.themed-bg` layer behind content. `styleVars`/`getStyle` still exist for the raw preset. The invoice and admin are not themed.
- Member style data (`members.style_code`, `members.style_overrides`) is not in the `public_members` view: the form page reads it with the service client in `getFormPage`. The order page reads it in `getOrderByToken`.
- Overrides are validated by `overridesSchema` (zod): hex colours, radius choice (sharp, soft, round, pill), `bgImage` path `<member_id>/<file>`, overlay mode and strength. The server action `saveStyle` also checks the image path starts with the member's id. Background images are compressed in the browser (own canvas code in `style-form.tsx`, not `compress.ts`) and uploaded straight to `member-backgrounds`.
- `/admin/style` edits the logged-in user's own member only. The button to it is on the settings page (the admin header stays at Products, Settings, Log out).
- Emails: banner and logo are absolute URLs built from `NEXT_PUBLIC_SITE_URL` in `lib/email/templates.ts` (`/email-banner.png` 3:1 on top, `/email-logo.png` 1:1 in the footer). Files live in `public/`. Images do not load for emails sent from localhost.
- Form and order pages start with a "← LDR" home link (`site.shortName`).
- Do not hardcode "LDR" in new code (template copy in step 9): use `lib/site.ts` or the booth row.

- **Landing `/`** is Almira's own Wikipedia-style joke page (`app/page.tsx`, fixed look, not styled by booth or member style). It uses `lib/landing.ts` (`daysUntilEvent`), picks random in-stock product photos, and uses two external Tenor GIF URLs as background and infobox image (constants at the top of `HomeInner`). Member banners use `memberAvatarUrl`. `globals.css` still holds unused `.landing`, `.sticker`, `.marker`, `.marquee-track` CSS from an earlier landing draft (remove in step 9).
- **About `/about/[name]`** is a Wikipedia-style article (`components/wiki.tsx`: `WikiFrame`, `WikiH2`). Fixed look: it no longer uses `ThemedShell` or the member's style (form and order pages still do). Shows photo, bio lead, infobox (Found at, Pre-order status, Pickup days), contents box, Merchandise (up to 6 in-stock products), Pickup note, External links (socials via `safeUrl` and `socialLabel`).
- **Profile photo and find-us text:** `members.avatar_path` (bucket `member-avatars`, public URL from `lib/avatar.ts`) and `members.find_us`. Both are read with the service client where needed (`public_members` view is unchanged; the form page does not show the photo). The settings page has a `ProfileCard` (`app/admin/settings/profile-card.tsx`) that loads and saves these two fields itself with the browser Supabase client (`createClient` from `lib/supabase/client.ts`), apart from the big Save button and `saveSettings`. Photo: centre-cropped square, 512 px, webp, uploaded to `<member_id>/avatar-<time>.webp`, the old file is removed. `components/avatar.tsx` shows the photo or the first letter. About shows `find_us`, or hall / booth if empty.
- **Pickup day** is a smallint on orders: `1`, `2`, or `0` = "Either day (undecided)" (migration 0009 relaxed the check). Use `lib/pickup.ts` everywhere (`pickupLabel`, `pickupSentence`, `pickupNote`, `EITHER_DAY`); never print `Day ${n}` directly. The buyer question shows the either-day option only when `forms.pickup_days` has more than one day, and `placeOrder` enforces the same. Admin list filter has "Either day (undecided)"; the CSV prints the label. `forms.pickup_days` is still a subset of {1,2}.
- **PayPal is retired.** Removed from settings (older forms get it stripped when saved; migration 0009 also removed it from existing forms) and from the admin payment filter. Still present on purpose: the `paypal` enum value, `forms.paypal_link`, the `PaymentMode` type, `PAYMENT_LABEL` entries, the zod `MODES`, and a dead branch in `payment-card.tsx`. Clean up in step 9.
- Admin header has a "Home" link (next to "LDR admin", and next to Log out on sub-pages).

## File map (project root)
- `proxy.ts`: session refresh, guards `/admin/*`, redirects to `/admin/login`.
- `app/`: `page.tsx` (landing, wiki style, see rules), `layout.tsx`, `globals.css` (tokens, `.themed`, `.themed-bg`, style effects, leftover `.landing` CSS), `about/[name]/page.tsx` (wiki article)
- `components/`: `themed-shell.tsx` (`ThemedShell`), `wiki.tsx` (`WikiFrame`, `WikiH2`), `avatar.tsx` (`Avatar`)
- `app/admin/`: `page.tsx` (orders dashboard), `actions.ts` (`logout`), `admin-header.tsx`, `status-badge.tsx`, `login/` (page, form, action), `orders/[id]/` (page, `actions.ts`: changeStatus / setPickedUp / saveInternalNote, `order-controls.tsx`), `export/route.ts` (CSV), `settings/` (page, settings-form, qris-upload, profile-card, actions: saveSettings / saveQrisPath), `forms/` (actions: createForm / saveQuestions; `[id]/` page, question-editor), `create-form-button.tsx`, `member-tabs.tsx`, `style/` (page, style-form, actions: saveStyle), `products/` (page, product-manager, product-row, add-products, util, actions: createProducts / updateProduct / setSoldOut / setProductPhoto / deleteProduct / moveProduct / moveCategory)
- `app/form/[name]/`: `page.tsx`, `order-form.tsx`, `product-picker.tsx`, `question-field.tsx`, `actions.ts` (`placeOrder`)
- `app/order/[token]/`: status page, `payment-card.tsx`, `proof-form.tsx`, `actions.ts` (`submitProof`), `copy-button.tsx`, `print-button.tsx`, `invoice/page.tsx`
- `lib/`: `site.ts`, `avatar.ts` (memberAvatarUrl), `pickup.ts` (pickup labels, either day), `landing.ts` (event start date, countdown), `social.ts` (platforms, SocialLink, readSocialLinks, normalizeAccount, socialLabel), `format.ts` (formatRupiah, formatDateTime, qrisUrl, productPhotoUrl, safeUrl), `orders.ts` (labels, OrderItem), `order-queries.ts` (getOrderByToken), `whatsapp.ts`, `cn.ts`, `csv.ts`
- `lib/forms/`: `types.ts`, `defaults.ts` (resolveQuestions), `queries.ts`, `rules.ts` (isFormOpen, EMAIL_RE)
- `lib/admin/`: `constants.ts` (statuses, badges, note presets), `context.ts` (getAdminContext), `settings.ts` (zod schema, buildInitial, whatsapp and deadline helpers), `products.ts` (zod schema, ProductItem), `questions.ts` (normalizeQuestions)
- `lib/email/`: `send.ts` (sendEmail, siteUrl), `templates.ts`, `notify.ts` (notifyOrderPlaced, notifyStatusChanged)
- `lib/styles/`: `index.ts` (registry, getStyle, styleList, styleVars), `default.ts`, `sage-dots.ts`, `frutiger-aero.ts`, `types.ts`, `overrides.ts` (overridesSchema, parseOverrides, buildTheme, contrast, COLOR_KEYS, RADIUS_CHOICES, bgPublicUrl), `data.ts` (getBoothStyleCode)
- `lib/supabase/`: `server.ts`, `client.ts` (browser), `admin.ts` (service), `public.ts` (anon, no cookies)
- `supabase/migrations/`: `0001_foundation.sql`, `0002_social_pay.sql`, `0003_grants.sql`, `0004_open_check_social.sql` (superseded), `0005_social_accounts.sql`, `0006_member_create_form.sql` (superseded by 0010), `0007_member_style.sql` (members style columns, `member-backgrounds` bucket, `owns_member_path`), `0008_member_profile.sql` (members `avatar_path`, `find_us`, `member-avatars` bucket), `0009_pickup_either_no_paypal.sql` (orders pickup_day allows 0, PayPal removed from forms), `0010_owner_read_only.sql` (owner view only, members create their own form); `supabase/dev/seed-test-form.sql`
- `docs/`: design doc, roadmap, this file

## Database cheat sheet
Enums: `payment_mode` = qris, paypal (retired), whatsapp, social. `order_status` = awaiting_payment, pending_review, approved, rejected, cancelled.

- **booths**: id, name, slug, style_code
- **owners**: user_id
- **members**: id, booth_id, user_id (unique), name, slug, bio, social_links (jsonb array of `{platform, handle, url, pay}`; platform is instagram, x, tiktok, facebook, threads, bluesky or other; `pay` = buyers can pay / DM here), booth_number, hall, contact_prefs (jsonb, e.g. `{"email":{"value":"a@b.c","consent":true},"whatsapp":{...}}`), pickup_note, style_code (nullable text, max 40), style_overrides (jsonb, default `{}`), avatar_path (nullable text), find_us (nullable text, max 200), unique (booth_id, slug). `pickup_note` lives on members, not forms.
- **forms**: id, member_id (**unique, one form per member**), title, description, is_open, deadline, questions (jsonb), payment_modes (enum array), qris_path, paypal_link (unused), whatsapp_number, pickup_days (smallint array, subset of {1,2}). Old columns `social_pay_label` and `social_pay_link` still exist but are unused since 0005
- **products**: id, form_id, name, price, photo_path, category, sort, max_per_order, sold_out
- **orders**: id, form_id, order_code (LDR-XXXXXX), public_token (64 hex), buyer_name, buyer_email, buyer_whatsapp, answers (jsonb `{questionId: {question, answer}}`), items (jsonb snapshot `{product_id,name,price,quantity}`), total, pickup_day (0 = either day, 1, 2), payment_mode, status, picked_up, internal_note, created_at
- **payment_proofs**: order_id, file_path, sender_name, amount_sent, note, uploaded_at
- **order_events**: order_id, from_status, to_status, note_for_buyer, actor_id, created_at
- **email_log**: order_id, type, sent_at, result

Helpers: `is_owner()`, `owns_member(uuid)`, `owns_form(uuid)` (strict: only the member, used for writes), `owns_order(uuid)` (strict), `owns_form_path(text)` (strict), `owns_member_path(text)` (strict), and for owner reads `can_see_form(uuid)`, `can_see_order(uuid)`, `can_see_form_path(text)`. Triggers: `members_guard` (members cannot change booth_id, user_id, slug), `forms_guard` (cannot move a form), `forms_open_check` (cannot open a form unless a payment mode is set and each enabled mode has its data, plus booth number and hall; social mode needs at least one account in `members.social_links` with `pay` true; raises readable messages, SQLSTATE P0001).
Public views for buyers: `public_members`, `public_forms` (no payment details), `public_products`.
Grants (0003): members, forms, products full CRUD for `authenticated` (row rules limit writes to own rows; since 0010 the owner can only read, and no login can insert or delete members or booths); orders update only `status, picked_up, internal_note`; service role everything.
Storage buckets: `product-photos` (public, 2 MB), `qris-images` (public, 3 MB), `payment-proofs` (private, 5 MB), `member-backgrounds` (public, 2 MB), `member-avatars` (public, 1 MB). Paths start with the form id (`<form_id>/<file>`), except `member-backgrounds` and `member-avatars`, which start with the member id. Write policies use `owns_form_path(name)` and `owns_member_path(name)`; the owner may only read payment proofs (`can_see_form_path`). Images: webp, jpeg, png.

## Next: step 8 (testing and polish)
Plan (see the roadmap for the checklist): Almira and the members test the whole flow on phones; we fix bugs and polish, write the cleanup SQL (remove all test data including `member-avatars` and `member-backgrounds` files, re-add the owner and member accounts; members and owners are created from the SQL editor), then step 9 (template copy). Code starts only on "go code".

**Upload for step 8:** this file, the design doc, the roadmap, and only the files of whatever bug or screen is being fixed (ask for them when needed). Paste exact error messages and, for style problems, a phone screenshot and the member's style code.

**Migrations run on the dev database:** 0001 to 0005, 0007, 0008, 0009, 0010 (0006 is superseded by 0010).

**Still untested (check first):** step 7 and 7d to 7g on a phone: `/`, `/about/[slug]`, `/form/[slug]?preview=1`, an order page, `/admin/style`, profile photo upload and "find us" text in settings, an order with "Either day (undecided)" (order page, invoice, emails, admin order page, admin filter, CSV), settings without PayPal, `public/email-banner.png` and `public/email-logo.png` showing in a real email.

## Open items
- Is mid-January the app-ready date or the form close date?
- Before step 8 ends: run the wipe SQL, add the real accounts (files written in 8b). Step 9: template copy for other booths, plus the leftovers list in the roadmap (PayPal, unused CSS, Tenor GIFs, `lib/landing.ts`).
- Old social payment values (`social_pay_*`) are not migrated; re-add them as accounts in Settings.
- Email banner and logo file names and types are assumed (`.png`); change the constants in `lib/email/templates.ts` if not.
- Not built, maybe later: per-member fonts, member-picked patterns, themed invoice, profile photo on the form page, "either day" orders counted under a day filter.
