# LDR Pre-Order Form: Design Doc

Booth: **LDR (Lapak Dompet keRing)**
By Almira. Draft v9, 9 Dec 2026. Code started (steps 1 to 7, 7d to 7g and 8a built).

**Changes in v9:** the owner is now the booth leader and a **view-only** role (Almira is the developer, not the owner). Only a member's own login can write: edit settings, products, questions and style, create their own form, approve, reject or cancel their orders, mark picked up, write notes. The owner sees every member's orders, order details (buyer details, proofs, notes, history) and the CSV, and nothing else: no Settings or Products pages, no buttons. This is enforced in the database (migration `0010_owner_read_only.sql`: strict `owns_form`, `owns_member_path`; new `can_see_form`, `can_see_order`, `can_see_form_path` for reads; no owner write on members, forms, products, orders, booths or storage) and repeated in the server actions. Members, owners and booths are created from the SQL editor only. A booth leader who also sells uses two logins: a member login and an owner login (the owner login has no form, gets no emails, and may use a plus-address or fake email). Order and notification emails go to the contact email a member sets in Settings (with consent), not to the login email.

**Changes in v8:** PayPal is dropped (hidden from settings, removed from forms by migration 0009; the enum value and column stay). Pickup day can be `0` = "Either day (undecided)" when the form offers both days: the buyer sorts the day out with the booth outside the app (section 5, 9). Members have a profile photo (bucket `member-avatars`) and a free-text "where to find us" line, both set in a "Public profile" card on the settings page. `/about/[name]` is now a Wikipedia-style article (fixed look, not member-styled); `/` is Almira's own Wikipedia-style joke page. CSV and the admin orders list show the either-day option. Email deliverability test and DMARC are done.

**Changes in v7:** step 7 built. New style `frutiger-aero` (glass cards, glossy buttons, bubbles) with three new optional style tokens. Each member can pick a style preset, override single colours and the corner roundness, and add a background image (section 11); edited at `/admin/style`, opened from a "Page style" button on the settings page. The booth landing page `/` and the member page `/about/[name]` are built. Public form and order pages use the member's style. Form and order pages have a home link. Emails show a banner (3:1) and a logo (1:1) from `/public`.

**Changes in v6:** question editor built (6c) at `/admin/forms/[id]`: add, edit, reorder, duplicate, delete, required; built-in questions can be renamed but not removed; choice questions have an option editor. Preview mode: `/form/[name]?preview=1` for the logged-in member or owner, works even when the form is closed, never saves an order. Each member creates their own form with a button (since v9 only the member can). A small tab bar links Settings, Products and Questions.

**Changes in v5:** settings page built (6a): one Save for profile, contact channels, form settings and payment; QRIS uploads straight away. Social media is now a list of accounts per member (Instagram, X / Twitter, TikTok, Facebook, Threads, Bluesky, Other), each with a "buyers can pay / DM me here" tick. Social payment shows every ticked account to the buyer. The single social payment name and link on the form is gone. Product management built (6b, section 7). Step 9 added: a clean template copy for other booths (section 15).

**Changes in v4:** admin built (mobile-first card list, desktop table, CSV per form and for all). Emails use Resend through its REST API, domain `ldr.alrm.my.id` verified. `ldr.alrm.my.id` is the main address; `lapakdompetkering.alrm.my.id` redirects to it. Builder (step 6) is split into 6a settings and payment setup, 6b products and photos, 6c question editor and preview.

**Changes in v3:** social media belongs to the member (boother), not the buyer form. A member can offer "pay via social media (DM)" as a payment mode next to WhatsApp, QRIS and PayPal. The buyer social media question and order column are removed.
Roadmap lives in a separate file: `ldr-preorder-roadmap.md`.

## 1. Overview

A pre-order form app for a friend's booth at Comifuro 24 (15-16 May 2027). One booth, around 5 members (could be fewer or more). Each member has their own pre-order form and about page. Buyers pre-order merch, pay in-app (QRIS), through WhatsApp, or by messaging the member on social media, and pick up at the booth during the event.

