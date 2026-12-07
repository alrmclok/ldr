# LDR Pre-Order Form: Roadmap

Booth: **LDR (Lapak Dompet keRing)**
By Almira. Draft v6, 7 Dec 2026 (steps 1 to 6 built). Design doc: `ldr-preorder-design.md`. New chats start from `ldr-handoff.md`.

**Target:** live and tested by mid-January 2027 (assumed), with members testing the week before.
**Code starts only when Almira says "go code".**

## Progress

| Step | Status |
|---|---|
| 1. Foundation | Done, tested |
| 2. Public form + product picker | Done, tested |
| 3. Payment and invoice | Done, tested |
| 4. Admin (orders, decisions, CSV) | Done, tested |
| 5. Emails (Resend) | Built. Domain verified. Delivery test pending (set EMAIL_FROM to the verified domain) |
| 6a. Settings and payment setup | Done, tested (with social accounts) |
| 6b. Product management and photos | Done, tested |
| 6c. Question editor, preview, create form | Built, testing |
| 7. Styles + about pages + landing | Next |
| Cleanup SQL | Planned, written just before step 8 |
| 8. Testing and polish | Not started |
| 9. Template copy for other booths | Planned, after step 8 |

## Step 6 split

| Part | What |
|---|---|
| 6a | Settings page: booth and profile, social accounts (several, each can be ticked for payment), contact channels with consent toggles, form settings (title, open/closed, deadline, pickup days), payment setup (modes, QRIS upload, PayPal link, WhatsApp number), open check messages. One Save button |
| 6b | Products: add many at once from photos, edit, new photo, sold-out, delete, move products and categories, compression in the browser |
| 6c | Question editor (add, edit, reorder, duplicate, delete, required) and preview mode |

## Before step 8: cleanup SQL

One script that removes all test data (orders, proofs, events, email log, test uploads, test members and forms), plus a short guide to add the owner and member accounts again. Written when we get there, not before.

## Step 9: template copy

Make a clean copy of the app for other booths (one deployment per booth):
- wipe-data SQL (from the cleanup script) and a `bootstrap.sql` with placeholders (booth name, slug, style code, owner email)
- generalise the LDR-specific bits once: `lib/site.ts`, domain and `EMAIL_FROM`, default style, event dates in labels, the `ldr` slug in 0002, dev seed
- a short checklist for starting a new booth (Supabase project, migrations, Vercel, domain, Resend, owner account)
- check Supabase and Resend free plan limits first

## Early checks

- **Email deliverability:** send a test to a Gmail, check it lands in the inbox. Add the DMARC TXT record (`_dmarc.ldr`, `v=DMARC1; p=none;`).
- **PayPal and rupiah:** confirm before relying on PayPal. Skip PayPal if every member uses QRIS or WhatsApp.
- **Product lists:** collect each member's list before step 8 (one member sends theirs later). Members can now add products themselves in `/admin/products`.

## Done means

- A buyer can open a member's form on a phone, pick items from the menu, check out, pay, and get an invoice and status link.
- A member can review, approve, reject or cancel with a note, and export CSV.
- Emails arrive in the inbox, not spam.
- Members set up their own form, products and payment details without the owner touching SQL.
- Members tested the whole flow on their own phones.

## Open items

- Is mid-January the app-ready date or the form close date?
- Is PayPal needed at all?
- Members create their own form with a button (done in 6c). If it fails for a member, run `0006_member_create_form.sql`.
