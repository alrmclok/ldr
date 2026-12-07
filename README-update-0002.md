# Update 7 Dec: social media, style, order error

1. Copy these files over your project (overwrite).
2. Supabase SQL Editor: run supabase/migrations/0002_social_pay.sql
   (the last statement shows the booth row, it should say style_code = sage-dots).
3. Check .env.local: SUPABASE_SECRET_KEY must be the secret key (sb_secret_...) or the
   legacy service_role key, NOT the publishable/anon key. Then stop and restart npm run dev
   (env files are only read at start).
4. Open /form/keju?style=sage-dots to preview the style without the database.
5. Place an order again. If it still fails, the red message now shows the real database error.
