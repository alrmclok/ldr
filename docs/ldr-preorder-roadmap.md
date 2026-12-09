# LDR Pre-Order Form: Roadmap

Booth: **LDR (Lapak Dompet keRing)**
By Almira. Draft v9, 9 Dec 2026 (steps 1 to 7, 7d to 7g and 8a built). Design doc: `ldr-preorder-design.md`. New chats start from `ldr-handoff.md`.

**Target:** live and tested by mid-January 2027 (assumed), with members testing the week before.
**Code starts only when Almira says "go code".**

## Progress

| Step | Status |
|---|---|
| 1. Foundation | Done, tested |
| 2. Public form + product picker | Done, tested |
| 3. Payment and invoice | Done, tested |
| 4. Admin (orders, decisions, CSV) | Done, tested |
| 5. Emails (Resend) | Done, tested (domain verified, Gmail delivery test and DMARC done) |
| 6a. Settings and payment setup | Done, tested (with social accounts) |
| 6b. Product management and photos | Done, tested |
| 6c. Question editor, preview, create form | Built, testing |
| 7. Styles, about page, landing, member style | Built (7, 7b, 7c), testing |
| 7d. Admin home link, member profile photo, "find us" text | Built, migration 0008 run, testing |
| 7e. Wikipedia-style `/about/[name]` (`components/wiki.tsx`), landing avatar fix | Built, testing |
| 7f. Pickup "either day (undecided)", PayPal removed | Built, migration 0009 run, testing |
| 7g. CSV and admin list know the either-day option, docs v8 | Built, testing |
| 8a. Owner is view only (migration 0010, `getEditContext`, owner pages and buttons hidden, actions refuse) | Built, 0010 run, testing |
| 8b. Build error fixed (settings form state type), cleanup SQL written in `supabase/maintenance/` | Built, wipe not run yet |
| 8. Testing and polish | Next (new chat) |
| 9. Template copy for other booths | Planned, after step 8 |

## Step 6 split

| Part | What |
|---|---|
| 6a | Settings page: booth and profile, social accounts (several, each can be ticked for payment), contact channels with consent toggles, form settings (title, open/closed, deadline, pickup days), payment setup (modes, QRIS upload, WhatsApp number), open check messages. One Save button |
| 6b | Products: add many at once from photos, edit, new photo, sold-out, delete, move products and categories, compression in the browser |
| 6c | Question editor (add, edit, reorder, duplicate, delete, required) and preview mode |

## Step 7 split (built)

| Part | What |
|---|---|
| 7 | `frutiger-aero` style and new tokens, landing `/`, `/about/[name]`, per-member style (preset, per-token colours, corners, background image) at `/admin/style`, migration `0007_member_style.sql` |
| 7b | Form and order pages use the member's style (`ThemedShell`) |
| 7c | Home link on form and order pages, "Page style" button on the settings page, email banner and logo |
| 7d | "Home" link in the admin header; "Public profile" card on the settings page (profile photo, free-text "where to find us"); `0008_member_profile.sql` |
| 7e | `/about/[name]` as a Wikipedia-style article; shared frame in `components/wiki.tsx`; landing banners read the photo from the right bucket |
| 7f | Pickup day `0` = "Either day (undecided)" (form, order page, invoice, emails, admin order page); PayPal removed from settings; `0009_pickup_either_no_paypal.sql` |
| 7g | CSV export and the admin orders list (filter and tags) show the either-day option; docs v8 |

## Step 8: testing and polish (proposed checklist)

- **Roles (8a):** run `0010`; re-run the `pg_policies` query (only the three `can_see_*` reads and `members_read` may mention the owner); a member edits own settings, products, questions, style and orders; a member cannot see or change another member's data; an owner-only login sees all orders, details and CSV but has no Products or Settings links, no buttons, and typing `/admin/settings`, `/admin/products` or a form's questions URL shows a view-only note; a member can create their own form with the button

- Buyer flow on real phones for every payment mode (QRIS, WhatsApp, social), including closing the tab and coming back through the status link
- Either-day pickup: place an order with it, check the order page, invoice, both emails, the admin order page, the admin filter and the CSV
- Admin: approve, reject, cancel with notes, mark picked up, CSV; owner view of all members
- Emails: banner and logo show (from the deployed site), approved email wording for either day
- Profile photo upload on a phone (camera photo, large file), photo shows on `/` and `/about/[name]`; "find us" text on the about page
- Styles: each member's form on a phone with their style and background image; text readable; preview mode; closed form and deadline
- `/` and `/about/[name]` on a phone (wiki pages: table widths, long names, no photo, no products)
- Settings open check, question editor, products with many photos on mobile data
- Fix what members find, then run the cleanup SQL and re-add accounts

## Cleanup SQL (written during step 8, run before launch)

One script that removes all test data (orders, proofs, events, email log, test members and forms, owners and auth accounts; storage files are removed by hand in the dashboard: `member-avatars`, `member-backgrounds`, `product-photos`, `qris-images`, `payment-proofs`), plus a short guide to add the accounts again from the SQL editor: member logins with a row in `members` (the member then makes their own form and enters their data by hand) and the owner login with a row in `owners` (view only; a leader who also sells gets two logins). Written 9 Dec (8b): `check-data.sql` (read only counts), `wipe-all-test-data.sql`, `add-accounts.sql` and `wipe-orders-only.sql` in `supabase/maintenance/`. Plan: run the full wipe once, add the real accounts, members enter their data by hand; the orders-only wipe is for removing test orders right before launch.

## Step 9: template copy

Make a clean copy of the app for other booths (one deployment per booth):
- wipe-data SQL (from the cleanup script) and a `bootstrap.sql` with placeholders (booth name, slug, style code, owner email)
- generalise the LDR-specific bits once: `lib/site.ts`, `lib/landing.ts` (event date), the wiki-style landing text and the two Tenor GIF URLs in `app/page.tsx`, domain and `EMAIL_FROM`, default style, event dates in labels, the `ldr` slug in 0002, dev seed
- remove PayPal leftovers (enum value, `paypal_link` column, `PaymentMode` type, labels, the PayPal branch in `payment-card.tsx`) and unused CSS (`.landing`, `.sticker`, `.marker`, `.marquee-track` in `globals.css`)
- a short checklist for starting a new booth (Supabase project, migrations, Vercel, domain, Resend, owner account)
- check Supabase and Resend free plan limits first

## Early checks

- **Email images:** confirm `public/email-banner.png` and `public/email-logo.png` exist (PNG or JPG, under about 100 KB). Test from the deployed site, not localhost.
- **Product lists:** collect each member's list before step 8 (one member sends theirs later). Members can add products themselves in `/admin/products`.

## Done means

- A buyer can open a member's form on a phone, pick items from the menu, check out, pay, and get an invoice and status link.
- A member can review, approve, reject or cancel with a note, and export CSV.
- Emails arrive in the inbox, not spam.
- Members set up their own form, products and payment details without the owner touching SQL.
- Members tested the whole flow on their own phones.
- Each member's form and order pages look like their chosen style, and text stays readable.

## Open items

- Is mid-January the app-ready date or the form close date?
- Members and owners need to agree to the login-email, owner view (including buyer details) and developer-access wording before accounts are re-added.
- Members create their own form with a button (done in 6c). If it fails for a member, run `0006_member_create_form.sql`.
- Resolved: PayPal is dropped (7f). Owner is view only (8a).
