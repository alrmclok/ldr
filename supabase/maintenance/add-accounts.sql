-- add-accounts.sql
-- Run after wipe-all-test-data.sql. Needs the booth row to exist (the wipe keeps it).
--
-- 1. Supabase dashboard -> Authentication -> Users -> Add user -> Create new user.
--    Email + password, tick "Auto Confirm User". One user per login.
--    A booth leader who also sells needs TWO users: a member login and an owner login.
--    Trick: leader@gmail.com (member) and leader+owner@gmail.com (owner) reach the same inbox.
-- 2. Edit the email, name and slug below and run one block per account.
--    The slug is the lowercase name used in the links: /form/<slug> and /about/<slug>.
-- 3. A member logs in, then makes their own form with the button on the Settings page.

-- MEMBER (a seller; edits only their own data)
insert into public.members (booth_id, user_id, name, slug)
select (select id from public.booths limit 1), u.id, 'MEMBER NAME', 'member-slug'
from auth.users u
where u.email = 'member@example.com';

-- OWNER (view only; sees every member's orders; may use a plus-address or a fake email)
insert into public.owners (user_id)
select id from auth.users where email = 'owner@example.com';

-- CHECK: every login should show a member name, or is_owner = true, or both
select u.email, m.name as member, (o.user_id is not null) as is_owner
from auth.users u
left join public.members m on m.user_id = u.id
left join public.owners o on o.user_id = u.id
order by u.email;
