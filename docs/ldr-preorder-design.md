# LDR Pre-Order Form: Design Doc

Booth: **LDR (Lapak Dompet keRing)**
By Almira. Draft v3, 7 Dec 2026. Code started (steps 1 and 2 built).

**Changes in v3:** social media belongs to the member (boother), not the buyer form. A member can offer "pay via social media (DM)" as a payment mode next to WhatsApp, QRIS and PayPal. The buyer social media question and order column are removed.
Roadmap lives in a separate file: `ldr-preorder-roadmap.md`.

## 1. Overview

A pre-order form app for a friend's booth at Comifuro 24 (15-16 May 2027). One booth, around 5 members (could be fewer or more). Each member has their own pre-order form and about page. Buyers pre-order merch, pay in-app (QRIS or PayPal), through WhatsApp, or by messaging the member on social media, and pick up at the booth during the event.

Stack: Next.js on Vercel, Supabase (database, auth, storage). Domain: `ldr.alrm.my.id` (assumed from the booth name, added as a CNAME at Mascitra DNS).

Language: English. Mobile-first, since most buyers open it from a phone.

## 2. Scope

**In v1**
- Public form page per member: Google-Form-like questions plus a menu-style product picker
- Checkout with payment mode choice, payment proof upload, invoice, live status link
- Member admin: orders list, approve / reject / cancel with note, CSV export
- Form builder: add, edit, reorder, duplicate, delete questions; required toggle
- Owner account that sees everything
- Preview mode
- Emails: order placed, approved, rejected, cancelled
- Style codes (hardcoded themes per booth)
- About page per member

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
| Owner (Almira) | Everything a member can do, for all members; create member accounts and forms |

Member accounts are created by the owner by hand (Supabase Auth, email + password). No public signup. Access is enforced in the database with row rules: a member can only read and write rows tied to their own member id; the owner role bypasses this.

## 4. Pages

| Route | Purpose |
|---|---|
| `/` | Booth landing page: list of members with links to their about and form pages |
| `/about/[name]` | Member's page: bio, social links, product highlights, booth number and hall |
| `/form/[name]` | The pre-order form |
| `/order/[token]` | Order status page and invoice (secret token, not the order id) |
| `/admin` | Member dashboard: orders, forms, settings |
| `/admin/forms/[id]` | Form builder |
| `/admin/orders/[id]` | Order detail: items, proof, answers, actions |
| `/admin/login` | Login |

`[name]` is the member's name (a slug). Closed forms still show a friendly "this form is closed" page.

## 5. Buyer flow

1. Open `/form/[name]`. If closed (manually or by deadline), show the closed page.
2. Fill the questions (required buyer name and email, optional WhatsApp, pickup day, extra questions the member added).
3. Product picker (menu style, see section 7). Sticky total bar.
4. Check out: if the member offers more than one payment mode, the buyer picks one. The order is saved right here as **Awaiting payment**. The time of this step is the order time.
5. Payment screen:
   - **In-app (QRIS or PayPal):** show the member's QRIS image or PayPal link and the exact total to send. Then show: sender name (optional), amount sent (typed by buyer, as a double check), payment proof image, optional note.
   - **WhatsApp:** no proof step. Show a "Pay via WhatsApp" button (wa.me link with order code and total prefilled).
   - **Social media:** no proof step, same idea as WhatsApp. Show the member's social media name with a link, the total, and the order code with a copy button, so the buyer can send it by DM.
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
- Settings: contact channels with consent toggles (email, WhatsApp, social media), booth number and hall, payment setup, pickup days, about page.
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

**Conventions, not app logic:**
- "PO only", freebies and similar are plain wording in the product name or a form note.
- A linked keychain per gang is one product row per gang.
- Variants: add another product row. No variant system in v1.

**Form settings**
- Open / closed toggle (manual).
- Optional deadline. The deadline only controls whether the form accepts new orders. Approving or rejecting is allowed any time.
- Available pickup days per form (Day 1, Day 2, or both).
- Payment modes: WhatsApp, social media DM, in-app QRIS and/or PayPal, any combination. If more than one is enabled the buyer chooses.
- Pickup note shown on the invoice, for example who hands over the merch.

