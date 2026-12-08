-- Step 7d: member profile photo + free-text "where to find us".
alter table public.members
  add column if not exists avatar_path text,
  add column if not exists find_us text;

alter table public.members drop constraint if exists members_find_us_len;
alter table public.members
  add constraint members_find_us_len check (find_us is null or char_length(find_us) <= 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-avatars', 'member-avatars', true, 1048576, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Paths look like <member_id>/<file>; owns_member_path comes from 0007.
drop policy if exists "member avatar select" on storage.objects;
drop policy if exists "member avatar insert" on storage.objects;
drop policy if exists "member avatar update" on storage.objects;
drop policy if exists "member avatar delete" on storage.objects;
create policy "member avatar select" on storage.objects for select to authenticated
  using (bucket_id = 'member-avatars' and public.owns_member_path(name));
create policy "member avatar insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-avatars' and public.owns_member_path(name));
create policy "member avatar update" on storage.objects for update to authenticated
  using (bucket_id = 'member-avatars' and public.owns_member_path(name));
create policy "member avatar delete" on storage.objects for delete to authenticated
  using (bucket_id = 'member-avatars' and public.owns_member_path(name));