Stack: Next.js on Vercel, Supabase (database, auth, storage). Email: Resend. Domain: `ldr.alrm.my.id` is the main address (DNS at Mascitra). `lapakdompetkering.alrm.my.id` is added in Vercel and redirects to it (308).

Language: English. Mobile-first, since most buyers open it from a phone.

## 2. Scope

**In v1**
- Public form page per member: Google-Form-like questions plus a menu-style product picker
- Checkout with payment mode choice, payment proof upload, invoice, live status link
- Member admin: orders list, approve / reject / cancel with note, CSV export
- Form builder: add, edit, reorder, duplicate, delete questions; required toggle
- Owner account (view only) that sees every member's orders
- Preview mode
- Emails: order placed, approved, rejected, cancelled
- Style codes (hardcoded presets) plus per-member colour overrides, corner choice and background image
- About page per member (with profile photo) and a booth landing page

**Later (must not block publishing)**
- Per-product stock limits and auto sold-out
- Variants (for now: add another product row)
- Conditional logic, multi-page forms
- Shipping
- More payment options (bank transfer)
- Preset reply notes in more languages

**Never**
- A drag-and-drop JotForm clone, in-app payment processing

## 3. Roles and access

| Role | Can do |
|---|---|
| Buyer (no account) | Fill a form, place an order, open their order via the secret status link |
| Member | Log in, edit their own forms, products, payment setup, about page; see and manage only their own orders |
| Owner (booth leader) | View only: every member's orders, order details and CSV. Cannot edit or approve anything. A leader who also sells has a separate member login |
| Developer (Almira) | Not an app role. Creates members and owners in the SQL editor and has technical access through Supabase and Vercel. For debugging uses a fake member account, or a member's own login after asking |

Member and owner accounts are created by the developer by hand (Supabase Auth, email + password, then a row in `members` or `owners` from the SQL editor). No public signup. Access is enforced in the database with row rules: a member can only read and write rows tied to their own member id; the owner role can only read.

## 4. Pages

