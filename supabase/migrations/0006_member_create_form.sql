-- OPTIONAL. Run only if a member gets an error on "Create the form".
-- Lets a logged-in member insert the one form for their own member row.
drop policy if exists forms_member_insert on public.forms;
create policy forms_member_insert on public.forms
  for insert to authenticated
  with check (
    exists (select 1 from public.members m where m.id = member_id and m.user_id = auth.uid())
  );
