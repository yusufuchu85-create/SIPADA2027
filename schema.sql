-- SIPANDA Online: jalankan seluruh isi file ini di Supabase SQL Editor.
-- Role/status tidak pernah diambil dari metadata pendaftaran yang dikirim browser.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  nip text,
  email text not null default '',
  phone text,
  region text,
  institution text,
  position text,
  role text not null default 'pengawas' check (role in ('super_admin','pengawas')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  rejection_reason text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'super_admin' and p.status = 'approved'
  );
$$;

create or replace function public.handle_new_sipanda_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, nip, email, phone, region, institution, position, role, status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name',''),
    nullif(new.raw_user_meta_data ->> 'nip',''),
    coalesce(new.email,''),
    nullif(new.raw_user_meta_data ->> 'phone',''),
    nullif(new.raw_user_meta_data ->> 'region',''),
    nullif(new.raw_user_meta_data ->> 'institution',''),
    nullif(new.raw_user_meta_data ->> 'position',''),
    'pengawas', 'pending'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_sipanda on auth.users;
create trigger on_auth_user_created_sipanda
  after insert on auth.users
  for each row execute procedure public.handle_new_sipanda_user();

-- Pengguna biasa tidak dapat mengubah role/status dirinya sendiri.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status
      or new.rejection_reason is distinct from old.rejection_reason
      or new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at)
     and not public.is_super_admin() then
    raise exception 'Perubahan role/status hanya boleh dilakukan Super Admin';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile_privileges on public.profiles;
create trigger protect_profile_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

alter table public.profiles enable row level security;
drop policy if exists "profile_select_self_or_superadmin" on public.profiles;
create policy "profile_select_self_or_superadmin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_super_admin());
drop policy if exists "profile_insert_self_pending" on public.profiles;
create policy "profile_insert_self_pending" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and role = 'pengawas' and status = 'pending');
drop policy if exists "profile_update_self_or_superadmin" on public.profiles;
create policy "profile_update_self_or_superadmin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or public.is_super_admin())
  with check (id = (select auth.uid()) or public.is_super_admin());

grant select, insert, update on public.profiles to authenticated;

-- Satu tabel fleksibel untuk modul administrasi; data setiap pengawas dipisahkan oleh owner_id.
create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  module text not null check (module in ('schools','ptk','programs','supervisions','rtl','coaching','agenda','documents')),
  title text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists records_owner_module_idx on public.records(owner_id, module);
create index if not exists records_created_idx on public.records(created_at desc);
alter table public.records enable row level security;
drop policy if exists "approved_users_read_records" on public.records;
create policy "approved_users_read_records" on public.records
  for select to authenticated
  using (
    (select public.is_super_admin())
    or (owner_id = (select auth.uid()) and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'approved'
    ))
  );
drop policy if exists "approved_users_insert_own_records" on public.records;
create policy "approved_users_insert_own_records" on public.records
  for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'approved'
    )
  );
drop policy if exists "approved_users_update_own_records" on public.records;
create policy "approved_users_update_own_records" on public.records
  for update to authenticated
  using ((select public.is_super_admin()) or (owner_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'approved'
  )))
  with check ((select public.is_super_admin()) or owner_id = (select auth.uid()));
drop policy if exists "approved_users_delete_own_records" on public.records;
create policy "approved_users_delete_own_records" on public.records
  for delete to authenticated
  using ((select public.is_super_admin()) or (owner_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'approved'
  )));
grant select, insert, update, delete on public.records to authenticated;

-- Audit log: hanya Super Admin yang dapat membaca. Entri dicatat oleh browser admin setelah keputusan.
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
drop policy if exists "superadmin_read_audit" on public.audit_logs;
create policy "superadmin_read_audit" on public.audit_logs for select to authenticated using (public.is_super_admin());
drop policy if exists "superadmin_insert_audit" on public.audit_logs;
create policy "superadmin_insert_audit" on public.audit_logs for insert to authenticated with check (actor_id = (select auth.uid()) and public.is_super_admin());
grant select, insert on public.audit_logs to authenticated;

-- Bootstrap Super Admin dilakukan manual setelah akun pertama dibuat dan email dikonfirmasi:
-- update public.profiles set role='super_admin', status='approved'
-- where email = 'EMAIL-ADMIN-BAPAK';