| Route | Purpose |
|---|---|
| `/` | Booth landing page (Wikipedia-style joke page): list of members with links to their about and form pages |
| `/about/[name]` | Member's page as a Wikipedia-style article: profile photo, bio, "found at" text, pre-order status, pickup days, product highlights, pickup note, social links as external links |
| `/form/[name]` | The pre-order form |
| `/order/[token]` | Order status page and invoice (secret token, not the order id) |
| `/admin` | Member dashboard: orders |
| `/admin/settings` | Profile, social accounts, contact channels, form settings, payment setup (members only; owner logins see a view-only note) |
| `/admin/forms/[id]` | Question editor and link to preview (own form only; the owner sees a read-only list) |
| `/admin/products` | Product management: add, edit, photos, categories, order (members only; owner logins see a view-only note) |
| `/admin/style` | Page style: preset, colour overrides, corners, background image, live preview (own member only; button on the settings page) |
| `/admin/orders/[id]` | Order detail: items, proof, answers, actions (actions only for the form's own member; the owner sees the same details without buttons) |
| `/admin/login` | Login |

`[name]` is the member's name (a slug). Closed forms still show a friendly "this form is closed" page.

## 5. Buyer flow

1. Open `/form/[name]`. If closed (manually or by deadline), show the closed page.
2. Fill the questions (required buyer name and email, optional WhatsApp, pickup day (Day 1, Day 2, or "Either day (undecided)" when both days are offered), extra questions the member added).
3. Product picker (menu style, see section 7). Sticky total bar.
4. Check out: if the member offers more than one payment mode, the buyer picks one. The order is saved right here as **Awaiting payment**. The time of this step is the order time.
5. Payment screen:
   - **In-app (QRIS):** show the member's QRIS image and the exact total to send. Then show: sender name (optional), amount sent (typed by buyer, as a double check), payment proof image, optional note.
   - **WhatsApp:** no proof step. Show a "Pay via WhatsApp" button (wa.me link with order code and total prefilled).
   - **Social media:** no proof step, same idea as WhatsApp. Show every social account the member ticked for payment, each with a link, plus the total and a copy button for a ready message with the order code, so the buyer can send it by DM.
6. Success screen: order code, downloadable invoice (printable page, "Save as PDF" from the browser), and the live status link.
7. Optional: a button to send the order details to the member over WhatsApp (wa.me). Pressing it is the buyer's consent to be contacted there.

A buyer who closes the tab can come back through the status link to finish paying. Orders are final once submitted: no edit, no cancel by the buyer. Refunds are handled by the member (see statuses).

## 6. Member admin

- Orders table: order code, buyer, items, total, pickup day, payment mode tag, status, time. Filters: status, pickup day, payment mode, "pending for a while".
- Order detail: items, answers, payment proof image, amount sent with a mismatch warning when it differs from the total, buyer contact (only the channels the buyer gave).
- Actions: **Approve**, **Reject**, **Cancel (refund)**, each with an optional note and quick preset notes. Works on any status, including Awaiting payment.
- Internal note field, for example "paid via WA, checked on [date]".
- Mark as picked up (useful as a checklist at the event).
- CSV export per form.
- Settings: social media accounts (several, each can be ticked for payment), contact channels with consent toggles (email, WhatsApp, social media), booth number and hall, payment setup, pickup days, about page.
- Preview mode: try the form as a buyer. Preview orders are never saved.

## 7. Form builder and product picker

Each form stores its questions as a list (JSON) in Supabase. The public page reads the list and draws it, so editing questions never needs a code change.

**Question types:** short text, paragraph, number, dropdown, multiple choice, checkboxes, product picker.

**Built-in fields (not removable):** buyer name, buyer email, pickup day, product picker (at least one product).

**Builder actions:** add, edit title and help text, reorder, duplicate, delete, required toggle.

### Product picker: menu style, always (new in v2)

One layout for every form, no auto-switching. The personal questions stay Google-Form-like; only the picker looks like a GoFood/Gacoan menu.

- Category tabs at the top, scrolling sideways and highlighting as you scroll. One category per fandom or product type (for example TBM, ENNEAHUMANS, NULLSCAPE, or Keychain, Pin, Sticker).
- 2-column grid of cards: photo, name, price.
- "Tambah" button turns into a **- 1 +** stepper after the first tap.
- Search icon for long lists (Keju has 25+ items; search is in v1).
- Sticky total bar at the bottom, like a cart bar.
- Placeholder image for products without a photo.
- Quick photo upload in the builder, since about 25 photos may be added at once.
- Optional max per order and sold-out toggle per product (sold-out cards are greyed out).

**Product rows:** name, price, photo, category, sort order, optional max per order, sold-out toggle.

**Product management (built, 6b):** `/admin/products`.
- Add products by picking many photos at once: each photo becomes a draft row (name guessed from the file name) with price, category, optional max per order and sold-out. One button saves them all. Photos are compressed in the browser before upload (about 100-200 KB each).
- Each saved product can be edited, given a new photo, marked sold out or back in stock, moved up or down, or deleted (with a confirm step). Deleting does not change old orders, because orders keep their own copy of name and price.
- Categories are plain text, picked from existing ones or typed. Category order follows the first product of each category, and the page can move a whole category up or down. Sort is renumbered 10, 20, 30... after every change.

**Conventions, not app logic:**
- "PO only", freebies and similar are plain wording in the product name or a form note.
- A linked keychain per gang is one product row per gang.
- Variants: add another product row. No variant system in v1.

**Form settings**
- Open / closed toggle (manual).
- Optional deadline. The deadline only controls whether the form accepts new orders. Approving or rejecting is allowed any time.
- Available pickup days per form (Day 1, Day 2, or both). When both are on, buyers also get "Either day (undecided)".
- Payment modes: WhatsApp, social media DM, in-app QRIS, any combination. If more than one is enabled the buyer chooses.
- Pickup note shown on the invoice, for example who hands over the merch.

**Open check:** a form cannot be opened until the member's payment setup is complete (QRIS image, WhatsApp number, or at least one social account ticked for payment, for each enabled mode, plus booth number and hall).

## 8. Statuses

One order status, plus tags:

| Status | Meaning |
|---|---|
| Awaiting payment | Checked out, no proof yet (or paying by WhatsApp or social media). Does not auto-expire. |
| Pending review | Proof uploaded, waiting for the member |
| Approved | Member confirmed the order |
| Rejected | Member declined it, with a note |
| Cancelled | Cancelled after the fact, for example a refund request |

Tags: payment mode (QRIS, **Payment at WhatsApp**, or **Payment via social media**), picked up (yes/no).

Order time = the moment of checkout. If the form was open at that moment, the order counts, even if it closes right after. Payment proof can still be added later through the status link.

## 9. Data model

- **booths**: id, name, slug, style_code
- **members**: id, booth_id, user_id, name, slug, bio, social links (several accounts, each with platform, handle, link and a "buyers can pay here" flag), booth number, hall, contact preferences (email, WhatsApp, other, each with consent flag), pickup note, profile photo path (`avatar_path`), free-text "find us" line (`find_us`, up to 200 characters, empty means show hall and booth number), style code (nullable, empty means use the booth's), style overrides (JSON of checked values only)
- **forms**: id, member_id, title, description, is_open, deadline (nullable), questions (JSON), payment modes, QRIS image path, PayPal link (unused since PayPal was dropped), WhatsApp number, available pickup days
- **products**: id, form_id, name, price, photo path, category, sort, max_per_order, sold_out
- **orders**: id, form_id, order_code, public_token, buyer name, buyer email, buyer WhatsApp (optional), answers (JSON), items snapshot (name, price, quantity at order time), total, pickup day (1, 2, or 0 = either day, undecided), payment mode, status, picked_up, internal note, created_at
- **payment_proofs**: id, order_id, file path, sender name, amount sent, note, uploaded_at
- **order_events**: id, order_id, status change, note shown to buyer, who, time
- **email_log**: id, order_id, type, sent_at, result

The items snapshot keeps invoices correct even if a product price changes later.

## 10. Emails

Email is the first-pick channel; WhatsApp is optional.

| Trigger | To | Content |
|---|---|---|
| Order placed | Buyer | Invoice summary, order code, status link |
| Order placed | Member | New order notification, link to admin order |
| Approved / Rejected / Cancelled | Buyer | New status, member's note, status link |

Every email has the booth banner (`public/email-banner.png`, 3:1) at the top of the card and the logo (`public/email-logo.png`, 1:1) at the bottom, loaded by absolute URL from `NEXT_PUBLIC_SITE_URL`. Use PNG or JPG, never SVG (Gmail blocks it).

No reminder emails in v1. Emails go to a member only through channels they consented to.

Setup note: sending from the custom domain needs SPF/DKIM records at Mascitra DNS. Domain is verified; delivery test and DMARC are done.

## 11. Styles (built, step 7)

Three layers, from simple to custom:

1. **Preset (style code).** A preset is one small file in `lib/styles/` identified by a text code (`default`, `sage-dots`, `frutiger-aero`). It holds design tokens: colours, corner radius, optional background pattern, and optional effects (`surfaceFilter` for glass cards, `shadow`, `primaryImage` for glossy buttons). Unknown code falls back to default. New presets are added in code when a booth asks.
2. **Per-token overrides (per member).** On top of the preset a member can change single colours (buttons, button text, page background, cards, text, secondary text, card borders, category bars, category bar text; each has Reset) and pick the corner roundness (sharp, soft, round, pill). Everything not changed comes from the preset.
3. **Background image (per member).** One image behind the page, compressed in the browser to webp (about 300 KB), shown on a fixed layer with an adjustable light or dark overlay. Cards stay solid so text stays readable. A background image replaces the preset's pattern.

Rules:
- The member's style code wins over the booth's; the booth's `style_code` is the default for members without one.
- Only checked values are stored in `members.style_overrides` (zod schema in `lib/styles/overrides.ts`).
- The editor warns when text and background contrast is under 4.5 (hex colours only) and when a background image is set.
- Public pages that use it: form and order status page. The landing page and the about page have their own fixed Wikipedia-style looks. The invoice stays plain (printable). The admin uses the default tokens.
- Not built (maybe later): per-member fonts, patterns picked by the member (dots, stripes), a live "apply to the whole booth" button.

## 12. Security and privacy

- Status link uses a long random token, never a guessable order id.
- Payment proofs go to a private Supabase storage bucket, readable only by the owning member and the owner (view only). Limit file size (a few MB) and type (images only).
- Spam protection on the public form: hidden honeypot field, rate limiting by IP.
- Server decides whether the form is open, using the server clock, not the buyer's device.
- Buyer contact details are visible only to that member and the owner (view only). Members should be told this, and that the developer has technical access. Only collect the channels the buyer chose.
- Background images: public bucket `member-backgrounds`, 2 MB, images only, path starts with the member id; only that member can write. Style overrides are stored as checked values only (hex colours, a corner choice, an image path), never raw CSS.
- Profile photos: public bucket `member-avatars`, 1 MB, images only, path starts with the member id; only that member can write. The browser crops to a square and shrinks to 512 px before upload.
- No card details are ever collected.

## 13. Risks and watch-outs

- **PayPal:** dropped (Dec 2026), so the rupiah question is gone.
- **Low stock:** one member has only 3-5 of each item. Without stock limits, buyers could order more than exists. A cheap v1 option is the per-product max per order plus the sold-out toggle.
- **WhatsApp and social media payments have no proof in the system.** The member's approval is the only record, so use the internal note.
- **Email deliverability** is the most likely late surprise. Test early.
- **Handover by friends:** one member can only attend Day 1 and may have friends hand over merch. The pickup note on the invoice covers this.
- **Photo-heavy menu:** 25+ product photos per member means image size matters. Resize or compress on upload so the menu loads fast on mobile data.
- **Scope creep:** every extra feature in the builder risks the deadline. Hold the line on the v1 list.

## 14. Open questions

- Final product lists per member (one member will send theirs later)
- Whether the mid-January target is the app-ready date or the form close date
- Resolved in v8: PayPal is not needed and was removed.
- Resolved in v5: members can add several social accounts, and tick any of them for payment.
- Email images: file names are assumed to be `email-banner.png` and `email-logo.png` (change the two constants in `lib/email/templates.ts` if not).

## 15. Reuse for other booths (step 9)

Plan: one copy of the app per booth (own Vercel project, own Supabase project, own domain and email sender), made from a clean template. This keeps booths isolated and avoids multi-tenant rules.

- **Wipe data:** one SQL script removes orders, proofs, events, email log, test uploads, test members and forms.
- **Bootstrap:** a small SQL file with placeholders (booth name, slug, style code, owner email) creates the booth row and links the owner (a view-only login).
- **Migrations** run as they are on a fresh Supabase project.
- **LDR-specific bits to generalise once:** `lib/site.ts` wording, domain and `EMAIL_FROM` env vars, the `sage-dots` and `frutiger-aero` styles and the default style code, the email banner and logo files in `/public`, event dates in labels, the `ldr` slug in migration 0002 and `supabase/dev/seed-test-form.sql` (dev only).
- Rule while building: do not hardcode "LDR" in new code; use `lib/site.ts` or the booth row.
- Check Supabase and Resend free plan limits (projects, domains) before a second booth.
