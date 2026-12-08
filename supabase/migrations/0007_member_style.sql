-- Step 7: per-member style code + per-token overrides + background image bucket.
alter table public.members
  add column if not exists style_code text,
  add column if not exists style_overrides jsonb not null default '{}'::jsonb;

alter table public.members drop constraint if exists members_style_code_len;
alter table public.members
  add constraint members_style_code_len check (style_code is null or char_length(style_code) <= 40);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-backgrounds', 'member-backgrounds', true, 2097152, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Paths look like <member_id>/<file>
create or replace function public.owns_member_path(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members m
    where m.id::text = (storage.foldername(p))[1]
      and (m.user_id = auth.uid() or public.is_owner())
  );
$$;
grant execute on function public.owns_member_path(text) to authenticated;

drop policy if exists "member bg select" on storage.objects;
drop policy if exists "member bg insert" on storage.objects;
drop policy if exists "member bg update" on storage.objects;
drop policy if exists "member bg delete" on storage.objects;
create policy "member bg select" on storage.objects for select to authenticated
  using (bucket_id = 'member-backgrounds' and public.owns_member_path(name));
create policy "member bg insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-backgrounds' and public.owns_member_path(name));
create policy "member bg update" on storage.objects for update to authenticated
  using (bucket_id = 'member-backgrounds' and public.owns_member_path(name));
create policy "member bg delete" on storage.objects for delete to authenticated
  using (bucket_id = 'member-backgrounds' and public.owns_member_path(name));
