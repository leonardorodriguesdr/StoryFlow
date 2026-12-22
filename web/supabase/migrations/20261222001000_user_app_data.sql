create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_app_data enable row level security;
revoke all on table public.user_app_data from public, anon;
grant select, insert, update on table public.user_app_data to authenticated;

drop policy if exists user_app_data_select_own on public.user_app_data;
create policy user_app_data_select_own
  on public.user_app_data for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists user_app_data_insert_own on public.user_app_data;
create policy user_app_data_insert_own
  on public.user_app_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists user_app_data_update_own on public.user_app_data;
create policy user_app_data_update_own
  on public.user_app_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'storyflow-contracts',
  'storyflow-contracts',
  false,
  52428800,
  array['application/pdf', 'image/*', 'application/octet-stream']
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists storyflow_contracts_select_own on storage.objects;
create policy storyflow_contracts_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'storyflow-contracts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists storyflow_contracts_insert_own on storage.objects;
create policy storyflow_contracts_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'storyflow-contracts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists storyflow_contracts_update_own on storage.objects;
create policy storyflow_contracts_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'storyflow-contracts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'storyflow-contracts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists storyflow_contracts_delete_own on storage.objects;
create policy storyflow_contracts_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'storyflow-contracts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
