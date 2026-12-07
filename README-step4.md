# Step 4: Admin (orders)

No new packages. No SQL to run (the row rules and grants from 0001 and 0003 already allow everything here).

New or replaced files (copy over your project, same paths):

- app/admin/page.tsx (replaced: now the orders dashboard)
- app/admin/admin-header.tsx, app/admin/status-badge.tsx
- app/admin/orders/[id]/page.tsx, actions.ts, order-controls.tsx
- app/admin/export/route.ts (CSV)
- lib/admin/constants.ts, lib/admin/context.ts, lib/csv.ts

Uses the existing `logout` from app/admin/actions.ts.

Try it: log in as a member, open /admin, open an order, add a note, approve it, then check the buyer's /order/[token] page shows the note.
