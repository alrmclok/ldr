# LDR Pre-Order Form: Roadmap

Booth: **LDR (Lapak Dompet keRing)**
By Almira. Draft v3, 7 Dec 2026 (steps 1 and 2 built). Design doc: `ldr-preorder-design-v2.md`.

**Target:** live and tested by mid-January 2027 (assumed), with members testing the week before.
**Start:** around 7 Dec 2026. Code starts only when Almira says "go code".
**Progress:** steps 1-2 done and tested. Step 3 built on 7 Dec 2026 (testing).

## Build order

| Step | When | What |
|---|---|---|
| 1. Foundation | Week 1 | Project setup, Supabase tables and row rules, auth, default style, domain placeholder |
| 2. Public form + product picker | Week 1-2 | Routes, question rendering, menu-style picker (category tabs, card grid, stepper, search, total bar), order saving |
| 3. Payment and invoice | Week 2-3 | Payment screen (QRIS, PayPal, WhatsApp, social media DM), proof upload, success page, status page, printable invoice |
| 4. Admin | Week 3-4 | Orders table, detail page, approve / reject / cancel with notes, CSV export |
| 5. Emails | Week 4 | Provider setup, domain DNS (SPF/DKIM), the three email types |
| 6. Builder UI | Week 4-5 | Question editing, settings, product management with quick photo upload, open check, preview mode |
| 7. Styles + about pages | Week 5 | Style registry, first style, about page, landing page |
| 8. Testing and polish | Week 6 | Members try it, fix bugs, real device checks |

## Early checks (do before the step that needs them)

- **Email deliverability:** set up domain DNS and send test mails during week 1-2, not week 4.
- **PayPal and rupiah:** confirm before step 3. Skip PayPal if every member uses QRIS or WhatsApp.
- **Image size:** decide the compression and max size for product photos before step 2, so the menu stays fast.
- **Product lists:** collect each member's list before step 8 (one member sends theirs later).

## Done means

- A buyer can open a member's form on a phone, pick items from the menu, check out, pay, and get an invoice and status link.
- A member can review, approve, reject or cancel with a note, and export CSV.
- Emails arrive in the inbox, not spam.
- Members tested the whole flow on their own phones.

## Open items

- Is mid-January the app-ready date or the form close date?
- Final domain: `ldr.alrm.my.id`?
- Is PayPal needed at all?