**Open check:** a form cannot be opened until the member's payment setup is complete (QRIS image, PayPal link, WhatsApp number, or social media name and link for each enabled mode, plus booth number and hall).

## 8. Statuses

One order status, plus tags:

| Status | Meaning |
|---|---|
| Awaiting payment | Checked out, no proof yet (or paying by WhatsApp or social media). Does not auto-expire. |
| Pending review | Proof uploaded, waiting for the member |
| Approved | Member confirmed the order |
| Rejected | Member declined it, with a note |
| Cancelled | Cancelled after the fact, for example a refund request |

Tags: payment mode (QRIS, PayPal, **Payment at WhatsApp**, or **Payment via social media**), picked up (yes/no).

Order time = the moment of checkout. If the form was open at that moment, the order counts, even if it closes right after. Payment proof can still be added later through the status link.

## 9. Data model

- **booths**: id, name, slug, style_code
- **members**: id, booth_id, user_id, name, slug, bio, social links, booth number, hall, contact preferences (email, WhatsApp, other, each with consent flag), pickup note
- **forms**: id, member_id, title, description, is_open, deadline (nullable), questions (JSON), payment modes, QRIS image path, PayPal link, WhatsApp number, social pay label, social pay link, available pickup days
- **products**: id, form_id, name, price, photo path, category, sort, max_per_order, sold_out
- **orders**: id, form_id, order_code, public_token, buyer name, buyer email, buyer WhatsApp (optional), answers (JSON), items snapshot (name, price, quantity at order time), total, pickup day, payment mode, status, picked_up, internal note, created_at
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

No reminder emails in v1. Emails go to a member only through channels they consented to.

Setup note: sending from the custom domain needs SPF/DKIM records at Mascitra DNS. Test this early so mails do not land in spam.

## 11. Styles (style codes)

- A style is one small file in the code, identified by a text code such as `sixseven`. It holds design tokens: colors, fonts, corner radius, background, button look.
- The booth (or form) saves only the code text. In the builder the member types a code and applies it.
- Unknown code falls back to the default style, so nothing breaks.
- Styles are per booth by default so all members match. A per-member override is possible later.
- New styles are added in code when a booth asks, so nothing is stored in Supabase.
- Tokens only, so every style works with every question type. Tokens also theme the menu cards, category tabs, stepper and total bar.

## 12. Security and privacy

- Status link uses a long random token, never a guessable order id.
- Payment proofs go to a private Supabase storage bucket, readable only by the owning member and the owner. Limit file size (a few MB) and type (images only).
- Spam protection on the public form: hidden honeypot field, rate limiting by IP.
- Server decides whether the form is open, using the server clock, not the buyer's device.
- Buyer contact details are visible only to that member and the owner. Only collect the channels the buyer chose.
- No card details are ever collected.

## 13. Risks and watch-outs

- **PayPal and currency:** prices are in rupiah, but PayPal may not accept rupiah. Check this before building the PayPal step; it may need a USD price or a conversion rate per form.
- **Low stock:** one member has only 3-5 of each item. Without stock limits, buyers could order more than exists. A cheap v1 option is the per-product max per order plus the sold-out toggle.
- **WhatsApp and social media payments have no proof in the system.** The member's approval is the only record, so use the internal note.
- **Email deliverability** is the most likely late surprise. Test early.
- **Handover by friends:** one member can only attend Day 1 and may have friends hand over merch. The pickup note on the invoice covers this.
- **Photo-heavy menu:** 25+ product photos per member means image size matters. Resize or compress on upload so the menu loads fast on mobile data.
- **Scope creep:** every extra feature in the builder risks the deadline. Hold the line on the v1 list.

## 14. Open questions

- Final product lists per member (one member will send theirs later)
- Whether the mid-January target is the app-ready date or the form close date
- Whether PayPal is needed at all, since one member plans WhatsApp payment only
- Confirm the domain: `ldr.alrm.my.id` or another subdomain
- Social media payment stores one name and link per form (for example Instagram). Do members need more than one platform?
