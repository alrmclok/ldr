# LDR pre-order form: step 1 (foundation)

## 1. Create the app
npx create-next-app@latest ldr-preorder
(answer with the defaults you listed: TypeScript, ESLint, Tailwind, no src/, App Router, Turbopack, Cache Components, alias @/*, AGENTS.md)

cd ldr-preorder
npm i @supabase/supabase-js @supabase/ssr server-only

## 2. Copy these files over the new project
- proxy.ts
- lib/ (site.ts, supabase/, styles/)
- app/ (globals.css, layout.tsx, page.tsx, admin/)
- .env.example -> copy to .env.local and fill in
Do not create middleware.ts. In Next 16 it is proxy.ts.

## 3. Supabase
1. New project (pick a region close to buyers, Singapore is the nearest).
2. SQL Editor: paste supabase/migrations/0001_foundation.sql and run.
3. Authentication > Users > Add user (your email + password).
4. Run the owner insert from the bottom comment of the SQL file.
5. Project Settings > API: copy URL, publishable key, secret key into .env.local.

## 4. Check it works
npm run dev
- http://localhost:3000 shows the placeholder landing page
- /admin redirects to /admin/login
- log in with your account: /admin shows your email and "Owner"
- wrong password shows an error

## 5. Deploy placeholder
Push to GitHub, import in Vercel, add the same env vars. The domain
(ldr.alrm.my.id) is added later as a CNAME at Mascitra DNS.
